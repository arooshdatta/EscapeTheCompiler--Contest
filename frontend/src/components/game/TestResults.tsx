import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Terminal, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { RunResult } from "@/types/api";

export interface TestResultsProps {
  result: RunResult | null;
  roomId?: string;
  responseError?: string | null;
  className?: string;
}

function runFailed(result: RunResult | null, roomId?: string): boolean {
  if (!result) return false;
  if (roomId === "debug") return Boolean(result.fatal) || (result.remaining_errors ?? 0) > 0;
  return Boolean(result.fatal) || result.cases.some((testCase) => !testCase.passed) ||
    (result.total !== null && result.passed !== result.total);
}

export function TestResults({ result, roomId, responseError, className }: TestResultsProps) {
  const previousResult = useRef(result);
  const signalTimeout = useRef<number | null>(null);
  const [shakeId, setShakeId] = useState(0);
  const [redSignal, setRedSignal] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (result !== previousResult.current) {
      previousResult.current = result;
      if (runFailed(result, roomId)) {
        setShakeId((current) => current + 1);
        setRedSignal(true);
        if (signalTimeout.current !== null) window.clearTimeout(signalTimeout.current);
        signalTimeout.current = window.setTimeout(() => {
          setRedSignal(false);
          signalTimeout.current = null;
        }, 450);
      } else {
        setRedSignal(false);
        if (signalTimeout.current !== null) window.clearTimeout(signalTimeout.current);
        signalTimeout.current = null;
      }
    }
  }, [result, roomId]);

  useEffect(() => () => {
    if (signalTimeout.current !== null) window.clearTimeout(signalTimeout.current);
  }, []);

  return (
    <motion.div
      key={shakeId}
      initial={false}
      animate={shakeId > 0 && !reducedMotion ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
      className={cn("rounded-xl", redSignal && "ring-2 ring-danger/55 shadow-[0_0_24px_-8px_rgba(255,84,73,0.6)]")}
    >
      <TestResultsContent result={result} roomId={roomId} responseError={responseError} className={className} />
    </motion.div>
  );
}

