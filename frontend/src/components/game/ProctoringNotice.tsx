import { AlertTriangle, Maximize } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ProctoringNoticeProps {
  blocked: boolean;
  violations: number;
  warningVisible: boolean;
  fullscreenError: string | null;
  isRequesting: boolean;
  onEnterFullscreen: () => void;
  onDismissWarning: () => void;
}

export function ProctoringNotice({
  blocked,
  violations,
  warningVisible,
  fullscreenError,
  isRequesting,
  onEnterFullscreen,
  onDismissWarning,
}: ProctoringNoticeProps) {
  return (
    <>
      {warningVisible && !blocked && (
        <div role="alert" className="fixed inset-x-4 top-4 z-[90] mx-auto flex max-w-3xl items-center gap-3 rounded-xl border border-warn/40 bg-surface p-4 text-sm text-ink shadow-xl">
          <AlertTriangle size={18} className="shrink-0 text-warn" aria-hidden="true" />
          <p className="flex-1">Proctoring warning: {violations} tab switch or fullscreen exit{violations === 1 ? "" : "s"} recorded.</p>
          <button type="button" onClick={onDismissWarning} className="font-mono text-xs text-lavender underline">Dismiss</button>
        </div>
      )}
      {blocked && (
        <div role="dialog" aria-modal="true" aria-labelledby="proctoring-title" className="fixed inset-0 z-[100] grid place-items-center bg-bg/95 p-5 backdrop-blur-md">
          <section className="w-full max-w-lg rounded-2xl border border-accent/40 bg-surface p-7 text-center shadow-2xl sm:p-10">
            <Maximize size={32} className="mx-auto text-lavender" aria-hidden="true" />
            <h1 id="proctoring-title" className="mt-4 font-display text-2xl font-bold text-ink">Enter Fullscreen to Continue</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Keep the game in fullscreen while playing. The editor stays locked until fullscreen is active again.
              {violations > 0 && ` ${violations} proctoring violation${violations === 1 ? "" : "s"} recorded.`}
            </p>
            {fullscreenError && <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{fullscreenError}</p>}
            <Button type="button" variant="primary" size="lg" onClick={onEnterFullscreen} disabled={isRequesting} className="mt-6 w-full">
              <Maximize size={16} /> {isRequesting ? "Entering fullscreen…" : "Enter Fullscreen to Continue"}
            </Button>
          </section>
        </div>
      )}
    </>
  );
}
