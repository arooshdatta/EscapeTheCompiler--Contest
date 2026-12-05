"""Every game rule, in one place.

The router stays thin: it checks who you are, then calls one function here.
Each function returns the full new game state, so the frontend never has to
guess what changed.
"""

from datetime import datetime, timedelta
import asyncio
from math import ceil

from app.clock import utcnow
from app.config import get_settings
from app.content.rooms import ROOMS, get_room
from app.errors import ApiError
from app.models import Event, Progress, Submission, Team
from app.repository import Repository
from app.schemas import (
    CaseOut,
    EventOut,
    FinalOut,
    GameState,
    HintOut,
    RoomState,
    RunOut,
    ScoreOut,
    TeamOut,
)
from app.services import code_runner, scoring, timers
from app.services.js_runner import RunResult

RUNS_PER_MINUTE_PER_TEAM = 15
MAX_SUBMISSIONS_PER_ROOM = 100
FINAL_LOCK_COOLDOWN_SECONDS = 3
MAX_FINAL_ATTEMPTS = 20


# ── Shared helpers ────────────────────────────────────────────────────────


def _event_for(repo: Repository, team: Team) -> Event:
    event = repo.get_event(team.event_id)
    if event is None:
        raise ApiError("event_missing", "This event no longer exists.", status=404)
    return event


def _refresh(
    repo: Repository, team: Team, event: Event, now: datetime
) -> dict[str, Progress]:
    """Close expired rooms and expire the team. Persists only what changed."""
    rows = repo.list_progress(team.id)

    for progress in rows:
        if (
            event.paused_at is None
            and progress.opened_at
            and progress.solved_at is None
            and not progress.timed_out
        ):
            elapsed = timers.room_elapsed(progress, now)
            if elapsed >= event.room_seconds:
                progress.timed_out = True
                progress.elapsed_seconds = min(elapsed, event.room_seconds)
                progress.active_since = None
                repo.save_progress(progress)

    if event.paused_at is None and team.status == "racing" and event.starts_at:
        deadline = timers.event_deadline(event)
        if deadline is not None and now >= deadline:
            team.status = "expired"
            team.finished_at = deadline
            repo.save_team(team)

    return {progress.room_id: progress for progress in rows}


def _prepare(
    repo: Repository, team: Team
) -> tuple[Team, Event, dict[str, Progress], datetime]:
    now = utcnow()
    event = _event_for(repo, team)
    progress = _refresh(repo, team, event, now)
    return team, event, progress, now


def _ensure_racing(team: Team, event: Event, now: datetime) -> None:
    if event.starts_at is None:
        raise ApiError("not_started", "The event has not started yet.", status=403)
    if event.paused_at is not None:
        raise ApiError("event_paused", "The event is currently paused.", status=403)
    if team.escaped:
        raise ApiError("already_escaped", "Your team has already escaped.", status=409)

    deadline = timers.event_deadline(event)
    if team.status == "expired" or (deadline is not None and now >= deadline):
        raise ApiError(
            "event_over",
            "The 90 minutes are over. The system has shut down.",
            status=409,
        )


def _score(team: Team, progress: dict[str, Progress], event: Event) -> scoring.Score:
    return scoring.score_for(
        list(progress.values()), team.escaped, event.room_seconds, team.reattempt_penalty
    )


def team_out(team: Team, score: int) -> TeamOut:
    return TeamOut(
        id=team.id,
        code=team.code,
        name=team.name,
        members=team.members,
        status=team.status,
        score=score,
        started_at=team.started_at,
        finished_at=team.finished_at,
        escaped=team.escaped,
    )


def _room_state(
    room_id: str, progress: Progress | None, event: Event, now: datetime,
    locked: bool = False,
) -> RoomState:
    room = get_room(room_id)
    status = timers.room_status(progress, event, now)
    revealed = status in ("solved", "closed")
    hints_used = progress.hints_used if progress else 0

    return RoomState(
        id=room.id,
        number=room.number,
        title=room.title,
        topic=room.topic,
        prompt=room.prompt if status != "unopened" and not locked else None,
        starter_code=room.starter_code if status != "unopened" and not locked else None,
        starter_codes=room.starter_codes if status != "unopened" and not locked else None,
        hints_by_language=(
            {
                language: hints[:hints_used]
                for language, hints in room.hints_by_language.items()
            }
            if room.hints_by_language
            else None
        ),
        status=status,
        locked=locked,
        elapsed_seconds=timers.room_elapsed(
            progress, min(now, event.paused_at) if event.paused_at else now
        ),
        active_since=progress.active_since if progress else None,
        opened_at=progress.opened_at if progress else None,
        solved_at=progress.solved_at if progress else None,
        room_deadline=timers.room_deadline(progress, event, now),
        hints_used=hints_used,
        hints_available=max(0, len(room.hints) - hints_used),
        hints=room.hints[:hints_used],
        code_piece=room.code_piece if revealed else None,
    )


