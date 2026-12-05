"""Database access, in one file.

Every SQL-touching method lives on a Repository. Services depend on the
`Repository` protocol, never on Supabase directly, which is why the tests can
run the whole game against an in-memory implementation.

Read this file top to bottom and you know exactly what the app stores.
"""

import copy
import threading
import time
from datetime import datetime
from typing import Any, Callable, Protocol

import httpx
from supabase import Client, ClientOptions, create_client

from app.clock import from_iso, to_iso, utcnow
from app.config import Settings
from app.models import Event, Progress, Submission, Team

READ_CACHE_TTL_SECONDS = 3
_read_cache: dict[tuple[int, str, str], tuple[float, Any]] = {}
_read_cache_versions: dict[int, int] = {}
_read_cache_lock = threading.RLock()


def cached_read(repo: object, namespace: str, key: str, loader: Callable[[], Any]) -> Any:
    """Cache read results briefly per repository instance and cache key."""
    repo_id = id(repo)
    cache_key = (repo_id, namespace, key)
    now = time.monotonic()
    with _read_cache_lock:
        version = _read_cache_versions.get(repo_id, 0)
        cached = _read_cache.get(cache_key)
        if cached and cached[0] > now:
            return copy.deepcopy(cached[1])

    result = loader()
    with _read_cache_lock:
        if version == _read_cache_versions.get(repo_id, 0):
            _read_cache[cache_key] = (
                time.monotonic() + READ_CACHE_TTL_SECONDS,
                copy.deepcopy(result),
            )
        for expired_key, (expires_at, _) in list(_read_cache.items()):
            if expires_at <= now:
                _read_cache.pop(expired_key, None)
    return copy.deepcopy(result)


def invalidate_read_cache(repo: object) -> None:
    """Invalidate cached reads after a write to this repository."""
    repo_id = id(repo)
    with _read_cache_lock:
        _read_cache_versions[repo_id] = _read_cache_versions.get(repo_id, 0) + 1
        for key in [key for key in _read_cache if key[0] == repo_id]:
            _read_cache.pop(key, None)


# ── Row mapping ───────────────────────────────────────────────────────────


def _event_from_row(row: dict) -> Event:
    return Event(
        id=row["id"],
        slug=row["slug"],
        name=row["name"],
        passcode_hash=row["passcode_hash"],
        total_seconds=row["total_seconds"],
        room_seconds=row["room_seconds"],
        is_active=row["is_active"],
        starts_at=from_iso(row.get("starts_at")),
        paused_at=from_iso(row.get("paused_at")),
        paused_seconds=row.get("paused_seconds") or 0,
        join_code_hash=row.get("join_code_hash"),
        organizer_failed_logins=row.get("organizer_failed_logins") or 0,
        organizer_locked_until=from_iso(row.get("organizer_locked_until")),
    )


def _team_from_row(row: dict) -> Team:
    return Team(
        id=row["id"],
        event_id=row["event_id"],
        code=row["code"],
        name=row["name"],
        pin_hash=row.get("pin_hash"),
        members=row.get("members") or [],
        started_at=from_iso(row.get("started_at")),
        finished_at=from_iso(row.get("finished_at")),
        escaped=bool(row.get("escaped")),
        status=row.get("status") or "racing",
        final_attempts=row.get("final_attempts") or 0,
        final_last_attempt_at=from_iso(row.get("final_last_attempt_at")),
        created_at=from_iso(row.get("created_at")),
        failed_logins=row.get("failed_logins") or 0,
        locked_until=from_iso(row.get("locked_until")),
        reattempt_penalty=row.get("reattempt_penalty") or 0,
    )


def _progress_from_row(row: dict) -> Progress:
    return Progress(
        team_id=row["team_id"],
        room_id=row["room_id"],
        opened_at=from_iso(row.get("opened_at")),
        solved_at=from_iso(row.get("solved_at")),
        hints_used=row.get("hints_used") or 0,
        timed_out=bool(row.get("timed_out")),
        elapsed_seconds=float(row.get("elapsed_seconds") or 0),
        active_since=from_iso(row.get("active_since")),
    )


