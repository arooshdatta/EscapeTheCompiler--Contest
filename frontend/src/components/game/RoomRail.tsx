import { CheckCircle2, Clock, Lock, XCircle } from "lucide-react";

import { cn } from "@/lib/cn";
import { TimerPill } from "@/components/game/TimerPill";
import type { RoomState } from "@/types/api";

export interface RoomRailProps {
  rooms: RoomState[];
  activeRoomId: string;
  serverTime?: string;
  onSelectRoom: (roomId: string) => void;
  className?: string;
}

export function RoomRail({
  rooms,
  activeRoomId,
  serverTime,
  onSelectRoom,
  className,
}: RoomRailProps) {
  return (
    <nav className={cn("flex flex-col gap-2", className)} aria-label="Room selection">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="mono-label text-[10px] text-faint">ROOM RAIL (5)</span>
        <span className="font-mono text-[10px] tabular-nums text-lavender">
          {rooms.filter((r) => r.status === "solved").length} / 5 SOLVED
        </span>
      </div>

      {rooms.map((room) => {
        const isSelected = room.id === activeRoomId;
        const isSolved = room.status === "solved";
        const isOpen = room.status === "open";
        const isClosed = room.status === "closed" || room.status === "expired";

        let statusText = room.locked ? "LOCKED" : "UNOPENED";
        let statusColor = "text-faint";
        let statusBadge = "border-line bg-inset";
        let Icon = Lock;

        if (room.locked) {
          statusText = "LOCKED";
          statusColor = "text-faint";
          statusBadge = "border-line bg-inset";
          Icon = Lock;
        } else if (isSolved) {
          statusText = "SOLVED";
          statusColor = "text-success";
          statusBadge = "border-success/30 bg-success/10";
          Icon = CheckCircle2;
        } else if (isOpen) {
          statusText = "OPEN";
          statusColor = "text-warn";
          statusBadge = "border-warn/30 bg-warn/10";
          Icon = Clock;
        } else if (isClosed) {
          statusText = "EXPIRED";
          statusColor = "text-danger";
          statusBadge = "border-danger/30 bg-danger/10";
          Icon = XCircle;
        }

        return (
          <button
            key={room.id}
            type="button"
            onClick={() => onSelectRoom(room.id)}
            disabled={room.locked}
            className={cn(
              "group relative flex w-full items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender",
              isSelected
                ? "border-accent bg-elevated shadow-[0_0_18px_-5px_rgba(139,92,246,0.35)]"
                : isSolved
                  ? "border-success/30 bg-surface hover:border-success/60"
                  : "border-line bg-surface hover:border-lavender/40 hover:bg-elevated",
            )}
          >
            {/* Left Accent indicator when selected */}
            {isSelected && (
              <div className="absolute -left-[1px] top-2 bottom-2 w-1 rounded-r-md bg-accent" />
            )}

            <div className="flex items-center gap-3">
              <span
                className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold tabular-nums", isSelected ? "border-accent bg-accent-dim text-accent-ink" : isSolved ? "border-success/30 bg-success/10 text-success" : "border-line bg-inset text-muted")}
              >
                0{room.number}
              </span>
              <div>
                <p className="truncate font-display text-sm font-semibold text-ink transition-colors group-hover:text-lavender">
                  {room.title}
                </p>
                <p className="truncate text-[10px] text-muted">{room.topic}</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1">
              <div className={cn("flex items-center gap-1 rounded border px-1.5 py-1 font-mono text-[9px]", statusBadge, statusColor)}>
                <Icon size={12} aria-hidden="true" />
                <span>{statusText}</span>
              </div>
              {isSelected && isOpen && room.room_deadline && (
                <TimerPill
                  label=""
                  deadline={room.room_deadline}
                  serverTime={serverTime}
                  size="sm"
                  className="h-6 gap-1 rounded-md px-1.5 text-[10px]"
                />
              )}
            </div>
          </button>
        );
      })}
    </nav>
  );
}
