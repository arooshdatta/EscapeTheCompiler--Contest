"""Count the language-specific deliberate faults in the Debug Vault starter."""

import re

from app.content.rooms import Room
from app.services.js_runner import RunResult

BUG_PATTERNS: dict[str, tuple[re.Pattern[str], ...]] = {
    "javascript": (
        re.compile(r"\bconst\s+total\s*=\s*0\b"),
        re.compile(r"i\s*<=\s*nums\.length"),
        re.compile(r"if\s*\(\s*val\s*<\s*0\s*\)\s*break\s*;"),
        re.compile(r"if\s*\(\s*val\s*%\s*2\s*===\s*0\s*\)\s*;"),
    ),
    "python": (
        re.compile(r"^\s*for\s+i\s+in\s+range\(len\(nums\)\)\s*$", re.MULTILINE),
        re.compile(r"val\s*%\s*2\s*=\s*0"),
        re.compile(r"total\s*=\s*\+\s*val\s*\*\s*2"),
        re.compile(r"^\s{8,}return\s+total\s*$", re.MULTILINE),
    ),
    "cpp": (
        re.compile(r"\bint\s+total\s*;"),
        re.compile(r"i\s*<=\s*nums\.size\(\)"),
        re.compile(r"val\s*%\s*2\s*=\s*0"),
        re.compile(r"^\s*(?:else\s+)?total\s*\+=\s*val\s*\*\s*2\s*$", re.MULTILINE),
    ),
    "java": (
        re.compile(r"\bint\s+total\s*;"),
        re.compile(r"nums\.length\(\)"),
        re.compile(r"if\s*\(\s*val\s*<\s*0\s*\)\s*break\s*;"),
        re.compile(r"val\s*%\s*2\s*=\s*0"),
        re.compile(r"^\s*(?:else\s+)?total\s*\+=\s*val\s*\*\s*2\s*$", re.MULTILINE),
    ),
}


def remaining_errors(code: str, language: str, room: Room, result: RunResult) -> int:
    """Return a blind fault count without exposing compiler or test details."""
    normalized = {"js": "javascript", "py": "python", "c++": "cpp", "cplusplus": "cpp"}.get(
        language.strip().lower(), language.strip().lower()
    )
    patterns = BUG_PATTERNS.get(normalized)
    if patterns is None:
        return 5
    if result.all_passed:
        return 0

    matched = sum(bool(pattern.search(code)) for pattern in patterns)
    if result.fatal:
        return matched or len(patterns)
    if matched:
        return matched
    return min(5, _failed_test_groups(room, result))


def _failed_test_groups(room: Room, result: RunResult) -> int:
    groups: dict[str, bool] = {}
    for index, test in enumerate(room.tests):
        values = test.args[0] if test.args else []
        if not isinstance(values, list):
            continue
        group = "empty" if not values else "negative" if any(
            value < 0 for value in values if isinstance(value, (int, float))
        ) else "values"
        passed = index < len(result.tests) and result.tests[index].passed
        groups[group] = groups.get(group, False) or not passed
    return sum(groups.values())
