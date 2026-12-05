"""Tests for Python, C++, and Java code runners."""

import pytest

from app.content.rooms import Room, TestCase as RoomTestCase, get_room
from app.services import code_runner


def test_python_runner_correct_solution():
    room = get_room("stack")
    code = """
def first_unique(s: str) -> int:
    counts = {}
    for ch in s:
        counts[ch] = counts.get(ch, 0) + 1
    for i, ch in enumerate(s):
        if counts[ch] == 1:
            return i
    return -1
"""
    result = code_runner.run_tests(code, room, language="python")
    assert result.fatal is None
    assert result.all_passed
    assert result.passed == len(room.tests)


def test_python_runner_wrong_answer():
    room = get_room("stack")
    code = "def first_unique(s): return 9999"
    result = code_runner.run_tests(code, room, language="python")
    assert result.fatal is None
    assert not result.all_passed
    assert result.passed == 0


def test_first_three_cases_and_failed_hidden_case_are_revealed():
    room = get_room("stack")
    code = '''
def first_unique(s):
    values = {
        "leetcode": 0,
        "loveleetcode": 2,
        "aabb": 9999,
        "z": 9999,
        "aabbc": 4,
    }
    return values[s]
'''
    result = code_runner.run_tests(code, room, language="python")

    sample, third, failed_hidden = result.tests[0], result.tests[2], result.tests[3]
    assert sample.input == room.tests[0].args
    assert sample.expected == room.tests[0].expected
    assert sample.actual == 0
    assert third.input == room.tests[2].args
    assert third.expected == room.tests[2].expected
    assert third.actual == 9999
    assert failed_hidden.input == room.tests[3].args
    assert failed_hidden.expected == room.tests[3].expected
    assert failed_hidden.actual == 9999
    assert failed_hidden.revealed_on_fail is True
    assert result.tests[4].input is None


def test_each_room_has_sample_and_hidden_test_coverage():
    from app.content.rooms import ROOMS

    for room in ROOMS:
        assert 8 <= len(room.tests) <= 12
        expected_samples = 2 if room.id == "debug" else 3
        assert all(test.is_sample for test in room.tests[:expected_samples])
        assert all(not test.is_sample for test in room.tests[expected_samples:])


def test_python_runner_syntax_error():
    room = get_room("stack")
    code = "def first_unique(s): return 0 +"
    result = code_runner.run_tests(code, room, language="python")
    assert result.fatal is not None
    assert "Syntax" in result.fatal or "error" in result.fatal


def test_python_runner_does_not_inherit_jwt_secret(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "sensitive-test-secret")
    room = Room(
        id="environment",
        number=0,
        title="Environment isolation",
        topic="Security",
        prompt="",
        starter_code="",
        entrypoint="read_secret",
        tests=(RoomTestCase(args=[], expected=None),),
        hints=(),
        code_piece="",
        entrypoints={"python": "read_secret"},
    )
    code = """
import os

def read_secret():
    value = os.environ.get("JWT_SECRET")
    print(value)
    return value
"""

    result = code_runner.run_tests(code, room, language="python")

    assert result.fatal is None
    assert result.all_passed


def test_cpp_runner_correct_solution():
    room = get_room("debug")
    code = """
#include <vector>

int weightedChecksum(const std::vector<int>& nums) {
    int total = 0;
    for (size_t i = 0; i < nums.size(); ++i) {
        int val = nums[i];
        if (val < 0) continue;
        if (val % 2 == 0) total += val;
        else total += val * 2;
    }
    return total;
}
"""
    result = code_runner.run_tests(code, room, language="cpp")
    assert result.fatal is None
    assert result.all_passed
    assert result.passed == len(room.tests)


def test_cpp_runner_compilation_error():
    room = get_room("debug")
    code = "int weightedChecksum(const std::vector<int>& nums) { return undefined_var; }"
    result = code_runner.run_tests(code, room, language="cpp")
    assert result.fatal is not None
    assert "Compilation error" in result.fatal


def test_cpp_runner_serializes_bracket_results_as_json_booleans():
    room = get_room("graph")
    code = """
bool isValid(const std::string& s) {
    std::vector<char> stack;
    for (char ch : s) {
        if (ch == '(' || ch == '[' || ch == '{') stack.push_back(ch);
        else {
            if (stack.empty()) return false;
            char open = stack.back();
            stack.pop_back();
            if ((ch == ')' && open != '(') || (ch == ']' && open != '[') || (ch == '}' && open != '{')) return false;
        }
    }
    return stack.empty();
}
"""
    result = code_runner.run_tests(code, room, language="cpp")
    assert result.fatal is None
    assert result.all_passed


def test_java_runner_correct_solution():
    room = get_room("debug")
    code = """
import java.util.*;

public class Solution {
    public int weightedChecksum(int[] nums) {
        int total = 0;
        for (int val : nums) {
            if (val < 0) continue;
            if (val % 2 == 0) total += val;
            else total += val * 2;
        }
        return total;
    }
}
"""
    result = code_runner.run_tests(code, room, language="java")
    assert result.fatal is None
    assert result.all_passed
    assert result.passed == len(room.tests)


def test_java_runner_compilation_error():
    room = get_room("debug")
    code = "public class Solution { invalid java syntax }"
    result = code_runner.run_tests(code, room, language="java")
    assert result.fatal is not None
    assert "Compilation error" in result.fatal
