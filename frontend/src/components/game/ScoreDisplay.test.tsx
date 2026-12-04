import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { GameHeader } from "./GameHeader";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import type { GameState, LeaderboardRow } from "@/types/api";

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ signOutTeam: vi.fn() }),
}));

const negativeScoreState: GameState = {
  server_time: "2026-12-04T10:00:00.000Z",
  team: {
    id: "team-1",
    code: "ABCD",
    name: "Test Team",
    members: [],
    status: "racing",
    score: -50,
    started_at: "2026-12-04T10:00:00.000Z",
    finished_at: null,
    escaped: false,
  },
  event: {
    name: "Test Event",
    slug: "test",
    total_seconds: 5400,
    room_seconds: 900,
    starts_at: "2026-12-04T10:00:00.000Z",
    paused_at: null,
    deadline: "2026-12-04T11:30:00.000Z",
  },
  rooms: [],
  score: { solved_points: 0, speed_bonus: 0, hint_penalty: 0, escape_bonus: 0, total: -50 },
  can_escape: false,
};

const negativeScoreRow: LeaderboardRow = {
  rank: 1,
  team_id: "team-1",
  code: "ABCD",
  name: "Test Team",
  members: [],
  solved: 0,
  hints_used: 0,
  escaped: false,
  status: "racing",
  score: -50,
  elapsed_seconds: 30,
  finished_at: null,
};

describe("negative score display", () => {
  it("renders negative scores in the game header and leaderboard", () => {
    const header = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(GameHeader, { gameState: negativeScoreState })),
    );
    const leaderboard = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(LeaderboardTable, { rows: [negativeScoreRow] })),
    );

    expect(header).toContain("-50 pts");
    expect(leaderboard).toContain("-50");
  });
});
