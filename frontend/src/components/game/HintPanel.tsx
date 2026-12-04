import { HelpCircle, Lightbulb } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { RoomState } from "@/types/api";
import { cn } from "@/lib/cn";

export interface HintPanelProps {
  room: RoomState;
  hints: string[];
  className?: string;
}

export function HintPanel({ room, hints, className }: HintPanelProps) {
  return (
    <Card className={cn("border-line bg-surface/90 p-4", className)}>
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <Lightbulb size={16} className="text-warn" />
          <h3 className="font-display text-sm font-semibold text-ink">
            Revealed Hints ({room.hints_used}/3)
          </h3>
        </div>
        <span className="mono-label text-faint">−20 PTS PER HINT</span>
      </div>

      <div className="space-y-2.5">
        {hints.length > 0 ? hints.map((hint, index) => (
            <div
              key={index}
              className="flex items-start gap-3 rounded-lg border border-warn/25 bg-warn/5 p-3 text-sm leading-7 [word-spacing:0.06em] text-ink/90"
            >
              <HelpCircle size={15} className="mt-1 shrink-0 text-warn" />
              <div>
                <span className="mr-1.5 font-mono font-bold text-warn">Hint #{index + 1}:</span>
                <span>{hint}</span>
              </div>
            </div>
          )) : (
            <p className="rounded-lg border border-line bg-inset/70 p-3 text-sm leading-7 text-muted">
              Hints unlocked by your team will appear here.
            </p>
          )}
      </div>
    </Card>
  );
}
