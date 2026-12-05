import { KeyRound, Lock, Sparkles, Unlock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { RoomState } from "@/types/api";

export interface CodePiecesProps {
  rooms: RoomState[];
  canEscape: boolean;
  escaped: boolean;
  onOpenFinalLock: () => void;
  className?: string;
}

export function CodePieces({ rooms, canEscape, escaped, onOpenFinalLock, className }: CodePiecesProps) {
  const shards = rooms.filter((room) => Boolean(room.code_piece)).length;

  return (
    <section
      aria-label="Vault shards"
      className={cn(
        "panel flex flex-col gap-3 rounded-xl border border-line bg-surface/90 p-3 sm:p-4",
        canEscape && !escaped && "border-accent/40 glow-violet",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound size={15} className="text-accent" aria-hidden="true" />
          <div>
            <span className="mono-label text-[9px] text-accent">SYSTEM VAULT</span>
            <h3 className="font-display text-sm font-semibold leading-tight text-ink">Vault Shards</h3>
          </div>
        </div>
        <span className="rounded-full border border-line bg-inset px-2.5 py-1 font-mono text-[10px] text-lavender">Shards: {shards}/5</span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {rooms.map((room) => {
          const revealed = Boolean(room.code_piece);
          return (
            <div
              key={room.id}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center",
                revealed ? "border-accent/40 bg-accent/10" : "border-line bg-inset/70",
              )}
              title={`Room ${room.number}: ${room.title}`}
            >
              <span className="font-mono text-[9px] text-muted">0{room.number}</span>
              {revealed ? <Unlock size={12} className="text-accent" aria-label="Shard revealed" /> : room.locked ? <Lock size={12} className="text-faint" aria-label="Chamber locked" /> : <span className="h-3 font-mono text-[10px] text-faint" aria-label="Shard not yet revealed">?</span>}
              <span className={cn("max-w-full break-all font-mono text-[9px] font-bold leading-tight", revealed ? "text-lavender" : "text-faint")}>
                {room.code_piece ?? "?"}
              </span>
            </div>
          );
        })}
      </div>

      {escaped ? (
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-success">
          <Sparkles size={13} aria-hidden="true" /> SYSTEM RESTORED
        </div>
      ) : canEscape ? (
        <Button variant="primary" size="sm" onClick={onOpenFinalLock} className="w-full">
          <Unlock size={14} aria-hidden="true" /> Open Final Vault
        </Button>
      ) : (
        <p className="text-center font-mono text-[10px] text-faint">Collect all five shards to open the final vault.</p>
      )}
    </section>
  );
}