def _submission_from_row(row: dict) -> Submission:
    return Submission(
        id=row.get("id"),
        team_id=row["team_id"],
        room_id=row["room_id"],
        code=row["code"],
        passed=bool(row["passed"]),
        tests_passed=row["tests_passed"],
        tests_total=row["tests_total"],
        error=row.get("error"),
        language=row.get("language", "javascript"),
        created_at=from_iso(row.get("created_at")),
    )


# ── The contract ──────────────────────────────────────────────────────────


class Repository(Protocol):
    def get_active_event(self) -> Event | None: ...

    def get_event(self, event_id: str) -> Event | None: ...

    def create_event(
        self,
        slug: str,
        name: str,
        passcode_hash: str,
        total_seconds: int,
        room_seconds: int,
        join_code_hash: str | None = None,
    ) -> Event: ...

    def save_event(self, event: Event) -> None: ...

    def find_team(self, event_id: str, code: str) -> Team | None: ...

    def get_team(self, team_id: str) -> Team | None: ...

    def create_team(
        self,
        event_id: str,
        code: str,
        name: str,
        members: list[str],
        pin_hash: str | None = None,
    ) -> Team: ...

    def save_team(self, team: Team) -> None: ...

    def delete_team(self, team_id: str) -> None: ...

    def list_teams(self, event_id: str) -> list[Team]: ...

    def get_progress(self, team_id: str, room_id: str) -> Progress | None: ...

    def list_progress(self, team_id: str) -> list[Progress]: ...

    def list_progress_for_event(
        self, event_id: str, teams: list[Team] | None = None
    ) -> list[Progress]: ...

    def save_progress(self, progress: Progress) -> None: ...

    def claim_hint(self, team_id: str, room_id: str, old_value: int) -> bool: ...

    def claim_solve(
        self, team_id: str, room_id: str, old_hints_used: int, solved_at: datetime
    ) -> bool: ...

    def delete_progress(self, team_id: str) -> None: ...

    def delete_submissions(self, team_id: str) -> None: ...

    def claim_final_attempt(
        self, team_id: str, expected_attempts: int, attempted_at: datetime
    ) -> bool: ...

    def reset_final_attempts(self, team_id: str) -> None: ...

    def add_submission(self, submission: Submission) -> None: ...

    def last_submission_at(self, team_id: str, room_id: str) -> datetime | None: ...

    def count_submissions(self, team_id: str, room_id: str) -> int: ...

    def recent_submission_window(
        self, team_id: str, since: datetime
    ) -> tuple[int, datetime | None]: ...

    def count_submissions_for_team(self, team_id: str) -> int: ...

    def list_submissions(self, limit: int) -> list[Submission]: ...


# ── Supabase implementation ───────────────────────────────────────────────


