"""Tests for Python, C++, and Java code runners."""

import pytest

from app.content.rooms import Room, TestCase as RoomTestCase, get_room
from app.services import code_runner


def test_python_runner_correct_solution():
    room = get_room("stack")
    code = """
def eval_postfix(tokens: list[str]) -> int:
    stack = []
    for t in tokens:
        if t in "+-*/":
            b = stack.pop()
            a = stack.pop()
            if t == "+": stack.append(a + b)
            elif t == "-": stack.append(a - b)
            elif t == "*": stack.append(a * b)
            elif t == "/": stack.append(int(a / b))
        else:
            stack.append(int(t))
    return stack[-1]
"""
    result = code_runner.run_tests(code, room, language="python")
    assert result.fatal is None
    assert result.all_passed
    assert result.passed == len(room.tests)


def test_python_runner_wrong_answer():
    room = get_room("stack")
    code = "def eval_postfix(tokens): return 9999"
    result = code_runner.run_tests(code, room, language="python")
    assert result.fatal is None
    assert not result.all_passed
    assert result.passed == 0


def test_sample_output_is_visible_but_hidden_test_details_are_not():
    room = get_room("stack")
    result = code_runner.run_tests("def eval_postfix(tokens): return 9999", room, language="python")

    sample, hidden = result.tests[0], result.tests[2]
    assert sample.input == room.tests[0].args
    assert sample.expected == room.tests[0].expected
    assert sample.actual == 9999
    assert hidden.input is None
    assert hidden.expected is None
    assert hidden.actual is None
    assert hidden.got is None
    assert hidden.error is None


def test_each_room_has_sample_and_hidden_test_coverage():
    from app.content.rooms import ROOMS

    for room in ROOMS:
        assert 8 <= len(room.tests) <= 12
        assert all(test.is_sample for test in room.tests[:2])
        assert all(not test.is_sample for test in room.tests[2:])


def test_python_runner_syntax_error():
    room = get_room("stack")
    code = "def eval_postfix(tokens): return 0 +"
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

int sumArray(const std::vector<int>& arr) {
    int sum = 0;
    for (size_t i = 0; i < arr.size(); ++i) {
        sum += arr[i];
    }
    return sum;
}
"""
    result = code_runner.run_tests(code, room, language="cpp")
    assert result.fatal is None
    assert result.all_passed
    assert result.passed == len(room.tests)


def test_cpp_runner_compilation_error():
    room = get_room("debug")
    code = "int sumArray(const std::vector<int>& arr) { return undefined_var; }"
    result = code_runner.run_tests(code, room, language="cpp")
    assert result.fatal is not None
    assert "Compilation error" in result.fatal


def test_java_runner_correct_solution():
    room = get_room("debug")
    code = """
import java.util.*;

public class Solution {
    public int sumArray(List<Integer> arr) {
        int sum = 0;
        for (int i = 0; i < arr.size(); i++) {
            sum += arr.get(i);
        }
        return sum;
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
