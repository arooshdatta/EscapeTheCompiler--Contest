import { describe, expect, it } from "vitest";

import { resolveEditorCode } from "@/lib/editorCode";
import type { RoomState } from "@/types/api";

const room = {
  id: "debug",
  starter_codes: {
    python: "def solve():\n    return 1\n",
    javascript: "function solve() { return 1; }",
    cpp: "int solve() { return 1; }",
    java: "class Solution { int solve() { return 1; } }",
  },
} as RoomState;

describe("editor code hydration", () => {
  it("loads the selected room and language starter when entering a room", () => {
    expect(resolveEditorCode(room, "python", undefined)).toBe(room.starter_codes?.python);
  });

  it("loads the newly selected language starter when switching languages", () => {
    expect(resolveEditorCode(room, "cpp", "")).toBe(room.starter_codes?.cpp);
  });

  it("replaces empty saved drafts with starter code and preserves non-empty drafts", () => {
    expect(resolveEditorCode(room, "java", "  ")).toBe(room.starter_codes?.java);
    expect(resolveEditorCode(room, "java", "my draft")).toBe("my draft");
  });
});