def build_state(
    team: Team, event: Event, progress: dict[str, Progress], now: datetime
) -> GameState:
    score = _score(team, progress, event)
    rooms = []
    previous_solved = True
    for room in ROOMS:
        room_progress = progress.get(room.id)
        locked = not previous_solved
        rooms.append(_room_state(room.id, room_progress, event, now, locked))
        previous_solved = bool(room_progress and room_progress.solved_at is not None)
    all_done = all(room.status in ("solved", "closed") for room in rooms)

    return GameState(
        server_time=now,
        team=team_out(team, score.total),
        event=EventOut(
            name=event.name,
            slug=event.slug,
            total_seconds=event.total_seconds,
            room_seconds=event.room_seconds,
            starts_at=event.starts_at,
            paused_at=event.paused_at,
            deadline=timers.event_deadline(event),
        ),
        rooms=rooms,
        score=ScoreOut(
            solved_points=score.solved_points,
            speed_bonus=score.speed_bonus,
            hint_penalty=score.hint_penalty,
            escape_bonus=score.escape_bonus,
            total=score.total,
        ),
        can_escape=all_done and not team.escaped and team.status != "expired",
    )


# ── Actions ───────────────────────────────────────────────────────────────


def get_state(repo: Repository, team: Team) -> GameState:
    team, event, progress, now = _prepare(repo, team)
    return build_state(team, event, progress, now)


def _ensure_unlocked(room_id: str, progress: dict[str, Progress]) -> None:
    room_index = next(i for i, room in enumerate(ROOMS) if room.id == room_id)
    if room_index > 0:
        previous = progress.get(ROOMS[room_index - 1].id)
        if previous is None or previous.solved_at is None:
            raise ApiError(
                "room_locked",
                "Solve the previous room first to unlock this room.",
                status=403,
            )


def _freeze_active_progress(
    repo: Repository,
    progress: dict[str, Progress],
    now: datetime,
    except_room: str | None = None,
) -> None:
    for row in progress.values():
        if row.room_id == except_room or row.active_since is None or row.solved_at is not None:
            continue
        row.elapsed_seconds = timers.room_elapsed(row, now)
        row.active_since = None
        repo.save_progress(row)


def focus_room(repo: Repository, team: Team, room_id: str) -> GameState:
    room = get_room(room_id)
    team, event, progress, now = _prepare(repo, team)
    _ensure_unlocked(room.id, progress)
    room_state = timers.room_status(progress.get(room.id), event, now)
    deadline = timers.event_deadline(event)
    if (
        room_state != "open"
        or event.starts_at is None
        or event.paused_at is not None
        or team.escaped
        or team.status != "racing"
        or (deadline is not None and now >= deadline)
    ):
        return get_state(repo, team)

    _freeze_active_progress(repo, progress, now, except_room=room.id)
    target = progress.get(room.id)
    if target is not None and target.solved_at is None and not target.timed_out:
        if target.active_since is None:
            target.active_since = now
            repo.save_progress(target)
    return get_state(repo, team)


def pause_rooms(repo: Repository, team: Team) -> GameState:
    team, event, progress, now = _prepare(repo, team)
    deadline = timers.event_deadline(event)
    if (
        event.starts_at is None
        or event.paused_at is not None
        or team.escaped
        or team.status != "racing"
        or (deadline is not None and now >= deadline)
    ):
        return get_state(repo, team)

    _freeze_active_progress(repo, progress, now)
    return get_state(repo, team)


def open_room(repo: Repository, team: Team, room_id: str) -> GameState:
    room = get_room(room_id)
    team, event, progress, now = _prepare(repo, team)
    _ensure_racing(team, event, now)
    _ensure_unlocked(room.id, progress)

    existing = progress.get(room.id)
    if existing is None:
        existing = Progress(team_id=team.id, room_id=room.id, opened_at=now, active_since=now)
        _freeze_active_progress(repo, progress, now, except_room=room.id)
        repo.save_progress(existing)
    elif existing.opened_at is None:
        _freeze_active_progress(repo, progress, now, except_room=room.id)
        existing.opened_at = now
        existing.active_since = now
        repo.save_progress(existing)
    else:
        focus_room(repo, team, room.id)

    return get_state(repo, team)


