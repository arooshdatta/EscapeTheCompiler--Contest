"""Public room catalogue: what a room is, never what it tests."""

from fastapi import APIRouter, Depends

from app.clock import utcnow
from app.content.rooms import ROOMS
from app.deps import get_current_team, get_repository
from app.models import Team
from app.repository import Repository
from app.schemas import RoomPublic
from app.services import timers

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


@router.get("", response_model=list[RoomPublic])
def list_rooms(
    team: Team = Depends(get_current_team),
    repo: Repository = Depends(get_repository),
) -> list[RoomPublic]:
    event = repo.get_event(team.event_id)
    if event is None:
        return []

    progress = {row.room_id: row for row in repo.list_progress(team.id)}
    now = utcnow()
    result = []
    previous_solved = True
    for room in ROOMS:
        room_progress = progress.get(room.id)
        locked = not previous_solved
        visible = (
            not locked
            and timers.room_status(room_progress, event, now) != "unopened"
        )
        result.append(RoomPublic(
            id=room.id,
            number=room.number,
            title=room.title,
            topic=room.topic,
            prompt=room.prompt if visible else None,
            starter_code=room.starter_code if visible else None,
            starter_codes=room.starter_codes if visible else None,
        ))
        previous_solved = bool(room_progress and room_progress.solved_at is not None)
    return result
