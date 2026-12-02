"""Deadline arithmetic. Small pure functions, easy to unit test."""

from datetime import datetime, timedelta

from app.clock import utcnow
from app.models import Event, Progress


def event_deadline(event: Event, now: datetime | None = None) -> datetime | None:
    if event.starts_at is None:
        return None
    paused_seconds = event.paused_seconds
    if event.paused_at is not None:
        paused_seconds += max(0, ((now or utcnow()) - event.paused_at).total_seconds())
    return event.starts_at + timedelta(seconds=event.total_seconds + paused_seconds)


def room_deadline(
    progress: Progress | None, event: Event, now: datetime | None = None
) -> datetime | None:
    if progress is None or progress.opened_at is None:
        return None
    deadline = progress.opened_at + timedelta(seconds=event.room_seconds)
    if event.paused_at and progress.opened_at < event.paused_at:
        deadline += max(timedelta(0), (now or utcnow()) - event.paused_at)
    return deadline


def room_status(progress: Progress | None, event: Event, now: datetime) -> str:
    """unopened | open | solved | closed"""
    if progress is None:
        return "unopened"
    if progress.solved_at is not None:
        return "solved"
    if progress.timed_out:
        return "closed"
    deadline = room_deadline(progress, event, now)
    room_now = min(now, event.paused_at) if event.paused_at else now
    if deadline is not None and room_now >= deadline:
        return "closed"
    return "open"


def was_solved_fast(progress: Progress) -> bool:
    if progress.opened_at is None or progress.solved_at is None:
        return False
    return progress.solved_at - progress.opened_at <= timedelta(minutes=10)
