import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { RunResult } from "@/types/api";

const MIN_INTERVAL_MS = 1500;

function isRunResult(value: unknown): value is RunResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  const state = result.state as Record<string, unknown> | null;
  const validState = Boolean(
    state && typeof state === "object" && Array.isArray(state.rooms) &&
    state.event && typeof state.event === "object" &&
    state.team && typeof state.team === "object",
  );
  const validCases = Array.isArray(result.cases) && result.cases.every((item) => {
    if (!item || typeof item !== "object") return false;
    const testCase = item as Record<string, unknown>;
    return typeof testCase.index === "number" && typeof testCase.passed === "boolean";
  });
  if (
    !validCases ||
    !validState ||
    !(result.fatal === null || typeof result.fatal === "string")
  ) return false;

  if (typeof result.remaining_errors === "number") {
    return Number.isInteger(result.remaining_errors) &&
      result.remaining_errors >= 0 && result.remaining_errors <= 5 &&
      typeof result.summary_message === "string";
  }
  return typeof result.passed === "number" && typeof result.total === "number";
}

export function useRunTests(token: string | null) {
  const queryClient = useQueryClient();
  const [isRunning, setIsRunning] = useState(false);
  const [runPhase, setRunPhase] = useState<"idle" | "queued" | "running">("idle");
  const [result, setResult] = useState<RunResult | null>(null);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldownMs, setCooldownMs] = useState(0);
  const lastRunTimeRef = useRef<number>(0);
  const isRunningRef = useRef(false);
  const phaseTimerRef = useRef<number | null>(null);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldownMs <= 0) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, lastRunTimeRef.current + MIN_INTERVAL_MS - Date.now());
      setCooldownMs(remaining);
    }, 100);
    return () => clearInterval(interval);
  }, [cooldownMs]);

  const run = useCallback(
    async (roomId: string, code: string, language: string = "javascript") => {
      if (isRunningRef.current) return null;
      if (!token) {
        setError("You are not signed in. Please sign in again.");
        return null;
      }

      const now = Date.now();
      const elapsed = now - lastRunTimeRef.current;
      if (elapsed < MIN_INTERVAL_MS) {
        setError("Please wait a moment before running tests again.");
        return null;
      }

      setError(null);
      setResponseError(null);
      isRunningRef.current = true;
      setIsRunning(true);
      setRunPhase("queued");
      phaseTimerRef.current = window.setTimeout(() => setRunPhase("running"), 700);
      lastRunTimeRef.current = now;
      setCooldownMs(MIN_INTERVAL_MS);

      try {
        const response: unknown = await api.run(token, roomId, code, language);
        if (!isRunResult(response)) {
          console.error("Unexpected /run response shape", response);
          setResponseError("The server returned an unexpected test result. Try running again.");
          return null;
        }
        const res = response;
        setResult(res);

        // Optimistically update game-state query
        if (res.state) {
          queryClient.setQueryData(["game-state", token], res.state);
        }

        if (res.fatal) {
          setError(null);
        } else if (res.remaining_errors === 0 || (res.total !== null && res.passed === res.total)) {
          toast.success("Room Solved!", {
            description: "All test cases passed. Code piece unlocked!",
          });
        }

        return res;
      } catch (err) {
        const message = err instanceof ApiError ? err.message : "Failed to run tests.";
        setError(message);
        if (err instanceof ApiError && err.status === 429) {
          toast.error("Run limit reached", { description: message });
        } else if (err instanceof SyntaxError) {
          console.error("Unexpected /run response JSON", err);
          setResponseError("The server returned an unexpected test result. Try running again.");
        }
        return null;
      } finally {
        if (phaseTimerRef.current !== null) {
          window.clearTimeout(phaseTimerRef.current);
          phaseTimerRef.current = null;
        }
        isRunningRef.current = false;
        setIsRunning(false);
        setRunPhase("idle");
      }
    },
    [token, queryClient],
  );

  const clearResult = useCallback(() => {
    setResult(null);
    setResponseError(null);
    setError(null);
  }, []);

  return {
    run,
    isRunning,
    runPhase,
    result,
    responseError,
    error,
    clearResult,
    isRateLimited: cooldownMs > 0,
    cooldownMs,
  };
}
