import { AlertTriangle, Clock3, Lock, Play, RotateCcw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TimerPill } from "@/components/game/TimerPill";
import { cn } from "@/lib/cn";
import type { RoomState } from "@/types/api";

export interface RoomCardProps {
  room: RoomState;
  serverTime: string;
  onOpenRoom: () => void;
  onReattemptRoom: () => void;
  isOpening?: boolean;
  isReattempting?: boolean;
  className?: string;
}

export function RoomCard({
  room,
  serverTime,
  onOpenRoom,
  onReattemptRoom,
  isOpening = false,
  isReattempting = false,
  className,
}: RoomCardProps) {
  const isUnopened = room.status === "unopened";
  const isLocked = room.locked;
  const isSolved = room.status === "solved";
  const isExpired = room.status === "closed" || room.status === "expired";

  return (
    <Card className={cn("relative overflow-hidden rounded-xl border-line bg-surface p-4 sm:p-5", className)}>
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-lavender">ROOM 0{room.number} // {room.topic}</span>
            <Badge
              variant={
                isSolved
                  ? "success"
                  : isExpired
                    ? "danger"
                    : isUnopened
                      ? "muted"
                      : "warn"
              }
            >
              {isExpired ? "EXPIRED" : room.status.toUpperCase()}
            </Badge>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
            {room.title}
          </h2>
        </div>

        {/* Room Timer if open */}
        {room.status === "open" && (
          <TimerPill
            label="ROOM TIME"
            deadline={room.room_deadline}
            serverTime={serverTime}
          />
        )}
      </div>

      {/* Content */}
      <div className="mt-4">
        {isUnopened && isLocked ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-elevated/40 p-6 text-center">
            <div className="mb-2 grid h-12 w-12 place-items-center rounded-full border border-line bg-inset text-muted">
              <Lock size={22} aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-ink">Room locked</h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted">
              Solve the previous room first to unlock this room.
            </p>
          </div>
        ) : isUnopened ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-elevated/40 p-6 text-center">
            <div className="mb-1 grid h-12 w-12 place-items-center rounded-full border border-warn/30 bg-warn/10 text-warn">
              <Clock3 size={23} aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-ink">
              Ready to enter {room.title}?
            </h3>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted">
              Opening this room starts a strict 15-minute timer. Solved within 10 minutes awards a +30 speed bonus!
            </p>
            <Button
              className="mt-4 shadow-[0_0_22px_-5px_rgba(139,92,246,0.6)]"
              variant="primary"
              onClick={onOpenRoom}
              disabled={isOpening}
            >
              <Play size={15} />
              {isOpening ? "Opening room…" : "Open Room · Start 15m Timer"}
            </Button>
          </div>
        ) : (
          <div>
            <p className="mono-label mb-1.5 text-muted">MISSION PROMPT</p>
            <div className="rounded-xl border border-line bg-inset p-4 font-sans text-base leading-7 [word-spacing:0.06em] text-ink/90">
              {room.prompt}
            </div>

            {/* Solved or Closed alert */}
            {isSolved && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-success/30 bg-success/10 px-4 py-2.5 text-xs text-success">
                <span className="flex items-center gap-2 font-medium">
                  <Sparkles size={15} /> Room Solved! (+100 pts)
                </span>
                <span className="font-mono font-bold tracking-wider">
                  PIECE: {room.code_piece}
                </span>
              </div>
            )}

            {isExpired && (
              <div className="mt-4 rounded-xl border border-danger/40 bg-gradient-to-br from-danger/10 via-surface to-violet/10 p-4 shadow-[0_0_24px_-12px_rgba(255,84,73,0.6)] sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger">
                      <AlertTriangle size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-semibold text-ink">15-minute timer expired</h3>
                      <p className="mt-1 max-w-lg text-sm leading-6 text-muted">
                        Reattempt this room with a fresh timer. Your team score will decrease by 50 points.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    onClick={onReattemptRoom}
                    disabled={isReattempting}
                    className="shrink-0"
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    {isReattempting ? "Restarting timer…" : "Reattempt Room (-50 pts)"}
                  </Button>
                </div>
                {room.code_piece && (
                  <p className="mt-4 border-t border-danger/20 pt-3 font-mono text-xs font-bold tracking-wider text-danger">
                    ROOM FRAGMENT REVEALED: {room.code_piece}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
