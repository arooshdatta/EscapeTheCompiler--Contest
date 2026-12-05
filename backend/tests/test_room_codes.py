import re

from app.content.rooms import ROOMS
from app.services.room_codes import final_escape_code, room_code


def test_room_codes_are_stable_and_team_specific():
    first_team = "team-alpha"
    second_team = "team-beta"

    first_team_codes = [room_code(first_team, room.id) for room in ROOMS]
    repeated_codes = [room_code(first_team, room.id) for room in ROOMS]
    second_team_codes = [room_code(second_team, room.id) for room in ROOMS]

    assert first_team_codes == repeated_codes
    assert len(set(first_team_codes)) == len(ROOMS)
    assert all(re.fullmatch(r"[A-Z2-7]{8}", code) for code in first_team_codes)
    assert first_team_codes != second_team_codes
    assert all(left != right for left, right in zip(first_team_codes, second_team_codes))
    assert final_escape_code(first_team) == "".join(first_team_codes)
    assert final_escape_code(first_team) == final_escape_code(first_team)
    assert final_escape_code(first_team) != final_escape_code(second_team)
