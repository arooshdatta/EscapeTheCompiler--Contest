from app.content.rooms import get_room
from app.services.debug_diagnostics import remaining_errors
from app.services.js_runner import CaseResult, RunResult


def test_each_language_starter_has_five_blind_diagnostic_bugs():
    room = get_room("debug")
    compile_error = RunResult(total=len(room.tests), fatal="compiler details must remain private")

    for language, code in room.starter_codes.items():
        assert remaining_errors(code, language, room, compile_error) == 5


def test_blind_count_decreases_when_known_bug_signatures_are_fixed():
    room = get_room("debug")
    code = room.starter_codes["javascript"]
    compile_error = RunResult(total=len(room.tests), fatal="private compiler output")

    assert remaining_errors(code, "javascript", room, compile_error) == 5
    code = code.replace("sum + = arr[i]", "sum += arr[i]")
    assert remaining_errors(code, "javascript", room, compile_error) == 4
    code = code.replace("let sum = 1", "let sum = 0")
    assert remaining_errors(code, "javascript", room, compile_error) == 3


def test_clean_debug_code_only_reports_zero_when_all_tests_pass():
    room = get_room("debug")
    clean_code = "function sumArray(arr) { return arr.reduce((a, b) => a + b, 0); }"
    failed_cases = [CaseResult(index=i, passed=False) for i in range(len(room.tests))]
    failed = RunResult(tests=failed_cases, total=len(room.tests), passed=0)
    assert remaining_errors(clean_code, "javascript", room, failed) > 0

    passed_cases = [CaseResult(index=i, passed=True) for i in range(len(room.tests))]
    passed = RunResult(tests=passed_cases, total=len(room.tests), passed=len(room.tests))
    assert remaining_errors(clean_code, "javascript", room, passed) == 0