class SupabaseRepository:
    def __init__(self, url: str, service_role_key: str) -> None:
        http_client = httpx.Client(
            http2=False,
            limits=httpx.Limits(
                max_connections=100,
                max_keepalive_connections=50,
            ),
            timeout=15.0,
        )
        self.client: Client = create_client(
            url,
            service_role_key,
            options=ClientOptions(httpx_client=http_client),
        )

    def get_active_event(self) -> Event | None:
        rows = (
            self.client.table("events")
            .select("*")
            .eq("is_active", True)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
            .data
        )
        return _event_from_row(rows[0]) if rows else None

    def get_event(self, event_id: str) -> Event | None:
        rows = self.client.table("events").select("*").eq("id", event_id).limit(1).execute().data
        return _event_from_row(rows[0]) if rows else None

    def create_event(
        self,
        slug: str,
        name: str,
        passcode_hash: str,
        total_seconds: int,
        room_seconds: int,
        join_code_hash: str | None = None,
    ) -> Event:
        row = (
            self.client.table("events")
            .insert(
                {
                    "slug": slug,
                    "name": name,
                    "passcode_hash": passcode_hash,
                    "total_seconds": total_seconds,
                    "room_seconds": room_seconds,
                    "join_code_hash": join_code_hash or passcode_hash,
                }
            )
            .execute()
            .data[0]
        )
        return _event_from_row(row)

    def save_event(self, event: Event) -> None:
        self.client.table("events").update(
            {
                "organizer_failed_logins": event.organizer_failed_logins,
                "organizer_locked_until": to_iso(event.organizer_locked_until),
                "starts_at": to_iso(event.starts_at),
                "paused_at": to_iso(event.paused_at),
                "paused_seconds": event.paused_seconds,
            }
        ).eq("id", event.id).execute()
        invalidate_read_cache(self)

    def find_team(self, event_id: str, code: str) -> Team | None:
        rows = (
            self.client.table("teams")
            .select("*")
            .eq("event_id", event_id)
            .eq("code", code)
            .limit(1)
            .execute()
            .data
        )
        return _team_from_row(rows[0]) if rows else None

    def get_team(self, team_id: str) -> Team | None:
        rows = self.client.table("teams").select("*").eq("id", team_id).limit(1).execute().data
        return _team_from_row(rows[0]) if rows else None

    def create_team(
        self,
        event_id: str,
        code: str,
        name: str,
        members: list[str],
        pin_hash: str | None = None,
    ) -> Team:
        row = (
            self.client.table("teams")
            .insert(
                {
                    "event_id": event_id,
                    "code": code,
                    "name": name,
                    "members": members,
                    "pin_hash": pin_hash,
                }
            )
            .execute()
            .data[0]
        )
        team = _team_from_row(row)
        invalidate_read_cache(self)
        return team

    def save_team(self, team: Team) -> None:
        self.client.table("teams").update(
            {
                "name": team.name,
                "members": team.members,
                "pin_hash": team.pin_hash,
                "started_at": to_iso(team.started_at),
                "finished_at": to_iso(team.finished_at),
                "escaped": team.escaped,
                "status": team.status,
                "failed_logins": team.failed_logins,
                "locked_until": to_iso(team.locked_until),
                "reattempt_penalty": team.reattempt_penalty,
            }
        ).eq("id", team.id).execute()
        invalidate_read_cache(self)

    def list_teams(self, event_id: str) -> list[Team]:
        def load() -> list[Team]:
            rows = (
                self.client.table("teams")
                .select("*")
                .eq("event_id", event_id)
                .execute()
                .data
            )
            return [_team_from_row(row) for row in rows]

        return cached_read(self, "teams", event_id, load)

    def delete_team(self, team_id: str) -> None:
        self.delete_progress(team_id)
        self.client.table("submissions").delete().eq("team_id", team_id).execute()
        self.client.table("teams").delete().eq("id", team_id).execute()
        invalidate_read_cache(self)

    def get_progress(self, team_id: str, room_id: str) -> Progress | None:
        rows = (
            self.client.table("room_progress")
            .select("*")
            .eq("team_id", team_id)
            .eq("room_id", room_id)
            .limit(1)
            .execute()
            .data
        )
        return _progress_from_row(rows[0]) if rows else None

    def list_progress(self, team_id: str) -> list[Progress]:
        rows = (
            self.client.table("room_progress").select("*").eq("team_id", team_id).execute().data
        )
        return [_progress_from_row(row) for row in rows]

    def list_progress_for_event(
        self, event_id: str, teams: list[Team] | None = None
    ) -> list[Progress]:
        selected_teams = teams if teams is not None else self.list_teams(event_id)
        if not selected_teams:
            return []
        rows = (
            self.client.table("room_progress")
            .select("*")
            .in_("team_id", [team.id for team in selected_teams])
            .execute()
            .data
        )
        return [_progress_from_row(row) for row in rows]

    def save_progress(self, progress: Progress) -> None:
        self.client.table("room_progress").upsert(
            {
                "team_id": progress.team_id,
                "room_id": progress.room_id,
                "opened_at": to_iso(progress.opened_at),
                "solved_at": to_iso(progress.solved_at),
                "hints_used": progress.hints_used,
                "timed_out": progress.timed_out,
                "elapsed_seconds": progress.elapsed_seconds,
                "active_since": to_iso(progress.active_since),
            },
            on_conflict="team_id,room_id",
        ).execute()
        invalidate_read_cache(self)

    def claim_hint(self, team_id: str, room_id: str, old_value: int) -> bool:
        rows = (
            self.client.table("room_progress")
            .update({"hints_used": old_value + 1})
            .eq("team_id", team_id)
            .eq("room_id", room_id)
            .eq("hints_used", old_value)
            .is_("solved_at", "null")
            .eq("timed_out", False)
            .select("team_id")
            .execute()
            .data
        )
        changed = bool(rows)
        if changed:
            invalidate_read_cache(self)
        return changed

    def claim_solve(
        self, team_id: str, room_id: str, old_hints_used: int, solved_at: datetime
    ) -> bool:
        rows = (
            self.client.table("room_progress")
            .update({"solved_at": to_iso(solved_at)})
            .eq("team_id", team_id)
            .eq("room_id", room_id)
            .eq("hints_used", old_hints_used)
            .is_("solved_at", "null")
            .eq("timed_out", False)
            .select("team_id")
            .execute()
            .data
        )
        changed = bool(rows)
        if changed:
            invalidate_read_cache(self)
        return changed

    def delete_progress(self, team_id: str) -> None:
        self.client.table("room_progress").delete().eq("team_id", team_id).execute()
        invalidate_read_cache(self)

    def delete_submissions(self, team_id: str) -> None:
        self.client.table("submissions").delete().eq("team_id", team_id).execute()
        invalidate_read_cache(self)

    def claim_final_attempt(
        self, team_id: str, expected_attempts: int, attempted_at: datetime
    ) -> bool:
        rows = (
            self.client.table("teams")
            .update(
                {
                    "final_attempts": expected_attempts + 1,
                    "final_last_attempt_at": to_iso(attempted_at),
                }
            )
            .eq("id", team_id)
            .eq("final_attempts", expected_attempts)
            .select("id")
            .execute()
            .data
        )
        return bool(rows)

    def reset_final_attempts(self, team_id: str) -> None:
        self.client.table("teams").update(
            {"final_attempts": 0, "final_last_attempt_at": None}
        ).eq("id", team_id).execute()

    def add_submission(self, submission: Submission) -> None:
        self.client.table("submissions").insert(
            {
                "team_id": submission.team_id,
                "room_id": submission.room_id,
                "code": submission.code,
                "passed": submission.passed,
                "tests_passed": submission.tests_passed,
                "tests_total": submission.tests_total,
                "error": submission.error,
                "language": submission.language,
            }
        ).execute()

    def last_submission_at(self, team_id: str, room_id: str) -> datetime | None:
        rows = (
            self.client.table("submissions")
            .select("created_at")
            .eq("team_id", team_id)
            .eq("room_id", room_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
            .data
        )
        return from_iso(rows[0]["created_at"]) if rows else None

    def count_submissions(self, team_id: str, room_id: str) -> int:
        result = (
            self.client.table("submissions")
            .select("id", count="exact")
            .eq("team_id", team_id)
            .eq("room_id", room_id)
            .execute()
        )
        return result.count or 0

    def recent_submission_window(
        self, team_id: str, since: datetime
    ) -> tuple[int, datetime | None]:
        query = (
            self.client.table("submissions")
            .select("created_at", count="exact")
            .eq("team_id", team_id)
            .gte("created_at", to_iso(since))
            .order("created_at")
            .limit(1)
        )
        result = query.execute()
        rows = result.data or []
        oldest = from_iso(rows[0]["created_at"]) if rows else None
        return result.count or 0, oldest

    def count_submissions_for_team(self, team_id: str) -> int:
        result = (
            self.client.table("submissions")
            .select("id", count="exact")
            .eq("team_id", team_id)
            .execute()
        )
        return result.count or 0

    def list_submissions(self, limit: int = 50) -> list[Submission]:
        rows = (
            self.client.table("submissions")
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
            .data
        )
        return [_submission_from_row(row) for row in rows]


class UniqueViolation(Exception):
    """Raised when a repository insert collides with a uniqueness constraint."""


# ── Factory ───────────────────────────────────────────────────────────────


def create_repository(settings: Settings) -> Repository:
    """Creates the active database repository.

    If REPOSITORY=memory, this creates an in-memory repository for development.
    Otherwise, Supabase must be configured and reachable.
    """
    if settings.repository == "memory":
        from app.memory_repository import MemoryRepository, seed_demo_data

        repo = MemoryRepository()
        seed_demo_data(repo)
        return repo

    key = settings.supabase_service_role_key
    if not settings.supabase_url or not key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.")

    try:
        repo = SupabaseRepository(settings.supabase_url, key)
        repo.get_active_event()
        return repo
    except Exception as exc:
        raise RuntimeError("Could not connect to Supabase or verify its schema.") from exc
