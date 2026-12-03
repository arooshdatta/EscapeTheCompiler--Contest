"""Request and response shapes.

Pydantic models double as the OpenAPI documentation at /docs, so the frontend
team can see exactly what each endpoint accepts and returns.
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Strict(BaseModel):
    """Reject unknown fields instead of silently ignoring typos."""

    model_config = ConfigDict(extra="forbid")


# ── Auth ──────────────────────────────────────────────────────────────────


class RegisterRequest(Strict):
    join_code: str = Field(min_length=1, max_length=100)
    team_name: str = Field(min_length=2, max_length=40)
    pin: str = Field(pattern=r"^\d{6}$")
    members: list[str] = Field(min_length=1, max_length=4)

    @field_validator("join_code", mode="before")
    @classmethod
    def trim_join_code(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("team_name", mode="before")
    @classmethod
    def trim_team_name(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("members")
    @classmethod
    def validate_members(cls, values: list[str]) -> list[str]:
        cleaned = [name.strip() for name in values]
        if any(not name or len(name) > 40 for name in cleaned):
            raise ValueError("Each member name must contain 1 to 40 characters.")
        return cleaned


class LoginRequest(Strict):
    team_code: str = Field(min_length=1, max_length=32)
    pin: str = Field(pattern=r"^\d{6}$")

    @field_validator("team_code", mode="before")
    @classmethod
    def normalize_team_code(cls, value: str) -> str:
        return value.strip().upper() if isinstance(value, str) else value


class OrganizerLoginRequest(Strict):
    passcode: str = Field(min_length=1, max_length=100)


class TeamOut(BaseModel):
    id: str
    code: str
    name: str
    members: list[str]
    status: str
    score: int
    started_at: datetime | None
    finished_at: datetime | None
    escaped: bool


class AuthResponse(BaseModel):
    token: str
    team: TeamOut


class RegistrationResponse(BaseModel):
    team_code: str
    team: TeamOut


class OrganizerAuthResponse(BaseModel):
    token: str


# ── Rooms and game state ──────────────────────────────────────────────────


class RoomPublic(BaseModel):
    id: str
    number: int
    title: str
    topic: str
    prompt: str | None
    starter_code: str | None
    starter_codes: dict[str, str] | None = Field(default_factory=dict)


class RoomState(RoomPublic):
    status: str  # unopened | open | solved | closed
    locked: bool = False
    elapsed_seconds: float = 0
    active_since: datetime | None = None
    opened_at: datetime | None
    solved_at: datetime | None
    room_deadline: datetime | None
    hints_used: int
    hints_available: int
    hints: list[str]
    code_piece: str | None


class ScoreOut(BaseModel):
    solved_points: int
    speed_bonus: int
    hint_penalty: int
    escape_bonus: int
    total: int


class EventOut(BaseModel):
    name: str
    slug: str
    total_seconds: int
    room_seconds: int
    starts_at: datetime | None
    paused_at: datetime | None
    deadline: datetime | None


class GameState(BaseModel):
    server_time: datetime
    team: TeamOut
    event: EventOut
    rooms: list[RoomState]
    score: ScoreOut
    can_escape: bool


class RunRequest(Strict):
    code: str = Field(max_length=20_000)
    language: str = Field(default="javascript", max_length=30)


class CaseOut(BaseModel):
    index: int
    passed: bool
    got: str | None = None
    error: str | None = None
    input: object | None = None
    expected: object | None = None
    actual: object | None = None
    revealed_on_fail: bool = False


class RunOut(BaseModel):
    fatal: str | None = None
    passed: int | None = None
    total: int | None = None
    cases: list[CaseOut] = Field(default_factory=list)
    remaining_errors: int | None = None
    summary_message: str | None = None
    state: GameState


class HintOut(BaseModel):
    hint: str
    hints_used: int
    hints_available: int
    state: GameState


class FinalRequest(Strict):
    code: str = Field(max_length=10)
    word: str = Field(max_length=40)


class FinalOut(BaseModel):
    escaped: bool
    state: GameState


# ── Leaderboard and teams ─────────────────────────────────────────────────


class RoomPip(BaseModel):
    id: str
    number: int
    title: str
    status: str


class LeaderboardRow(BaseModel):
    rank: int
    team_id: str
    code: str
    name: str
    members: list[str]
    solved: int
    hints_used: int
    escaped: bool
    status: str
    score: int
    elapsed_seconds: int | None
    finished_at: datetime | None


class LeaderboardOut(BaseModel):
    updated_at: datetime
    total_teams: int
    escaped_count: int
    rows: list[LeaderboardRow]


class TeamSummary(BaseModel):
    id: str
    code: str
    name: str
    members: list[str]
    status: str
    escaped: bool
    solved: int
    hints_used: int
    score: int
    elapsed_seconds: int | None
    last_activity_at: datetime | None
    rooms: list[RoomPip]


class TeamDetail(TeamSummary):
    started_at: datetime | None
    finished_at: datetime | None
    submissions: int


# ── Admin ─────────────────────────────────────────────────────────────────


class TeamCreate(Strict):
    code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=60)
    members: list[str] = Field(default_factory=list, max_length=10)
    pin: str | None = Field(default=None, pattern=r"^\d{6}$")


class TeamCreated(TeamSummary):
    pin: str


class TeamUpdate(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    members: list[str] | None = Field(default=None, max_length=10)
    status: str | None = Field(default=None, pattern="^(racing|escaped|expired)$")


class SubmissionOut(BaseModel):
    id: int | None
    team_id: str
    team_name: str
    room_id: str
    passed: bool
    tests_passed: int
    tests_total: int
    error: str | None
    code: str
    language: str = "javascript"
    created_at: datetime | None


class OkResponse(BaseModel):
    ok: bool = True
