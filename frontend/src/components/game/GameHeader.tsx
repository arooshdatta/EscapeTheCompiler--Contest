import { ChevronDown, LogOut, Trophy, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { TimerPill } from "@/components/game/TimerPill";
import { useAuth } from "@/lib/auth";
import type { GameState } from "@/types/api";

export interface GameHeaderProps {
  gameState: GameState;
}

export function GameHeader({ gameState }: GameHeaderProps) {
  const { team, score, event, server_time, rooms } = gameState;
  const { signOutTeam } = useAuth();
  const navigate = useNavigate();
  const [showScore, setShowScore] = useState(false);
  const solved = rooms.filter((room) => room.status === "solved").length;
  const initials = team.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "T";

  function handleLogout() {
    signOutTeam();
    navigate("/", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-accent bg-accent-dim font-display text-sm font-bold text-accent-ink">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold leading-tight text-ink sm:text-base">{team.name}</p>
            <p className="font-mono text-[10px] leading-tight text-lavender">ETC // {team.code}</p>
          </div>
        </div>

        <div className="order-3 flex min-w-[180px] flex-1 items-center gap-2 sm:order-none sm:max-w-[250px]">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-wider text-muted">
              <span>Vault Progress</span>
              <span className="tabular-nums text-success">{solved} / 5 Solved</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full border border-line bg-surface"
              role="progressbar"
              aria-valuenow={solved}
              aria-valuemin={0}
              aria-valuemax={5}
              aria-label={`${solved} of 5 rooms solved`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-success transition-[width] duration-500 ease-out"
                style={{ width: `${(solved / 5) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <TimerPill label="EVENT" deadline={event.deadline} serverTime={server_time} size="sm" />

          <div className="relative">
            <button
              type="button"
              aria-expanded={showScore}
              aria-controls="game-score-breakdown"
              onClick={() => setShowScore((open) => !open)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/45 bg-surface px-2.5 font-mono text-xs text-ink transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender"
            >
              <Trophy size={14} className="text-warn" aria-hidden="true" />
              <span className="tabular-nums">{score.total} pts</span>
              <ChevronDown size={13} className="text-muted" aria-hidden="true" />
            </button>
            {showScore && (
              <div id="game-score-breakdown" className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-line bg-elevated p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-line pb-2">
                  <span className="font-display text-sm font-semibold text-ink">Score Breakdown</span>
                  <span className="font-mono text-[10px] text-success">LIVE</span>
                </div>
                <div className="space-y-1.5 font-mono text-xs">
                  <div className="flex justify-between text-muted"><span>Solved ({score.solved_points / 100})</span><span className="text-ink">+{score.solved_points}</span></div>
                  {score.speed_bonus > 0 && <div className="flex justify-between text-muted"><span className="inline-flex items-center gap-1"><Zap size={11} className="text-warn" /> Speed</span><span className="text-warn">+{score.speed_bonus}</span></div>}
                  {score.hint_penalty > 0 && <div className="flex justify-between text-muted"><span>Hints used</span><span className="text-danger">−{score.hint_penalty}</span></div>}
                  {score.escape_bonus > 0 && <div className="flex justify-between text-muted"><span>Escape bonus</span><span className="text-success">+{score.escape_bonus}</span></div>}
                  <div className="flex justify-between border-t border-line pt-1 font-bold text-lavender"><span>Total</span><span>{score.total}</span></div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 font-mono text-[11px] text-muted transition-colors hover:border-lavender/50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender"
          >
            <LogOut size={13} aria-hidden="true" /><span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