function TestResultsContent({ result, roomId, responseError, className }: TestResultsProps) {
  if (result?.fatal && roomId !== "debug") {
    return (
      <section
        role="alert"
        className={cn("panel rounded-xl border border-danger/40 bg-danger/10 p-5 text-danger", className)}
      >
        <div className="flex items-center gap-2 font-display text-base font-semibold">
          <AlertTriangle size={18} /> Code evaluation failed
        </div>
        <p className="mt-2 whitespace-pre-wrap font-mono text-sm">{result.fatal}</p>
        {responseError && <p className="mt-3 border-t border-danger/20 pt-3 text-sm">{responseError}</p>}
      </section>
    );
  }

  if (roomId === "debug") {
    const remaining = result?.remaining_errors;
    return (
      <section
        aria-label="Diagnostic Status"
        className={cn(
          "panel flex min-h-36 flex-col items-center justify-center rounded-xl border border-accent/30 bg-surface p-6 text-center",
          className,
        )}
      >
        <p className="mono-label text-[10px] tracking-[0.2em] text-lavender">DIAGNOSTIC STATUS</p>
        <p className="mt-3 font-display text-4xl font-bold tabular-nums text-ink" aria-live="polite">
          {remaining ?? "—"}
        </p>
        <p className="mt-2 max-w-sm font-mono text-xs text-muted" aria-live="polite">
          {result?.summary_message ?? "Run the diagnostic to begin."}
        </p>
        {responseError && <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{responseError}</p>}
      </section>
    );
  }

  if (!result) {
    if (responseError) {
      return (
        <div role="alert" className={cn("panel rounded-xl border border-danger/40 bg-danger/10 p-4 font-mono text-sm text-danger", className)}>
          {responseError}
        </div>
      );
    }
    return (
      <div
        className={cn(
          "panel flex flex-col items-center justify-center p-6 text-center font-mono text-xs text-faint",
          className,
        )}
      >
        <Terminal size={18} className="mb-2 text-muted" />
        <p>Run tests to verify your implementation.</p>
      </div>
    );
  }

  const allPassed = result.total !== null && result.passed === result.total && !result.fatal;
  const passed = result.passed ?? 0;
  const total = result.total ?? result.cases.length;

  return (
    <div className={cn("panel overflow-hidden rounded-xl border-line bg-surface", className)}>
      {responseError && <p role="alert" className="border-b border-danger/30 bg-danger/10 px-4 py-3 font-mono text-xs text-danger">{responseError}</p>}
      <div
        className={cn(
          "flex items-center justify-between border-b px-4 py-2.5 font-mono text-xs",
          allPassed
            ? "border-success/30 bg-success/10 text-success"
            : result.fatal
              ? "border-danger/30 bg-danger/10 text-danger"
              : "border-warn/30 bg-warn/10 text-warn",
        )}
      >
        <div className="flex items-center gap-2 font-bold">
          {allPassed ? <CheckCircle2 size={16} /> : result.fatal ? <AlertTriangle size={16} /> : <XCircle size={16} />}
          <span>
            {allPassed
              ? `ALL TESTS PASSED (${passed}/${total})`
              : result.fatal
                ? "EVALUATION FAILED"
                : `FAILED (${passed}/${total} PASSED)`}
          </span>
        </div>
        <span className="text-[11px] opacity-80">
          {allPassed ? "Room solved!" : "Revise code & re-run"}
        </span>
      </div>

      <div className="divide-y divide-line/60 bg-surface">
        {result.cases.map((testCase) => {
          const isSample = testCase.index < 3;
          const failedHidden = !isSample && testCase.revealed_on_fail;
          const hasDetails = isSample || failedHidden;
          const actual = testCase.actual ?? testCase.got ?? testCase.error ?? "No output";

          if (!hasDetails && testCase.passed) {
            return (
              <div key={testCase.index} className="flex items-center gap-2 px-3.5 py-2">
                <Badge size="sm" variant="success">Hidden #{testCase.index + 1} · PASS</Badge>
              </div>
            );
          }

          return (
            <div
              key={testCase.index}
              className="flex flex-col gap-2.5 p-3.5 transition-colors hover:bg-elevated/40 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex items-center gap-2.5">
                {testCase.passed ? (
                  <CheckCircle2 size={16} className="shrink-0 text-success" />
                ) : (
                  <XCircle size={16} className="shrink-0 text-danger" />
                )}
                <span className="font-mono text-xs font-medium text-ink">
                  {failedHidden ? "Hidden Case" : `Sample Case #${testCase.index + 1}`}
                </span>
                {failedHidden ? (
                  <Badge size="sm" variant="danger">Hidden Case Failed — Revealed</Badge>
                ) : (
                  <Badge size="sm" variant={testCase.passed ? "success" : "danger"}>
                    {testCase.passed ? "PASS" : "FAIL"}
                  </Badge>
                )}
              </div>

              {hasDetails && (
                <div className="grid gap-1.5 font-mono text-[11px] text-muted sm:min-w-[55%] sm:grid-cols-3">
                  <div className="min-w-0">
                    <span className="text-faint">Input</span>
                    <code className="mt-0.5 block break-all text-ink">{JSON.stringify(testCase.input)}</code>
                  </div>
                  <div className="min-w-0">
                    <span className="text-faint">Expected</span>
                    <code className="mt-0.5 block break-all text-ink">{JSON.stringify(testCase.expected)}</code>
                  </div>
                  <div className="min-w-0">
                    <span className="text-faint">Actual</span>
                    <code className={cn("mt-0.5 block break-all", testCase.passed ? "text-success" : "text-danger")}>
                      {JSON.stringify(actual)}
                    </code>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
