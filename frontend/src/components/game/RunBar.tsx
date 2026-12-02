import { useState } from "react";
import { HelpCircle, Play, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface RunBarProps {
  onRun: () => void;
  isRunning: boolean;
  isRateLimited: boolean;
  cooldownMs: number;
  onHint: () => void;
  hintsAvailable: number;
  hintsUsed: number;
  isTakingHint: boolean;
  onResetStarter: () => void;
  disabled?: boolean;
  error?: string | null;
}

export function RunBar({
  onRun,
  isRunning,
  isRateLimited,
  cooldownMs,
  onHint,
  hintsAvailable,
  hintsUsed,
  isTakingHint,
  onResetStarter,
  disabled = false,
  error,
}: RunBarProps) {
  const cooldownSec = (cooldownMs / 1000).toFixed(1);
  const [confirmHint, setConfirmHint] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-2">
      {error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-line bg-surface/90 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Run Tests Button */}
        <Button
          variant="primary"
          onClick={onRun}
          disabled={disabled || isRunning || isRateLimited}
          className="min-w-[130px]"
        >
          <Play size={15} />
          {isRunning
            ? "Evaluating…"
            : isRateLimited
              ? `Wait (${cooldownSec}s)`
              : "Run tests"}
        </Button>

        {/* Hint Button */}
        <Button
          variant="secondary"
          onClick={() => setConfirmHint(true)}
          disabled={disabled || hintsAvailable <= 0 || isTakingHint}
          className="text-xs"
        >
          <HelpCircle size={14} className="text-warn" />
          <span>Hint (-20 pts)</span>
          <span className="font-mono text-[11px] text-faint">
            ({hintsAvailable} left)
          </span>
        </Button>
      </div>

      {/* Reset Code */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setConfirmReset(true)}
        disabled={disabled || isRunning}
        className="text-muted hover:text-ink text-xs"
      >
        <RotateCcw size={13} />
        <span>Reset starter</span>
      </Button>
      </div>

      <Dialog open={confirmHint} onClose={() => setConfirmHint(false)}>
        <DialogContent onClose={() => setConfirmHint(false)}>
          <DialogHeader><DialogTitle>Use a hint?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted">Using a hint costs 20 points. You have used {hintsUsed} of 3 hints.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmHint(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => { setConfirmHint(false); onHint(); }}>Use hint</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)}>
        <DialogContent onClose={() => setConfirmReset(false)}>
          <DialogHeader><DialogTitle>Reset starter code?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted">Your current editor draft for this room and language will be replaced by the starter code.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button variant="secondary" onClick={() => { setConfirmReset(false); onResetStarter(); }}>Reset code</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