def reattempt_room(repo: Repository, team: Team, room_id: str) -> GameState:
    room = get_room(room_id)
    team, event, progress, now = _prepare(repo, team)
    _ensure_unlocked(room.id, progress)
    _ensure_racing(team, event, now)

    current = progress.get(room.id)
    if timers.room_status(current, event, now) != "closed":
        raise ApiError(
            "room_not_expired",
            "This room can only be reattempted after its timer expires.",
            status=409,
        )

    _freeze_active_progress(repo, progress, now, except_room=room.id)
    if current is None:
        raise ApiError("room_not_found", "Room progress was not found.", status=404)
    current.opened_at = now
    current.solved_at = None
    current.timed_out = False
    current.elapsed_seconds = 0
    current.active_since = now
    repo.save_progress(current)
    progress[room.id] = current

    team.reattempt_penalty += 50
    repo.save_team(team)
    return build_state(repo.get_team(team.id) or team, event, progress, utcnow())


async def run_code(
    repo: Repository, team: Team, room_id: str, code: str, language: str = "javascript"
) -> RunOut:
    room = get_room(room_id)
    team, event, progress, now = await asyncio.to_thread(_prepare, repo, team)
    _ensure_racing(team, event, now)
    _ensure_unlocked(room.id, progress)

    existing = progress.get(room.id)
    if existing is None:
        await asyncio.to_thread(_freeze_active_progress, repo, progress, now, room.id)
        existing = Progress(team_id=team.id, room_id=room.id, opened_at=now, active_since=now)
        progress[room.id] = existing
        await asyncio.to_thread(repo.save_progress, existing)
    elif existing.active_since is None:
        await asyncio.to_thread(_freeze_active_progress, repo, progress, now, room.id)
        existing.active_since = now
        await asyncio.to_thread(repo.save_progress, existing)

    if existing.solved_at is not None:
        raise ApiError("room_solved", "You already solved this room.", status=409)

    if timers.room_status(existing, event, now) == "closed":
        raise ApiError(
            "room_closed",
            "The 15 minutes for this room are over. Its code piece has been revealed.",
            status=409,
        )

    await asyncio.to_thread(_enforce_rate_limit, repo, team, room.id, now)

    from app.services.runner_client import execute

    result = await execute(code, room, language, str(team.id))

    await asyncio.to_thread(repo.add_submission,
        Submission(
            team_id=team.id,
            room_id=room.id,
            code=code,
            passed=result.all_passed,
            tests_passed=result.passed,
            tests_total=result.total,
            error=result.fatal,
            language=language,
        )
    )

    if result.all_passed:
        for _ in range(len(room.hints) + 2):
            current = await asyncio.to_thread(repo.get_progress, team.id, room.id)
            if current is None or current.solved_at is not None:
                break
            solved_at = utcnow()
            if await asyncio.to_thread(repo.claim_solve, team.id, room.id, current.hints_used, solved_at):
                current.solved_at = solved_at
                current.elapsed_seconds = timers.room_elapsed(current, solved_at)
                current.active_since = None
                await asyncio.to_thread(repo.save_progress, current)
                break
        latest = await asyncio.to_thread(repo.get_progress, team.id, room.id)
        if latest is not None:
            progress[room.id] = latest

    latest_event = await asyncio.to_thread(_event_for, repo, team)
    state = build_state(team, latest_event, progress, utcnow())
    if room.id == "debug":
        from app.services.debug_diagnostics import remaining_errors

        remaining = remaining_errors(code, language, room, result)
        summary = (
            "All errors resolved — Debug Vault solved!"
            if remaining == 0
            else f"{remaining} error{'s' if remaining != 1 else ''} still persist."
        )
        return RunOut(
            fatal=None,
            passed=None,
            total=None,
            cases=[],
            remaining_errors=remaining,
            summary_message=summary,
            state=state,
        )

    return RunOut(
        fatal=result.fatal,
        passed=result.passed,
        total=result.total,
        cases=_cases_out(result),
        state=state,
    )


