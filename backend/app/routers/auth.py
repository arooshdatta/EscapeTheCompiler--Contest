"""Registration and login endpoints for teams and event organizers."""

import secrets
import string
from datetime import timedelta

from fastapi import APIRouter, Depends

from app.clock import utcnow
from app.deps import get_current_team, get_repository
from app.errors import ApiError
from app.models import Event, Team
from app.repository import Repository, UniqueViolation
from app.schemas import (
    AuthResponse,
    LoginRequest,
    OrganizerAuthResponse,
    OrganizerLoginRequest,
    RegisterRequest,
    RegistrationResponse,
    TeamOut,
)
from app.security import check_organizer_passcode, create_token, hash_passcode, verify_passcode
from app.services import scoring

router = APIRouter(prefix="/api/auth", tags=["auth"])

MAX_FAILED_LOGINS = 5
LOCKOUT_DURATION = timedelta(minutes=5)
TEAM_CODE_ALPHABET = string.ascii_uppercase + string.digits
INVALID_TEAM_LOGIN = "Team code or PIN is incorrect."


def team_out(repo: Repository, team: Team) -> TeamOut:
    event = repo.get_event(team.event_id)
    room_seconds = event.room_seconds if event else 15 * 60
    score = scoring.score_for(
        repo.list_progress(team.id), team.escaped, room_seconds, team.reattempt_penalty
    )
    return TeamOut(
        id=team.id,
        code=team.code,
        name=team.name,
        members=team.members,
        status=team.status,
        score=score.total,
        started_at=team.started_at,
        finished_at=team.finished_at,
        escaped=team.escaped,
    )


def _locked_error() -> ApiError:
    return ApiError(
        "locked",
        "Too many failed attempts. Try again in 5 minutes.",
        429,
        headers={"Retry-After": str(int(LOCKOUT_DURATION.total_seconds()))},
    )


def _is_locked(locked_until, now) -> bool:
    return locked_until is not None and locked_until > now


def _record_failed_team_login(repo: Repository, team: Team, now) -> None:
    team.failed_logins += 1
    if team.failed_logins >= MAX_FAILED_LOGINS:
        team.locked_until = now + LOCKOUT_DURATION
    repo.save_team(team)
    if team.locked_until is not None and team.locked_until > now:
        raise _locked_error()


def _record_failed_organizer_login(repo: Repository, event: Event, now) -> None:
    event.organizer_failed_logins += 1
    if event.organizer_failed_logins >= MAX_FAILED_LOGINS:
        event.organizer_locked_until = now + LOCKOUT_DURATION
    repo.save_event(event)
    if event.organizer_locked_until is not None and event.organizer_locked_until > now:
        raise _locked_error()


def _is_unique_violation(exc: Exception) -> bool:
    return (
        isinstance(exc, UniqueViolation)
        or getattr(exc, "code", None) == "23505"
        or "uniqueviolation" in type(exc).__name__.lower()
    )


def _new_team_code() -> str:
    return "".join(secrets.choice(TEAM_CODE_ALPHABET) for _ in range(4))


@router.post("/register", response_model=RegistrationResponse)
def register(
    body: RegisterRequest, repo: Repository = Depends(get_repository)
) -> RegistrationResponse:
    event = repo.get_active_event()
    if event is None:
        raise ApiError("no_event", "No active event.", status=503)
    if not event.join_code_hash or not verify_passcode(body.join_code, event.join_code_hash):
        raise ApiError("bad_join_code", "The join code is incorrect.", status=401)

    pin_hash = hash_passcode(body.pin)
    for _ in range(20):
        code = _new_team_code()
        try:
            team = repo.create_team(
                event.id,
                code,
                body.team_name,
                body.members,
                pin_hash=pin_hash,
            )
            break
        except Exception as exc:
            if _is_unique_violation(exc):
                continue
            raise
    else:
        raise ApiError("registration_unavailable", "Could not assign a team code.", 503)

    return RegistrationResponse(team_code=team.code, team=team_out(repo, team))


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, repo: Repository = Depends(get_repository)) -> AuthResponse:
    event = repo.get_active_event()
    if event is None:
        raise ApiError("no_event", "No active event.", status=503)

    team = repo.find_team(event.id, body.team_code)
    if team is None:
        raise ApiError("invalid_credentials", INVALID_TEAM_LOGIN, 401)

    now = utcnow()
    if _is_locked(team.locked_until, now):
        raise _locked_error()
    if team.locked_until is not None:
        team.failed_logins = 0
        team.locked_until = None

    if not team.pin_hash or not verify_passcode(body.pin, team.pin_hash):
        _record_failed_team_login(repo, team, now)
        raise ApiError("invalid_credentials", INVALID_TEAM_LOGIN, 401)

    team.failed_logins = 0
    team.locked_until = None
    if team.started_at is None and event.starts_at is not None:
        team.started_at = event.starts_at
    repo.save_team(team)

    token = create_token(team.id, "team", event.id)
    return AuthResponse(token=token, team=team_out(repo, team))


@router.post("/organizer", response_model=OrganizerAuthResponse)
def organizer_login(
    body: OrganizerLoginRequest, repo: Repository = Depends(get_repository)
) -> OrganizerAuthResponse:
    event = repo.get_active_event()
    if event is None:
        raise ApiError("no_event", "No active event.", status=503)

    now = utcnow()
    if _is_locked(event.organizer_locked_until, now):
        raise _locked_error()
    if event.organizer_locked_until is not None:
        event.organizer_failed_logins = 0
        event.organizer_locked_until = None

    if not check_organizer_passcode(body.passcode):
        _record_failed_organizer_login(repo, event, now)
        raise ApiError("invalid_credentials", "Organizer passcode is incorrect.", 401)

    event.organizer_failed_logins = 0
    event.organizer_locked_until = None
    repo.save_event(event)
    token = create_token("organizer", "organizer", None)
    return OrganizerAuthResponse(token=token)


@router.get("/me", response_model=TeamOut)
def me(
    team: Team = Depends(get_current_team),
    repo: Repository = Depends(get_repository),
) -> TeamOut:
    return team_out(repo, team)
