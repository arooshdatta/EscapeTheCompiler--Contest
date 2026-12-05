"""End-to-end backend behaviour, through the real HTTP API.

The database is the in-memory repository, but everything else is real:
JWT auth, the game rules, and the Node sandbox.
"""

from datetime import timedelta

from app.clock import utcnow
from app.models import Progress, Submission
from app.security import verify_passcode
from app.services.room_codes import final_escape_code, room_code
from conftest import TEAM_PIN

SOLUTIONS = {
    "debug": """
function weightedChecksum(nums) {
  let total = 0;
  for (let i = 0; i < nums.length; i++) {
    const val = nums[i];
    if (val < 0) continue;
    if (val % 2 === 0) total += val;
    else total += val * 2;
  }
  return total;
}
""",
    "stack": """
function firstUnique(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  for (let i = 0; i < s.length; i++) {
    if (counts.get(s[i]) === 1) return i;
  }
  return -1;
}
""",
    "array": """
function maxProfit(prices) {
  let minPrice = Infinity, best = 0;
  for (const price of prices) {
    minPrice = Math.min(minPrice, price);
    best = Math.max(best, price - minPrice);
  }
  return best;
}
""",
    "graph": """
function isValid(s) {
  const stack = [], pairs = { ')': '(', ']': '[', '}': '{' };
  for (const ch of s) {
    if ('([{'.includes(ch)) stack.push(ch);
    else if (stack.pop() !== pairs[ch]) return false;
  }
  return stack.length === 0;
}
""",
    "cipher": """
function decodeCipher(cipher, key) {
  let out = '', keyIndex = 0;
  for (const ch of cipher) {
    if (ch === ' ') { out += ch; continue; }
    const shift = key.charCodeAt(keyIndex % key.length) - 97;
    out += String.fromCharCode((ch.charCodeAt(0) - 97 - shift + 26) % 26 + 97);
    keyIndex++;
  }
  return out;
}
""",
}

ROOM_ORDER = ["debug", "stack", "array", "graph", "cipher"]


def solve_debug(client, headers):
    response = client.post(
        "/api/game/rooms/debug/run",
        json={"code": SOLUTIONS["debug"]},
        headers=headers,
    )
    assert response.status_code == 200, response.text



