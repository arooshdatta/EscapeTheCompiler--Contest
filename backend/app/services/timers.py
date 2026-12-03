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


def room_elapsed(progress: Progress | None, now: datetime) -> float:
    if progress is None:
        return 0
    elapsed = progress.elapsed_seconds
    if progress.active_since is not None:
        elapsed += max(0, (now - progress.active_since).total_seconds())
    return elapsed


def room_deadline(
    progress: Progress | None, event: Event, now: datetime | None = None
) -> datetime | None:
    if progress is None or progress.opened_at is None or progress.active_since is None:
        return None
    current = now or utcnow()
    if event.paused_at is not None:
        current = min(current, event.paused_at)
    remaining = max(0, event.room_seconds - room_elapsed(progress, current))
    return current + timedelta(seconds=remaining)


def room_status(progress: Progress | None, event: Event, now: datetime) -> str:
    """unopened | open | solved | closed"""
    if progress is None:
        return "unopened"
    if progress.solved_at is not None:
        return "solved"
    room_now = min(now, event.paused_at) if event.paused_at is not None else now
    if progress.timed_out or room_elapsed(progress, room_now) >= event.room_seconds:
        return "closed"
    return "open"


def was_solved_fast(progress: Progress) -> bool:
    if progress.solved_at is None:
        return False
    return progress.elapsed_seconds <= 10 * 60
