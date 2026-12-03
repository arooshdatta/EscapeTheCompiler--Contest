"""Blind error counting for the Debug Room's five intentional defects."""

import re

from app.content.rooms import Room
from app.services.js_runner import RunResult

BUG_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "javascript": (
        re.compile(r"for\s*\(\s*let\s+i\s*=.*i\s*\+\+\s*\{"),
        re.compile(r"sum\s+\+\s+=\s*arr"),
        re.compile(r"let\s+sum\s*=\s*1\b"),
        re.compile(r"i\s*<=\s*arr\.length"),
        re.compile(r"return\s+arr\.length\s*;?"),
    ),
    "python": (
        re.compile(r"^\s*def\s+sum_array\(.*\)\s*->\s*int\s*$", re.MULTILINE),
        re.compile(r"^\s*for\s+i\s+in\s+range\([^\n]*\)\s*$", re.MULTILINE),
        re.compile(r"^\s*total\s*=\s*1\s*$", re.MULTILINE),
        re.compile(r"range\(\s*len\(arr\)\s*\+\s*1\s*\)"),
        re.compile(r"total\s*-=?\s*arr\[i\]"),
    ),
    "cpp": (
        re.compile(r"for\s*\(\s*size_t\s+i\s*=.*(?:i\+\+|\+\+i)\s*\{"),
        re.compile(r"sum\s*\+\s*=\s*arr"),
        re.compile(r"int\s+sum\s*=\s*1\b"),
        re.compile(r"i\s*<=\s*arr\.size\(\)"),
        re.compile(r"return\s+static_cast<int>\(arr\.size\(\)\)\s*;?"),
    ),
    "java": (
        re.compile(r"for\s*\(\s*int\s+i\s*=.*i\+\+\s*\{"),
        re.compile(r"sum\s*\+\s*=\s*arr\.get"),
        re.compile(r"int\s+sum\s*=\s*1\b"),
        re.compile(r"i\s*<=\s*arr\.size\(\)"),
        re.compile(r"return\s+arr\.size\(\)\s*;?"),
    ),
}


def remaining_errors(code: str, language: str, room: Room, result: RunResult) -> int:
    """Return 0–5 without exposing compiler or testcase details to players.

    The first two signatures per language count structural/compiler defects.
    The other signatures count the three deliberate logic defects. Once a
    language compiles, failing input groups provide a fallback for a logic bug
    that was repaired using a different expression than the starter suggests.
    """
    normalized = {"js": "javascript", "py": "python", "c++": "cpp", "cplusplus": "cpp"}.get(
        language.strip().lower(), language.strip().lower()
    )
    patterns = BUG_PATTERNS.get(normalized)
    if patterns is None:
        return 5
    if result.all_passed:
        return 0

    structural = sum(bool(pattern.search(code)) for pattern in patterns[:2])
    logic_signatures = sum(bool(pattern.search(code)) for pattern in patterns[2:])
    if result.fatal:
        return min(5, max(1, structural + logic_signatures))

    failed_groups = _failed_test_groups(room, result)
    logic_errors = logic_signatures or failed_groups
    return min(5, structural + logic_errors)


def _failed_test_groups(room: Room, result: RunResult) -> int:
    grouped: dict[str, bool] = {}
    for index, test in enumerate(room.tests):
        args = test.args[0] if test.args else []
        if not isinstance(args, list):
            continue
        if not args:
            group = "empty"
        elif any(value < 0 for value in args if isinstance(value, (int, float))):
            group = "negative"
        else:
            group = "multiple"
        case_passed = index < len(result.tests) and result.tests[index].passed
        grouped[group] = grouped.get(group, False) or not case_passed
    return sum(grouped.values())