def take_hint(repo: Repository, team: Team, room_id: str) -> HintOut:
    room = get_room(room_id)
    team, event, progress, now = _prepare(repo, team)
    _ensure_racing(team, event, now)
    _ensure_unlocked(room.id, progress)

    existing = progress.get(room.id)
    if existing is None:
        _freeze_active_progress(repo, progress, now, except_room=room.id)
        existing = Progress(team_id=team.id, room_id=room.id, opened_at=now, active_since=now)
        progress[room.id] = existing
        repo.save_progress(existing)
    elif existing.active_since is None:
        _freeze_active_progress(repo, progress, now, except_room=room.id)
        existing.active_since = now
        repo.save_progress(existing)

    if existing.solved_at is not None:
        raise ApiError("room_solved", "You already solved this room.", status=409)

    if timers.room_status(existing, event, now) == "closed":
        raise ApiError("room_closed", "This room is closed.", status=409)

    if existing.hints_used >= len(room.hints):
        raise ApiError("no_hints_left", "There are no hints left for this room.", status=409)

    hint_index = existing.hints_used
    if not repo.claim_hint(team.id, room.id, hint_index):
        raise ApiError("hint_conflict", "Another teammate changed the room. Please try again.", status=409)
    hint = room.hints[hint_index]
    progress[room.id] = repo.get_progress(team.id, room.id) or existing

    current_progress = progress[room.id]

    state = build_state(team, event, progress, utcnow())
    return HintOut(
        hint=hint,
        hints_used=current_progress.hints_used,
        hints_available=max(0, len(room.hints) - current_progress.hints_used),
        state=state,
    )


def submit_final(repo: Repository, team: Team, code: str, word: str) -> FinalOut:
    team, event, progress, now = _prepare(repo, team)
    _ensure_racing(team, event, now)

    statuses = [timers.room_status(progress.get(room.id), event, now) for room in ROOMS]
    if not all(status in ("solved", "closed") for status in statuses):
        raise ApiError(
            "rooms_remaining",
            "Finish or close every room before opening the final lock.",
            status=409,
        )

    _claim_final_attempt(repo, team, now)
    settings = get_settings()
    solved = (
        code.strip() == settings.final_code
        and word.strip().upper() == settings.final_word
    )

    team = repo.get_team(team.id) or team
    if solved:
        team.escaped = True
        team.status = "escaped"
        team.finished_at = utcnow()

    repo.save_team(team)

    if not solved:
        raise ApiError(
            "bad_final",
            "The lock did not open. Check the four digits in room order and the word.",
        )

    state = build_state(team, event, progress, utcnow())
    return FinalOut(escaped=True, state=state)


# ── Internals ─────────────────────────────────────────────────────────────


def _enforce_rate_limit(repo: Repository, team: Team, room_id: str, now: datetime) -> None:
    window_start = now - timedelta(minutes=1)
    recent_count, oldest_recent = repo.recent_submission_window(team.id, window_start)
    if recent_count >= RUNS_PER_MINUTE_PER_TEAM:
        retry_after = (
            max(1, ceil(60 - (now - oldest_recent).total_seconds()))
            if oldest_recent is not None
            else 60
        )
        raise ApiError(
            "run_rate_limited",
            "Run limit reached. Try again when your team's 60-second window resets.",
            status=429,
            headers={"Retry-After": str(retry_after)},
        )

    if repo.count_submissions(team.id, room_id) >= MAX_SUBMISSIONS_PER_ROOM:
        raise ApiError(
            "too_many_runs",
            "You have run this room too many times. Ask an organizer for help.",
            status=429,
            headers={"Retry-After": "60"},
        )


def _claim_final_attempt(repo: Repository, team: Team, now: datetime) -> None:
    for _ in range(3):
        current = repo.get_team(team.id)
        if current is None:
            raise ApiError("not_found", "That team does not exist.", status=404)
        if current.final_attempts >= MAX_FINAL_ATTEMPTS:
            raise ApiError("final_attempts_exhausted", "No final lock attempts remain.", status=429)
        if (
            current.final_last_attempt_at is not None
            and (now - current.final_last_attempt_at).total_seconds() < FINAL_LOCK_COOLDOWN_SECONDS
        ):
            raise ApiError("too_fast", "Wait 3 seconds between final lock attempts.", status=429)
        if repo.claim_final_attempt(team.id, current.final_attempts, now):
            return
    raise ApiError("too_fast", "Wait 3 seconds between final lock attempts.", status=429)


def _cases_out(result: RunResult) -> list[CaseOut]:
    return [
        CaseOut(
            index=case.index,
            passed=case.passed,
            got=case.got,
            error=case.error,
            input=case.input,
            expected=case.expected,
            actual=case.actual,
            revealed_on_fail=getattr(case, "revealed_on_fail", False),
        )
        for case in result.tests
    ]
