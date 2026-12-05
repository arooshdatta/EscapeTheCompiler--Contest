"""Stable per-team reward codes for the five vaults."""

import base64
import hashlib
import hmac

from app.config import get_settings
from app.content.rooms import ROOMS

ROOM_CODE_LENGTH = 8
_TEST_CODE_SECRET = "escape-the-compiler-deterministic-test-code-key"


def room_code(team_id: str, room_id: str) -> str:
    """Create a readable, deterministic code without storing it in the database."""
    secret = get_settings().jwt_secret or _TEST_CODE_SECRET
    message = f"etc:room-code:v1:{team_id}:{room_id}".encode("utf-8")
    digest = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).digest()
    return base64.b32encode(digest).decode("ascii").rstrip("=")[:ROOM_CODE_LENGTH]


def final_escape_code(team_id: str) -> str:
    """Assemble all five vault rewards in their displayed order."""
    return "".join(room_code(team_id, room.id) for room in ROOMS)