def test_registration_requires_team_name(client):
    response = client.post(
        "/api/auth/register",
        json={"pin": TEAM_PIN, "members": ["Aarav"]},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "invalid_input"
    assert response.json()["field"] == "team_name"
    assert response.json()["message"].startswith("team_name:")


def test_registration_generates_code_without_starting_team(client, repo):
    response = client.post(
        "/api/auth/register",
        json={
            "team_name": "New Team",
            "pin": TEAM_PIN,
            "members": ["Aarav", "Meera"],
        },
    )
    assert response.status_code == 200, response.text
    code = response.json()["team_code"]
    assert len(code) == 4 and code.isalnum() and code == code.upper()
    team = repo.find_team(repo.get_active_event().id, code)
    assert team is not None
    assert team.started_at is None
    assert team.pin_hash and verify_passcode(TEAM_PIN, team.pin_hash)
    login = client.post("/api/auth/login", json={"team_code": code, "pin": TEAM_PIN})
    assert login.status_code == 200, login.text
    assert repo.find_team(repo.get_active_event().id, code).started_at is not None


def test_registration_retries_unique_team_code_collision(client, monkeypatch):
    first = client.post(
        "/api/auth/register",
        json={
            "team_name": "First Team",
            "pin": TEAM_PIN,
            "members": ["Aarav"],
        },
    )
    assert first.status_code == 200

    from app.routers import auth as auth_router

    codes = iter([first.json()["team_code"], "A0B1"])
    monkeypatch.setattr(auth_router, "_new_team_code", lambda: next(codes))
    second = client.post(
        "/api/auth/register",
        json={
            "team_name": "Second Team",
            "pin": TEAM_PIN,
            "members": ["Meera"],
        },
    )
    assert second.status_code == 200, second.text
    assert second.json()["team_code"] == "A0B1"


def test_organizer_rejects_duplicate_team_codes(client, organizer_auth):
    payload = {"code": "DUPL", "name": "First", "members": []}
    first = client.post("/api/admin/teams", json=payload, headers=organizer_auth)
    duplicate = client.post("/api/admin/teams", json=payload, headers=organizer_auth)

    assert first.status_code == 200, first.text
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "team_exists"


def test_missing_team_and_wrong_pin_have_same_error(client, auth):
    auth()
    wrong_pin = client.post(
        "/api/auth/login",
        json={"team_code": auth.team_code, "pin": "000000"},
    )
    missing_code = "ZZZZ" if auth.team_code != "ZZZZ" else "YYYY"
    missing_team = client.post(
        "/api/auth/login", json={"team_code": missing_code, "pin": TEAM_PIN}
    )
    assert wrong_pin.status_code == missing_team.status_code == 401
    assert wrong_pin.json() == missing_team.json()
    assert wrong_pin.json()["message"] == "Team code or PIN is incorrect."


def test_team_login_locks_after_five_failed_pins(client, auth, repo):
    auth()
    responses = [
        client.post(
            "/api/auth/login",
            json={"team_code": auth.team_code, "pin": "000000"},
        )
        for _ in range(5)
    ]
    assert [response.status_code for response in responses] == [401, 401, 401, 401, 429]
    assert responses[-1].json()["code"] == "locked"
    team = repo.find_team(repo.get_active_event().id, auth.team_code)
    assert team.failed_logins == 5
    assert team.locked_until is not None and team.locked_until > utcnow()


def test_registration_rejects_non_six_digit_pin(client):
    res = client.post(
        "/api/auth/register",
        json={
            "team_name": "Secret Agents",
            "pin": "1234",
            "members": ["Aarav"],
        },
    )
    assert res.status_code == 422
    assert res.json()["code"] == "invalid_input"
    assert res.json()["field"] == "pin"


def test_registration_does_not_require_event_join_code(client):
    res = client.post(
        "/api/auth/register",
        json={
            "team_name": "Secret Agents",
            "pin": TEAM_PIN,
            "members": ["Aarav"],
        },
    )
    assert res.status_code == 200, res.text


def test_state_requires_a_token(client):
    assert client.get("/api/game/state").status_code == 401


def test_rooms_require_team_token_and_hide_unopened_content(client, auth):
    assert client.get("/api/rooms").status_code == 401
    headers = auth()
    response = client.get("/api/rooms", headers=headers)
    assert response.status_code == 200
    assert all(room["prompt"] is None for room in response.json())
    assert all(room["starter_codes"] is None for room in response.json())
    assert [room["id"] for room in response.json()] == ROOM_ORDER
    state = client.get("/api/game/state", headers=headers).json()
    assert all(room["code_piece"] is None for room in state["rooms"])


def test_room_open_and_run_are_blocked_before_event_start(client, auth, repo):
    event = repo.get_active_event()
    event.starts_at = None
    repo.save_event(event)
    headers = auth()

    opened = client.post("/api/game/rooms/stack/open", headers=headers)
    run = client.post(
        "/api/game/rooms/stack/run",
        json={"code": SOLUTIONS["stack"]},
        headers=headers,
    )
    assert opened.status_code == run.status_code == 403
    assert opened.json()["code"] == run.json()["code"] == "not_started"


def test_rooms_unlock_sequentially_and_active_time_can_pause(client, auth, repo):
    headers = auth()
    locked_open = client.post("/api/game/rooms/stack/open", headers=headers)
    locked_run = client.post(
        "/api/game/rooms/stack/run", json={"code": SOLUTIONS["stack"]}, headers=headers
    )
    assert locked_open.status_code == locked_run.status_code == 403
    assert locked_open.json()["message"] == (
        "Solve the previous room first to unlock this room."
    )
    assert locked_run.json()["message"] == locked_open.json()["message"]

    solve_debug(client, headers)
    opened = client.post("/api/game/rooms/stack/open", headers=headers)
    assert opened.status_code == 200, opened.text
    team = repo.list_teams(repo.get_active_event().id)[0]
    progress = repo.get_progress(team.id, "stack")
    progress.active_since = utcnow() - timedelta(seconds=120)
    repo.save_progress(progress)

    paused = client.post("/api/game/rooms/pause", headers=headers)
    assert paused.status_code == 200, paused.text
    progress = repo.get_progress(team.id, "stack")
    assert progress.active_since is None
    assert 119 <= progress.elapsed_seconds <= 121

    resumed = client.post("/api/game/rooms/stack/focus", headers=headers)
    assert resumed.status_code == 200, resumed.text
    progress = repo.get_progress(team.id, "stack")
    assert progress.active_since is not None
    assert 119 <= progress.elapsed_seconds <= 121


def test_focus_and_pause_are_noops_for_inactive_room_or_event_states(client, auth, repo):
    headers = auth()

    # An unopened, currently unlocked room is a harmless focus no-op.
    unopened = client.post("/api/game/rooms/debug/focus", headers=headers)
    assert unopened.status_code == 200, unopened.text

    solve_debug(client, headers)
    solved = client.post("/api/game/rooms/debug/focus", headers=headers)
    assert solved.status_code == 200, solved.text

    # A room behind the sequential gate remains the only focus conflict.
    locked = client.post("/api/game/rooms/array/focus", headers=headers)
    assert locked.status_code == 403

    event = repo.get_active_event()
    event.paused_at = utcnow()
    repo.save_event(event)
    paused_focus = client.post("/api/game/rooms/debug/focus", headers=headers)
    paused = client.post("/api/game/rooms/pause", headers=headers)
    assert paused_focus.status_code == paused.status_code == 200


def test_expired_room_can_be_reattempted_with_fresh_timer_and_negative_score(client, auth, repo):
    headers = auth()
    team = repo.find_team(repo.get_active_event().id, auth.team_code)
    not_expired = client.post("/api/game/rooms/debug/reattempt", headers=headers)
    assert not_expired.status_code == 409

    locked = client.post("/api/game/rooms/stack/reattempt", headers=headers)
    assert locked.status_code == 403

    expired_at = utcnow() - timedelta(minutes=15)
    repo.save_progress(
        Progress(
            team_id=team.id,
            room_id="debug",
            opened_at=expired_at,
            timed_out=True,
            elapsed_seconds=15 * 60,
        )
    )

    response = client.post("/api/game/rooms/debug/reattempt", headers=headers)

    assert response.status_code == 200, response.text
    body = response.json()
    debug = next(room for room in body["rooms"] if room["id"] == "debug")
    assert debug["status"] == "open"
    assert 0 <= debug["elapsed_seconds"] < 1
    assert debug["active_since"] is not None
    assert body["team"]["score"] == -50

    # Reattempt deductions remain effective below zero.
    progress = repo.get_progress(team.id, "debug")
    progress.active_since = None
    progress.timed_out = True
    progress.elapsed_seconds = 15 * 60
    repo.save_progress(progress)
    second = client.post("/api/game/rooms/debug/reattempt", headers=headers)
    assert second.status_code == 200, second.text
    assert second.json()["team"]["score"] == -100


def test_python_code_execution_does_not_inherit_application_secrets(client, auth):
    headers = auth()
    solve_debug(client, headers)
    code = '''
import os

def first_unique(s):
    return {
        "jwt": os.environ.get("JWT_SECRET"),
        "supabase_key": os.environ.get("SUPABASE_SECRET_KEY"),
        "supabase_url": os.environ.get("SUPABASE_URL"),
        "organizer_passcode": os.environ.get("ORGANIZER_PASSCODE"),
    }
'''

    response = client.post(
        "/api/game/rooms/stack/run",
        json={"code": code, "language": "python"},
        headers=headers,
    )

    assert response.status_code == 200, response.text
    samples = response.json()["cases"][:2]
    assert all(case["actual"] == {
        "jwt": None,
        "supabase_key": None,
        "supabase_url": None,
        "organizer_passcode": None,
    } for case in samples)


def test_debug_room_response_only_contains_blind_error_count(client, auth):
    headers = auth()
    from app.content.rooms import get_room

    starter = get_room("debug").starter_codes["javascript"]
    response = client.post(
        "/api/game/rooms/debug/run",
        json={"code": starter, "language": "javascript"},
        headers=headers,
    )

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["remaining_errors"] == 4
    assert payload["summary_message"] == "4 errors still persist."
    assert payload["fatal"] is None
    assert payload["passed"] is None and payload["total"] is None
    assert payload["cases"] == []
    diagnostic_text = f"{payload['summary_message']} {payload['fatal'] or ''}"
    for leaked_detail in ("SyntaxError", "Traceback", "line 1", "Expected", "Actual", "4, 6, 8", "18"):
        assert leaked_detail not in diagnostic_text


def test_organizer_can_start_pause_and_resume_event(client, repo, organizer_auth):
    event = repo.get_active_event()
    event.starts_at = None
    repo.save_event(event)

    headers = organizer_auth
    started = client.post("/api/admin/event/start", headers=headers)
    assert started.status_code == 200, started.text
    starts_at = started.json()["starts_at"]
    assert starts_at is not None

    paused = client.post("/api/admin/event/pause", headers=headers)
    assert paused.status_code == 200, paused.text
    assert paused.json()["paused_at"] is not None

    resumed = client.post("/api/admin/event/start", headers=headers)
    assert resumed.status_code == 200, resumed.text
    assert resumed.json()["starts_at"] == starts_at
    assert resumed.json()["paused_at"] is None


def test_organizer_can_read_event_control_state(client, organizer_auth):
    response = client.get("/api/admin/event", headers=organizer_auth)

    assert response.status_code == 200
    assert "starts_at" in response.json()
    assert "paused_at" in response.json()


def test_full_run_solves_every_room_and_escapes(client, auth, repo):
    headers = auth()

    state = client.get("/api/game/state", headers=headers).json()
    assert [room["status"] for room in state["rooms"]] == ["unopened"] * 5
    assert [room["id"] for room in state["rooms"]] == ROOM_ORDER
    assert [room["locked"] for room in state["rooms"]] == [False, True, True, True, True]
    assert all(room["prompt"] is None for room in state["rooms"])
    assert all(room["starter_codes"] is None for room in state["rooms"])
    assert state["can_escape"] is False
    team = repo.find_team(repo.get_active_event().id, auth.team_code)

    for room_id, solution in SOLUTIONS.items():
        response = client.post(
            f"/api/game/rooms/{room_id}/run",
            json={"code": solution},
            headers=headers,
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["fatal"] is None, body
        current_room = next(room for room in body["state"]["rooms"] if room["id"] == room_id)
        assert current_room["code_piece"] == room_code(team.id, room_id)
        if room_id == "debug":
            assert body["cases"] == []
            assert body["remaining_errors"] == 0
        else:
            assert body["passed"] == body["total"], body
            assert body["cases"] and all(case["passed"] for case in body["cases"])

    state = client.get("/api/game/state", headers=headers).json()
    assert state["can_escape"] is True
    # 5 rooms x (100 solved + 30 speed) and no escape bonus yet
    assert state["score"]["total"] == 650
    assert all(row.language == "javascript" for row in repo.list_submissions(limit=100))

    team = repo.find_team(repo.get_active_event().id, auth.team_code)
    for expected_attempts in range(20):
        assert repo.claim_final_attempt(team.id, expected_attempts, utcnow())
    exhausted = client.post(
        "/api/game/final", json={"code": "0"}, headers=headers
    )
    assert exhausted.status_code == 429
    assert exhausted.json()["code"] == "final_attempts_exhausted"
    repo.reset_final_attempts(team.id)

    wrong = client.post(
        "/api/game/final", json={"code": "0"}, headers=headers
    )
    assert wrong.status_code == 400
    assert wrong.json()["code"] == "bad_final"

    cooldown = client.post(
        "/api/game/final", json={"code": "0"}, headers=headers
    )
    assert cooldown.status_code == 429
    assert cooldown.json()["code"] == "too_fast"
    repo.teams[team.id].final_last_attempt_at = utcnow() - timedelta(seconds=3)

    expected_code = final_escape_code(team.id)
    final = client.post(
        "/api/game/final",
        json={"code": f" \n{expected_code.lower()}\t "},
        headers=headers,
    )
    assert final.status_code == 200, final.text
    assert final.json()["escaped"] is True
    assert final.json()["state"]["team"]["status"] == "escaped"
    assert final.json()["state"]["score"]["total"] == 700

    board = client.get("/api/leaderboard").json()
    assert board["total_teams"] == 1
    assert board["rows"][0]["code"] == auth.team_code
    assert board["rows"][0]["score"] == 700


def test_team_cannot_escape_with_another_teams_room_codes(client, auth, repo):
    team_a_headers = auth("Team A")
    event_id = repo.get_active_event().id
    team_a_id = repo.find_team(event_id, auth.team_code).id
    team_b_headers = auth("Team B")
    team_b_id = repo.find_team(event_id, auth.team_code).id

    for room_id, solution in SOLUTIONS.items():
        solved = client.post(
            f"/api/game/rooms/{room_id}/run",
            json={"code": solution},
            headers=team_a_headers,
        )
        assert solved.status_code == 200, solved.text

    foreign_code = final_escape_code(team_b_id)
    rejected = client.post(
        "/api/game/final",
        json={"code": foreign_code},
        headers=team_a_headers,
    )
    assert rejected.status_code == 400
    assert rejected.json()["code"] == "bad_final"
    assert room_code(team_a_id, "debug") != room_code(team_b_id, "debug")


def test_hint_reduces_score_and_is_limited(client, auth):
    headers = auth()
    solve_debug(client, headers)

    first = client.post("/api/game/rooms/stack/hint", headers=headers)
    assert first.status_code == 200
    body = first.json()
    assert body["hints_used"] == 1
    assert body["hints_available"] == 2
    assert body["hint"]
    assert body["state"]["rooms"][1]["hints"] == [body["hint"]]
    for _ in range(2):
        assert client.post("/api/game/rooms/stack/hint", headers=headers).status_code == 200

    exhausted = client.post("/api/game/rooms/stack/hint", headers=headers)
    assert exhausted.status_code == 409
    assert exhausted.json()["code"] == "no_hints_left"


def test_debug_hints_are_returned_in_each_language(client, auth):
    headers = auth()
    response = client.post("/api/game/rooms/debug/hint", headers=headers)

    assert response.status_code == 200, response.text
    room = response.json()["state"]["rooms"][0]
    assert room["hints_by_language"]["python"] == [
        "Keep the for-loop colon and use nums[i] for the current value."
    ]
    assert room["hints_by_language"]["javascript"] == [
        "A running total changes, so declare it with let; stop at i < nums.length."
    ]


def test_hint_and_solve_claims_use_compare_and_set(repo, auth):
    auth()
    team = repo.find_team(repo.get_active_event().id, auth.team_code)
    progress = Progress(
        team_id=team.id,
        room_id="stack",
        opened_at=utcnow(),
        active_since=utcnow(),
    )
    repo.save_progress(progress)

    assert repo.claim_hint(team.id, "stack", old_value=0)
    assert not repo.claim_hint(team.id, "stack", old_value=0)
    assert not repo.claim_solve(team.id, "stack", old_hints_used=0, solved_at=utcnow())
    assert repo.claim_solve(team.id, "stack", old_hints_used=1, solved_at=utcnow())
    assert not repo.claim_solve(team.id, "stack", old_hints_used=1, solved_at=utcnow())


def test_run_rate_limit(client, auth, repo):
    headers = auth()
    team = repo.find_team(repo.get_active_event().id, auth.team_code)
    repo.save_progress(Progress(team_id=team.id, room_id="debug", solved_at=utcnow()))
    for _ in range(15):
        repo.add_submission(
            Submission(
                team_id=team.id,
                room_id="array",
                code="already run",
                passed=False,
                tests_passed=0,
                tests_total=1,
            )
        )

    response = client.post(
        "/api/game/rooms/stack/run",
        json={"code": SOLUTIONS["stack"]},
        headers=headers,
    )
    assert response.status_code == 429
    assert response.json()["code"] == "run_rate_limited"
    assert int(response.headers["Retry-After"]) > 0


def test_run_rate_limit_isolated_between_teams_on_same_ip(client, auth, repo):
    headers_one = auth("First Team")
    code_one = auth.team_code
    headers_two = auth("Second Team")
    code_two = auth.team_code
    team_one = repo.find_team(repo.get_active_event().id, code_one)
    team_two = repo.find_team(repo.get_active_event().id, code_two)
    repo.save_progress(Progress(team_id=team_one.id, room_id="debug", solved_at=utcnow()))
    repo.save_progress(Progress(team_id=team_two.id, room_id="debug", solved_at=utcnow()))
    for _ in range(15):
        repo.add_submission(
            Submission(
                team_id=team_one.id,
                room_id="array",
                code="already run",
                passed=False,
                tests_passed=0,
                tests_total=1,
            )
        )

    limited = client.post(
        "/api/game/rooms/stack/run",
        json={"code": SOLUTIONS["stack"]},
        headers=headers_one,
    )
    other_team = client.post(
        "/api/game/rooms/stack/run",
        json={"code": SOLUTIONS["stack"]},
        headers=headers_two,
    )
    assert limited.status_code == 429
    assert other_team.status_code == 200, other_team.text


def test_room_closes_after_fifteen_minutes(client, auth, repo):
    headers = auth()
    event = repo.get_active_event()
    team = repo.list_teams(event.id)[0]

    repo.save_progress(
        Progress(
            team_id=team.id,
            room_id="stack",
            opened_at=utcnow() - timedelta(minutes=16),
            elapsed_seconds=16 * 60,
        )
    )

    repo.save_progress(Progress(team_id=team.id, room_id="debug", solved_at=utcnow()))
    state = client.get("/api/game/state", headers=headers).json()
    stack = state["rooms"][1]
    assert stack["status"] == "closed"
    assert stack["code_piece"] is None

    response = client.post(
        "/api/game/rooms/stack/run",
        json={"code": SOLUTIONS["stack"]},
        headers=headers,
    )
    assert response.status_code == 409
    assert response.json()["code"] == "room_closed"


def test_public_team_pages(client, auth):
    headers = auth()
    solve_debug(client, headers)
    client.post(
        "/api/game/rooms/stack/run", json={"code": SOLUTIONS["stack"]}, headers=headers
    )

    teams = client.get("/api/teams").json()
    assert len(teams) == 1
    assert teams[0]["members"] == ["Aarav", "Meera"]
    assert teams[0]["solved"] == 2
    assert teams[0]["rooms"][1]["status"] == "solved"

    detail = client.get(f"/api/teams/{teams[0]['id']}").json()
    assert detail["submissions"] == 2


def test_organizer_can_create_and_reset_teams(client, organizer_auth, repo):
    created = client.post(
        "/api/admin/teams",
        json={"code": "team99", "name": "Late Joiners", "members": ["Zoya"]},
        headers=organizer_auth,
    )
    assert created.status_code == 200, created.text
    assert created.json()["code"] == "TEAM99"
    assert len(created.json()["pin"]) == 6
    assert created.json()["pin"].isdigit()
    created_team = repo.find_team(repo.get_active_event().id, "TEAM99")
    assert created_team is not None
    assert verify_passcode(created.json()["pin"], created_team.pin_hash)
    login = client.post(
        "/api/auth/login",
        json={"team_code": "TEAM99", "pin": created.json()["pin"]},
    )
    assert login.status_code == 200, login.text
    assert "pin" not in client.get(
        "/api/admin/teams", headers=organizer_auth
    ).json()[0]

    repo.add_submission(
        Submission(
            team_id=created_team.id,
            room_id="stack",
            code="pass",
            passed=False,
            tests_passed=0,
            tests_total=1,
            language="python",
        )
    )
    assert repo.list_submissions(limit=1)[0].language == "python"

    reset = client.post("/api/admin/event/reset", headers=organizer_auth)
    assert reset.status_code == 200
    assert repo.count_submissions(created_team.id, "stack") == 0

    board = client.get("/api/leaderboard").json()
    assert all(row["score"] == 0 for row in board["rows"])
    assert board["escaped_count"] == 0


def test_organizer_can_delete_team(client, organizer_auth):
    created = client.post(
        "/api/admin/teams",
        json={"code": "TO_DELETE", "name": "Temp Team", "members": ["Tester"]},
        headers=organizer_auth,
    )
    assert created.status_code == 200
    team_id = created.json()["id"]

    delete_res = client.delete(f"/api/admin/teams/{team_id}", headers=organizer_auth)
    assert delete_res.status_code == 200
    assert delete_res.json()["ok"] is True

    # Verifying team is gone
    get_res = client.get(f"/api/teams/{team_id}")
    assert get_res.status_code == 404


def test_organizer_endpoints_need_an_organizer_token(client, auth):
    team_headers = auth()
    assert client.get("/api/admin/teams", headers=team_headers).status_code == 403


def test_organizer_login_locks_after_five_failed_attempts(client, repo):
    responses = [
        client.post("/api/auth/organizer", json={"passcode": "wrong-passcode"})
        for _ in range(5)
    ]
    assert [response.status_code for response in responses] == [401, 401, 401, 401, 429]
    assert responses[-1].json()["code"] == "locked"
    event = repo.get_active_event()
    assert event.organizer_failed_logins == 5
    assert event.organizer_locked_until is not None
    assert event.organizer_locked_until > utcnow()
