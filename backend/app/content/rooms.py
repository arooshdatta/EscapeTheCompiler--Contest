"""The five rooms, as data served to players by the API."""

from dataclasses import dataclass, field
from typing import Any

from app.config import get_settings

_SETTINGS = get_settings()


@dataclass(frozen=True)
class TestCase:
    """A test call and expected result; only samples are shown to players."""

    args: list[Any]
    expected: Any
    is_sample: bool = False


@dataclass(frozen=True)
class Room:
    id: str
    number: int
    title: str
    topic: str
    prompt: str
    starter_code: str
    entrypoint: str
    tests: tuple[TestCase, ...]
    hints: tuple[str, ...]
    code_piece: str
    starter_codes: dict[str, str] = field(default_factory=dict)
    entrypoints: dict[str, str] = field(default_factory=dict)
    hints_by_language: dict[str, list[str]] | None = None


ROOMS: tuple[Room, ...] = (
    Room(
        id="debug",
        number=1,
        title="Debug Vault",
        topic="Compiler Fault",
        prompt=(
            "Repair weighted_checksum(nums). Ignore negative numbers, add each "
            "non-negative even number once, and add each non-negative odd number "
            "twice. Return the accumulated total."
        ),
        starter_code=(
            "function weightedChecksum(nums) {\n"
            "  const total = 0;\n"
            "  for (let i = 0; i <= nums.length; i++) {\n"
            "    const val = nums[i];\n"
            "    if (val < 0) break;\n"
            "    if (val % 2 === 0); { total += val; }\n"
            "    else { total += val * 2; }\n"
            "  }\n"
            "  return total;\n"
            "}"
        ),
        entrypoint="weightedChecksum",
        starter_codes={
            "javascript": (
                "function weightedChecksum(nums) {\n"
                "  const total = 0;\n"
                "  for (let i = 0; i <= nums.length; i++) {\n"
                "    const val = nums[i];\n"
                "    if (val < 0) break;\n"
                "    if (val % 2 === 0); { total += val; }\n"
                "    else { total += val * 2; }\n"
                "  }\n"
                "  return total;\n"
                "}"
            ),
            "python": (
                "def weighted_checksum(nums: list[int]) -> int:\n"
                "    total = 0\n"
                "    for i in range(len(nums))\n"
                "        val = nums[i]\n"
                "        if val < 0:\n"
                "            continue\n"
                "        if val % 2 = 0:\n"
                "            total += val\n"
                "        else:\n"
                "            total =+ val * 2\n"
                "            return total\n"
            ),
            "cpp": (
                "#include <vector>\n\n"
                "int weightedChecksum(const std::vector<int>& nums) {\n"
                "    int total;\n"
                "    for (size_t i = 0; i <= nums.size(); ++i) {\n"
                "        int val = nums[i];\n"
                "        if (val < 0) continue;\n"
                "        if (val % 2 = 0) total += val;\n"
                "        else total += val * 2\n"
                "    }\n"
                "    return total;\n"
                "}\n"
            ),
            "java": (
                "public class Solution {\n"
                "    public int weightedChecksum(int[] nums) {\n"
                "        int total;\n"
                "        for (int i = 0; i < nums.length(); i++) {\n"
                "            int val = nums[i];\n"
                "            if (val < 0) break;\n"
                "            if (val % 2 = 0) total += val;\n"
                "            else total += val * 2\n"
                "        }\n"
                "        return total;\n"
                "    }\n"
                "}\n"
            ),
        },
        entrypoints={
            "javascript": "weightedChecksum",
            "python": "weighted_checksum",
            "cpp": "weightedChecksum",
            "java": "weightedChecksum",
        },
        tests=(
            TestCase(args=[[1, 2, -3, 4, 5]], expected=18, is_sample=True),
            TestCase(args=[[-5, -1, 0]], expected=0, is_sample=True),
            TestCase(args=[[3, 7]], expected=20),
            TestCase(args=[[]], expected=0),
            TestCase(args=[[0]], expected=0),
            TestCase(args=[[-4, 2, 3]], expected=8),
            TestCase(args=[[2, 4, 6]], expected=12),
            TestCase(args=[[1, 3, 5]], expected=18),
            TestCase(args=[[-1, 1, 2, 3]], expected=10),
            TestCase(args=[[10, -2, 11]], expected=32),
        ),
        hints=(
            "Skip a value with continue when it is negative; keep zero.",
            "Use val % 2 == 0 for even values. Odd values count twice.",
            "Accumulate with += and return total after the loop finishes.",
        ),
        hints_by_language={
            "python": [
                "Keep the for-loop colon and use nums[i] for the current value.",
                "Skip negatives with continue; compare parity with val % 2 == 0.",
                "Use total += val * 2 for odds, and return after the loop.",
            ],
            "javascript": [
                "A running total changes, so declare it with let; stop at i < nums.length.",
                "Skip negatives with continue, and remove the semicolon after the if condition.",
                "Even values add once, odd values add twice; return after the loop.",
            ],
            "cpp": [
                "Initialize total to 0 and keep the index below nums.size().",
                "Use == to compare parity; skip negative values with continue.",
                "End each statement with a semicolon and return the accumulated total.",
            ],
            "java": [
                "Initialize total to 0 and use nums.size() for a List.",
                "Skip negatives with continue and compare parity using ==.",
                "End each statement with a semicolon; return after the loop.",
            ],
        },
        code_piece=_SETTINGS.final_code[0],
    ),
    Room(
        id="stack",
        number=2,
        title="Signal Vault",
        topic="First Unique Signal",
        prompt=(
            "Complete firstUnique(s). Return the index of the first character "
            "that appears exactly once, or -1 when every character repeats."
        ),
        starter_code=(
            "function firstUnique(s) {\n"
            "  // your code here\n"
            "  return -1;\n"
            "}"
        ),
        entrypoint="firstUnique",
        starter_codes={
            "javascript": "function firstUnique(s) {\n  // your code here\n  return -1;\n}",
            "python": "def first_unique(s: str) -> int:\n    # your code here\n    return -1\n",
            "cpp": "#include <string>\n#include <unordered_map>\n\nint firstUnique(const std::string& s) {\n    // your code here\n    return -1;\n}\n",
            "java": "public class Solution {\n    public int firstUnique(String s) {\n        // your code here\n        return -1;\n    }\n}\n",
        },
        entrypoints={"javascript": "firstUnique", "python": "first_unique", "cpp": "firstUnique", "java": "firstUnique"},
        tests=(
            TestCase(args=["leetcode"], expected=0, is_sample=True),
            TestCase(args=["loveleetcode"], expected=2, is_sample=True),
            TestCase(args=["aabb"], expected=-1, is_sample=True),
            TestCase(args=["z"], expected=0),
            TestCase(args=["aabbc"], expected=4),
            TestCase(args=["abcabcde"], expected=6),
            TestCase(args=[""], expected=-1),
            TestCase(args=["aadadaad"], expected=-1),
            TestCase(args=["swiss"], expected=1),
        ),
        hints=(
            "Count how often each character appears.",
            "Scan the string from left to right after counting.",
            "Return the first index whose character count is one, or -1.",
        ),
        code_piece=_SETTINGS.final_code[1],
    ),
    Room(
        id="array",
        number=3,
        title="Greedy Vault",
        topic="Peak Margin",
        prompt=(
            "Given daily prices, choose one day to buy and a later day to sell. "
            "Return the maximum profit, or 0 when no positive profit is possible."
        ),
        starter_code="function maxProfit(prices) {\n  // your code here\n  return 0;\n}",
        entrypoint="maxProfit",
        starter_codes={
            "javascript": "function maxProfit(prices) {\n  // your code here\n  return 0;\n}",
            "python": "def max_profit(prices: list[int]) -> int:\n    # your code here\n    return 0\n",
            "cpp": "#include <vector>\n\nint maxProfit(const std::vector<int>& prices) {\n    // your code here\n    return 0;\n}\n",
            "java": "import java.util.*;\n\npublic class Solution {\n    public int maxProfit(List<Integer> prices) {\n        // your code here\n        return 0;\n    }\n}\n",
        },
        entrypoints={"javascript": "maxProfit", "python": "max_profit", "cpp": "maxProfit", "java": "maxProfit"},
        tests=(
            TestCase(args=[[7, 1, 5, 3, 6, 4]], expected=5, is_sample=True),
            TestCase(args=[[7, 6, 4, 3, 1]], expected=0, is_sample=True),
            TestCase(args=[[1, 2]], expected=1, is_sample=True),
            TestCase(args=[[]], expected=0),
            TestCase(args=[[5]], expected=0),
            TestCase(args=[[2, 4, 1]], expected=2),
            TestCase(args=[[3, 3, 3]], expected=0),
            TestCase(args=[[2, 1, 2, 0, 1]], expected=1),
            TestCase(args=[[1, 5, 3, 8]], expected=7),
        ),
        hints=(
            "Track the lowest price seen so far.",
            "At each day, compare selling today with the best profit so far.",
            "Never sell before the buy day; keep the answer at least zero.",
        ),
        code_piece=_SETTINGS.final_code[2],
    ),
    Room(
        id="graph",
        number=4,
        title="Stack Vault",
        topic="Valid Brackets",
        prompt=(
            "Given a string s containing only (), [], and {}, return true when "
            "every opening bracket is closed by the matching type in the correct "
            "order; otherwise return false."
        ),
        starter_code="function isValid(s) {\n  // your code here\n  return false;\n}",
        entrypoint="isValid",
        starter_codes={
            "javascript": "function isValid(s) {\n  // your code here\n  return false;\n}",
            "python": "def is_valid(s: str) -> bool:\n    # your code here\n    return False\n",
            "cpp": "#include <string>\n#include <vector>\n\nbool isValid(const std::string& s) {\n    // your code here\n    return false;\n}\n",
            "java": "public class Solution {\n    public boolean isValid(String s) {\n        // your code here\n        return false;\n    }\n}\n",
        },
        entrypoints={"javascript": "isValid", "python": "is_valid", "cpp": "isValid", "java": "isValid"},
        tests=(
            TestCase(args=["()"], expected=True, is_sample=True),
            TestCase(args=["()[]{}"], expected=True, is_sample=True),
            TestCase(args=["(]"], expected=False, is_sample=True),
            TestCase(args=["([{}])"], expected=True),
            TestCase(args=["([)]"], expected=False),
            TestCase(args=[""], expected=True),
            TestCase(args=["("], expected=False),
            TestCase(args=["{[]}"], expected=True),
            TestCase(args=["((()))"], expected=True),
        ),
        hints=(
            "Keep a stack of opening brackets.",
            "For a closing bracket, the stack top must be its matching opener.",
            "The string is valid only if no mismatch occurs and the stack ends empty.",
        ),
        code_piece=_SETTINGS.final_code[3],
    ),
    Room(
        id="cipher",
        number=5,
        title="Cipher Vault",
        topic="Cipher Core",
        prompt=(
            "Decode lowercase cipher text using a lowercase key. Shift each letter "
            "back by its key letter (a=0 through z=25), repeating the key. Spaces "
            "stay unchanged and do not advance the key position. For example, "
            'cipher="rijvs uyvjn", key="key" decodes to "hello world".'
        ),
        starter_code="function decodeCipher(cipher, key) {\n  // your code here\n  return \"\";\n}",
        entrypoint="decodeCipher",
        starter_codes={
            "javascript": "function decodeCipher(cipher, key) {\n  // your code here\n  return \"\";\n}",
            "python": "def decode_cipher(cipher: str, key: str) -> str:\n    # your code here\n    return \"\"\n",
            "cpp": "#include <string>\n\nstd::string decodeCipher(const std::string& cipher, const std::string& key) {\n    // your code here\n    return \"\";\n}\n",
            "java": "public class Solution {\n    public String decodeCipher(String cipher, String key) {\n        // your code here\n        return \"\";\n    }\n}\n",
        },
        entrypoints={"javascript": "decodeCipher", "python": "decode_cipher", "cpp": "decodeCipher", "java": "decodeCipher"},
        tests=(
            TestCase(args=["rijvs uyvjn", "key"], expected="hello world", is_sample=True),
            TestCase(args=["b", "b"], expected="a", is_sample=True),
            TestCase(args=["abc", "a"], expected="abc", is_sample=True),
            TestCase(args=["z", "b"], expected="y"),
            TestCase(args=["khoor", "d"], expected="hello"),
            TestCase(args=["ifmmp xpsme", "b"], expected="hello world"),
            TestCase(args=["abc xyz", "bc"], expected="zzb vxx"),
            TestCase(args=["a b c", "z"], expected="b c d"),
            TestCase(args=["", "key"], expected=""),
        ),
        hints=(
            "For each letter, subtract the key letter's offset from its offset from a.",
            "Use modulo 26 so shifts wrap around the alphabet.",
            "Advance the key index only for letters; copy spaces without advancing it.",
        ),
        code_piece=_SETTINGS.final_word,
    ),
)

ROOMS_BY_ID: dict[str, Room] = {room.id: room for room in ROOMS}


def get_room(room_id: str) -> Room:
    room = ROOMS_BY_ID.get(room_id)
    if room is None:
        from app.errors import ApiError

        raise ApiError("unknown_room", f"There is no room called '{room_id}'.", status=404)
    return room
