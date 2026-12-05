import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { RoomCard } from "./RoomCard";
import type { RoomState } from "@/types/api";

const room = (overrides: Partial<RoomState> = {}): RoomState => ({
  id: "debug",
  number: 1,
  title: "Debug Vault",
  topic: "Debugging",
  prompt: "Trace the program",
  starter_code: null,
  starter_codes: null,
  status: "closed",
  locked: false,
  elapsed_seconds: 900,
  active_since: null,
  opened_at: "2026-12-04T10:00:00.000Z",
  solved_at: null,
  room_deadline: null,
  hints_used: 0,
  hints_available: 3,
  hints: [],
  code_piece: "7",
  ...overrides,
});

describe("RoomCard", () => {
  it("shows the expired room reattempt and its 50 point cost", () => {
    const markup = renderToStaticMarkup(createElement(RoomCard, {
      room: room(),
      serverTime: "2026-12-04T10:15:00.000Z",
      onOpenRoom: vi.fn(),
      onReattemptRoom: vi.fn(),
    }));

    expect(markup).toContain("15-minute timer expired");
    expect(markup).toContain("Reattempt Room (-50 pts)");
    expect(markup).toContain("ROOM FRAGMENT REVEALED: 7");
  });

  it("shows the breach action for an unlocked unopened room", () => {
    const markup = renderToStaticMarkup(createElement(RoomCard, {
      room: room({ status: "unopened", elapsed_seconds: 0, code_piece: null }),
      serverTime: "2026-12-04T10:00:00.000Z",
      onOpenRoom: vi.fn(),
      onReattemptRoom: vi.fn(),
    }));

    expect(markup).toContain("SECTOR 01 // SEALED CHAMBER");
    expect(markup).toContain("Breach Room (Start 15m Timer)");
  });
});
