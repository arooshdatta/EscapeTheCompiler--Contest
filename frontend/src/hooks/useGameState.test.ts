import { describe, expect, it, vi } from "vitest";

import { focusRoomOnce, type FocusedRoomRef } from "./useGameState";
import type { GameState, RoomState } from "@/types/api";

const room = (overrides: Partial<RoomState> = {}): RoomState => ({
  id: "debug",
  number: 1,
  title: "Debug Vault",
  topic: "Debugging",
  prompt: "Find the bugs",
  starter_code: "",
  starter_codes: {},
  status: "open",
  locked: false,
  elapsed_seconds: 0,
  active_since: null,
  opened_at: "2026-12-04T10:00:00.000Z",
  solved_at: null,
  room_deadline: null,
  hints_used: 0,
  hints_available: 2,
  hints: [],
  code_piece: null,
  ...overrides,
});

const state = (overrides: Partial<GameState> = {}): GameState => ({
  server_time: "2026-12-04T10:01:00.000Z",
  team: {
    id: "team-1",
    code: "ABCD",
    name: "Test Team",
    members: [],
    status: "racing",
    score: 0,
    started_at: "2026-12-04T10:00:00.000Z",
    finished_at: null,
    escaped: false,
  },
  event: {
    name: "Test event",
    slug: "test",
    total_seconds: 5400,
    room_seconds: 900,
    starts_at: "2026-12-04T10:00:00.000Z",
    paused_at: null,
    deadline: "2026-12-04T11:30:00.000Z",
  },
  rooms: [room()],
  score: { solved_points: 0, speed_bonus: 0, hint_penalty: 0, escape_bonus: 0, total: 0 },
  can_escape: false,
  ...overrides,
});

describe("room focus guards", () => {
  it("does not request focus for unopened, solved, locked, paused, hidden, or escaped states", async () => {
    const focus = vi.fn(async () => state());
    const blocked = [
      { current: state({ rooms: [room({ status: "unopened" })] }), hidden: false },
      { current: state({ rooms: [room({ status: "solved" })] }), hidden: false },
      { current: state({ rooms: [room({ locked: true })] }), hidden: false },
      { current: state({ event: { ...state().event, paused_at: "2026-12-04T10:00:30.000Z" } }), hidden: false },
      { current: state({ team: { ...state().team, escaped: true, status: "escaped" } }), hidden: false },
      { current: state(), hidden: true },
    ];

    for (const item of blocked) {
      const focusedRoomRef: FocusedRoomRef = { current: null };
      await focusRoomOnce(item.current, "debug", focusedRoomRef, focus, item.hidden);
    }

    expect(focus).not.toHaveBeenCalled();
  });

  it("requests focus once for an eligible open room across repeated state refreshes", async () => {
    const focus = vi.fn(async () => state());
    const focusedRoomRef: FocusedRoomRef = { current: null };
    const current = state();

    await focusRoomOnce(current, "debug", focusedRoomRef, focus, false);
    await focusRoomOnce(current, "debug", focusedRoomRef, focus, false);

    expect(focus).toHaveBeenCalledTimes(1);
    expect(focusedRoomRef.current).toBe("debug");
  });
});
