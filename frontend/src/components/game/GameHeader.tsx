import { Check, ChevronDown, LogOut, LockKeyhole, Trophy, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { TimerPill } from "@/components/game/TimerPill";
import { useAuth } from "@/lib/auth";
import type { GameState } from "@/types/api";

export interface GameHeaderProps {
  gameState: GameState;
  activeRoomId?: string;
  onSelectRoom?: (roomId: string) => void;
}

function isCleared(status: string) {
  return status === "solved" || status === "closed" || status === "expired";
}

export function GameHeader({ gameState, activeRoomId, onSelectRoom }: GameHeaderProps) {
  const { team, score, event, server_time, rooms } = gameState;
  const { signOutTeam } = useAuth();
  const navigate = useNavigate();
  const [showScore, setShowScore] = useState(false);
  const initials = team.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "T";

  const currentUnlocked = useMemo(() =>
    rooms.find((room) => !room.locked && !isCleared(room.status)) ??
    (rooms.every((room) => isCleared(room.status)) ? rooms[rooms.length - 1] : undefined),
  [rooms]);
  const visibleRooms = rooms.filter((room) => isCleared(room.status) || room.id === currentUnlocked?.id);
  const roomTimer = rooms.find((room) => room.status === "open" && room.active_since) ??
    rooms.find((room) => room.status === "open");
  const eventRunning = Boolean(
    event.starts_at && !event.paused_at && team.status === "racing" && !team.escaped &&
    event.deadline && Date.parse(server_time) < Date.parse(event.deadline),
  );
  const shardCount = rooms.filter((room) => Boolean(room.code_piece)).length;

  function handleLogout() {
    signOutTeam();
    navigate("/", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-[1560px] flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-accent bg-accent-dim font-display text-sm font-bold text-accent-ink">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="max-w-40 truncate font-display text-sm font-semibold leading-tight text-ink">{team.name}</p>
            <p className="font-mono text-[10px] leading-tight text-lavender">ETC // {team.code}</p>
          </div>
        </div>

        <nav aria-label="Unlocked chambers" className="order-3 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto border-t border-line/70 pt-2 sm:order-none sm:border-0 sm:pt-0">
          {visibleRooms.map((room) => {
            const cleared = isCleared(room.status);
            const selected = activeRoomId === room.id;
            const isCurrent = room.id === currentUnlocked?.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom?.(room.id)}
                disabled={!onSelectRoom}
                aria-current={selected ? "page" : undefined}
                aria-label={`Room ${room.number}, ${room.title}${cleared ? ", cleared" : ", current room"}`}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender disabled:cursor-default ${
                  selected || isCurrent
                    ? "border-accent/60 bg-accent/10 text-lavender"
                    : cleared
                      ? "border-success/25 bg-success/5 text-success hover:bg-success/10"
                      : "border-line bg-surface text-muted"
                }`}
              >
                <span>0{room.number}</span>
                {cleared ? <Check size={12} aria-hidden="true" /> : isCurrent ? <span aria-hidden="true">●</span> : <LockKeyhole size={11} aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:ml-0">
          {roomTimer && eventRunning && (
            <TimerPill label="ROOM" deadline={roomTimer.room_deadline} serverTime={server_time} size="sm" />
          )}
          <TimerPill label="EVENT" deadline={event.deadline} serverTime={server_time} size="sm" />
          <span className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2 font-mono text-[10px] text-lavender sm:text-[11px]">
            Shards: {shardCount}/5
          </span>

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
