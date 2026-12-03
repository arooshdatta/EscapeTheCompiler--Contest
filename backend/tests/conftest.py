"""Shared fixtures with explicit, isolated test-only application settings."""

import os

ORGANIZER_PASSCODE = "test-organizer-passcode"
PASSCODE = "EVENT-ACCESS"
TEAM_PIN = "123456"
TEST_JWT_SECRET = "test-secret-at-least-thirty-two-bytes-long"
TEST_SUPABASE_SECRET = "test-only-supabase-secret-never-inherited"

# The FastAPI app and its cached settings are imported below, so configure the
# test environment first. These credentials are intentionally unusable outside
# the in-memory test repository.
os.environ.update(
    {
        "JWT_SECRET": TEST_JWT_SECRET,
        "REPOSITORY": "memory",
        "RUNNER_MODE": "local",
        "RUNNER_URL": "",
        "ORGANIZER_PASSCODE": ORGANIZER_PASSCODE,
        "FINAL_CODE": "7281",
        "FINAL_WORD": "NEXUS",
        "SUPABASE_URL": "https://test-only.invalid",
        "SUPABASE_SECRET_KEY": TEST_SUPABASE_SECRET,
    }
)

import pytest
from fastapi.testclient import TestClient

from app.clock import utcnow
from app.config import Settings, get_settings
from app.deps import get_repository
from app.main import app
from app.memory_repository import MemoryRepository
from app.security import hash_passcode

get_settings.cache_clear()


@pytest.fixture(scope="session")
def test_settings() -> Settings:
    """The explicit test settings used to configure app and auth fixtures."""
    return get_settings()


@pytest.fixture(scope="session")
def join_code_hash() -> str:
    # Hashing is deliberately slow; calculate the shared event join code once.
    return hash_passcode(PASSCODE)


@pytest.fixture
def repo(join_code_hash) -> MemoryRepository:
    repository = MemoryRepository()
    event = repository.create_event("test", "Test event", join_code_hash, 90 * 60, 15 * 60)
    event.starts_at = utcnow()
    repository.save_event(event)
    return repository


@pytest.fixture
def client(repo):
    app.dependency_overrides[get_repository] = lambda: repo
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def auth(client):
    """Register and log in a team with the same explicit test credentials."""

    def login(name: str = "Null Pointer Exception", members=None):
        registration = client.post(
            "/api/auth/register",
            json={
                "join_code": PASSCODE,
                "team_name": name,
                "pin": TEAM_PIN,
                "members": members if members is not None else ["Aarav", "Meera"],
            },
        )
        assert registration.status_code == 200, registration.text
        code = registration.json()["team_code"]
        response = client.post(
            "/api/auth/login",
            json={"team_code": code, "pin": TEAM_PIN},
        )
        assert response.status_code == 200, response.text
        login.team_code = code
        return {"Authorization": f"Bearer {response.json()['token']}"}

    login.team_code = None
    return login


@pytest.fixture
def organizer_auth(client, test_settings):
    response = client.post(
        "/api/auth/organizer",
        json={"passcode": test_settings.organizer_passcode},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}
