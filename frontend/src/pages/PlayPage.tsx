import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "react-router-dom";

import { CodeEditor } from "@/components/game/CodeEditor";
import { CodePieces } from "@/components/game/CodePieces";
import { FinalLock } from "@/components/game/FinalLock";
import { GameHeader } from "@/components/game/GameHeader";
import { HintPanel } from "@/components/game/HintPanel";
import { RoomCard } from "@/components/game/RoomCard";
import { RoomClearCelebration } from "@/components/game/RoomClearCelebration";
import { RunBar } from "@/components/game/RunBar";
import { ProctoringNotice } from "@/components/game/ProctoringNotice";
import { TestResults } from "@/components/game/TestResults";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { focusRoomOnce, isEventActive, pauseFocusedRoom, useGameState } from "@/hooks/useGameState";
import { useRunTests } from "@/hooks/useRunTests";
import { useGameProctoring } from "@/hooks/useGameProctoring";
import { api, ApiError } from "@/lib/api";
import { resolveEditorCode, getStarterCode } from "@/lib/editorCode";
import { handleRunShortcut } from "@/lib/runShortcut";
import { useAuth } from "@/lib/auth";
import type { GameState, RoomState, SupportedLanguage } from "@/types/api";

function getRoomLanguage(teamId: string, roomId: string): SupportedLanguage {
  try {
    const stored = JSON.parse(localStorage.getItem(`etc.languages.${teamId}`) ?? "{}");
    const language = stored[roomId];
    return ["javascript", "python", "cpp", "java"].includes(language)
      ? language
      : "javascript";
  } catch {
    return "javascript";
  }
}

export function PlayPage() {
  const { token, team } = useAuth();
  const queryClient = useQueryClient();
  const { data: gameState, error, isLoading, isError, refetch } = useGameState(token);
  const isConnectionLost =
    error instanceof ApiError &&
    (error.status === 0 || (error.status >= 500 && error.status < 600));

  const [activeRoomId, setActiveRoomId] = useState<string>("debug");
  const activeRoomIdRef = useRef(activeRoomId);
  activeRoomIdRef.current = activeRoomId;
  const focusedRoomRef = useRef<string | null>(null);
  const latestGameStateRef = useRef(gameState);
  latestGameStateRef.current = gameState;
  const runInFlightRef = useRef(false);
  const [activeLanguage, setActiveLanguage] = useState<SupportedLanguage>("javascript");
  const [editorCodes, setEditorCodes] = useState<Record<string, string>>({});
  const [isOpeningRoom, setIsOpeningRoom] = useState(false);
  const [isReattemptingRoom, setIsReattemptingRoom] = useState(false);
  const [isTakingHint, setIsTakingHint] = useState(false);
  const [isFinalLockOpen, setIsFinalLockOpen] = useState(false);
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);
  const [actionError, setActionError] = useState("");
  const [finalError, setFinalError] = useState("");
  const [celebration, setCelebration] = useState<{
    roomId: string;
    roomNumber: number;
    shard: string | null;
    speedBonus: boolean;
  } | null>(null);
  const manuallySelectedRoomRef = useRef(false);

  const { run, isRunning, runPhase, result, responseError, error: runError, clearResult, isRateLimited, cooldownMs } =
    useRunTests(token);

  // Active room object
  const activeRoom: RoomState | undefined = useMemo(() => {
    if (!gameState?.rooms) return undefined;
    return (
      gameState.rooms.find((r) => r.id === activeRoomId) ?? gameState.rooms[0]
    );
  }, [gameState, activeRoomId]);
  const isRoomInteractive = activeRoom?.status === "open";
  const isActiveGameplay = Boolean(
    gameState && gameState.team.status === "racing" && gameState.event.starts_at &&
    !gameState.event.paused_at && !gameState.team.escaped &&
    (!gameState.event.deadline || Date.parse(gameState.server_time) < Date.parse(gameState.event.deadline)),
  );
  const proctoring = useGameProctoring(isActiveGameplay);

  useEffect(() => {
    if (!gameState || manuallySelectedRoomRef.current) return;
    const current = gameState.rooms.find((room) => !room.locked && (room.status === "open" || room.status === "unopened"));
    const allCleared = gameState.rooms.length > 0 && gameState.rooms.every((room) =>
      room.status === "solved" || room.status === "closed" || room.status === "expired",
    );
    const suggested = current ?? (allCleared ? gameState.rooms[gameState.rooms.length - 1] : undefined);
    const selected = gameState.rooms.find((room) => room.id === activeRoomId);
    if (suggested && (!selected || (selected.id !== suggested.id && (selected.status === "solved" || selected.status === "closed" || selected.status === "expired")))) {
      activeRoomIdRef.current = suggested.id;
      setActiveRoomId(suggested.id);
      if (team) setActiveLanguage(getRoomLanguage(team.id, suggested.id));
    }
  }, [gameState, activeRoomId, team]);

  const ensureRoomFocused = useCallback(async (state: typeof gameState, roomId: string) => {
    if (!token) return;
    try {
      const next = await focusRoomOnce(
        state,
        roomId,
        focusedRoomRef,
        (id) => api.focusRoom(token, id),
      );
      if (next) queryClient.setQueryData(["game-state", token], next);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not focus this room.");
    }
  }, [token, queryClient]);

  useEffect(() => {
    if (!gameState) return;
    if (!isEventActive(gameState)) focusedRoomRef.current = null;
    void ensureRoomFocused(gameState, activeRoomId);
  }, [gameState, activeRoomId, ensureRoomFocused]);

  useEffect(() => {
    if (!token) return;
    const pause = () => {
      void pauseFocusedRoom(latestGameStateRef.current, focusedRoomRef, async () => {
        const next = await api.pauseRooms(token);
        queryClient.setQueryData(["game-state", token], next);
      });
    };
    const onVisibility = () => {
      if (document.hidden) pause();
      else void ensureRoomFocused(latestGameStateRef.current, activeRoomIdRef.current);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pause);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pause);
      pause();
    };
  }, [token, queryClient, ensureRoomFocused]);

  // Hydrate the active tuple from a non-empty saved draft or its starter template.
  useEffect(() => {
    if (!activeRoom) return;
    const key = `${activeRoom.id}:${activeLanguage}`;
    setEditorCodes((prev) => {
      if (typeof prev[key] === "string" && prev[key].trim().length > 0) return prev;
      let saved: unknown = prev[key];
      let storedDrafts: Record<string, string> = {};
      if (team) {
        try {
          const parsed: unknown = JSON.parse(localStorage.getItem(`etc.drafts.${team.id}`) ?? "{}");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            storedDrafts = parsed as Record<string, string>;
            if (typeof saved !== "string" || saved.trim().length === 0) saved = storedDrafts[key];
          }
        } catch { /* use starter below */ }
      }
      const next = { ...storedDrafts, ...prev, [key]: resolveEditorCode(activeRoom, activeLanguage, saved) };
      if (team) {
        try { localStorage.setItem(`etc.drafts.${team.id}`, JSON.stringify(next)); } catch { /* storage may be unavailable */ }
      }
      return next;
    });
  }, [activeRoom, activeLanguage, team]);

  useEffect(() => {
    if (team && activeRoom) {
      setActiveLanguage(getRoomLanguage(team.id, activeRoom.id));
    }
  }, [team?.id, activeRoom?.id]);

  const handleLanguageChange = useCallback(
    (language: SupportedLanguage) => {
      if (team && activeRoom) {
        try {
          const languages = JSON.parse(localStorage.getItem(`etc.languages.${team.id}`) ?? "{}");
          localStorage.setItem(
            `etc.languages.${team.id}`,
            JSON.stringify({ ...languages, [activeRoom.id]: language }),
          );
        } catch {
          // Keep the selection for this page even when storage is unavailable.
        }
      }
      setActiveLanguage(language);
    },
    [activeRoom, team],
  );

  // Save drafts to localStorage
  const handleCodeChange = useCallback(
    (code: string) => {
      if (!activeRoom || !team) return;
      const key = `${activeRoom.id}:${activeLanguage}`;
      setEditorCodes((prev) => {
        const next = { ...prev, [key]: code };
        try {
          localStorage.setItem(`etc.drafts.${team.id}`, JSON.stringify(next));
        } catch {
          // Local storage quota or disabled
        }
        return next;
      });
    },
    [activeRoom, activeLanguage, team],
  );

  // Open unopened room
  const handleOpenRoom = useCallback(async () => {
    if (!token || !activeRoom) return;
    setActionError("");
    setIsOpeningRoom(true);
    try {
      const newState = await api.openRoom(token, activeRoom.id);
      focusedRoomRef.current = activeRoom.id;
      queryClient.setQueryData(["game-state", token], newState);
      toast.success(`${activeRoom.title} opened!`, {
        description: "Your 15-minute room countdown has started.",
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to open room.");
    } finally {
      setIsOpeningRoom(false);
    }
  }, [token, activeRoom, queryClient]);

  const handleReattemptRoom = useCallback(async () => {
    if (!token || !activeRoom) return;
    setActionError("");
    setIsReattemptingRoom(true);
    try {
      const nextState = await api.reattemptRoom(token, activeRoom.id);
      manuallySelectedRoomRef.current = false;
      focusedRoomRef.current = activeRoom.id;
      queryClient.setQueryData(["game-state", token], nextState);
      clearResult();
      toast.success("Room timer restarted", {
        description: "50 pts deducted. You have a fresh 15-minute attempt.",
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not reattempt this room.");
    } finally {
      setIsReattemptingRoom(false);
    }
  }, [token, activeRoom, queryClient, clearResult]);

  // Execute test run
  const handleRunCode = useCallback(async () => {
    if (!activeRoom || !isRoomInteractive || proctoring.blocked || runInFlightRef.current) return;
    runInFlightRef.current = true;
    const draftKey = `${activeRoom.id}:${activeLanguage}`;
    const code = editorCodes[draftKey] ?? resolveEditorCode(activeRoom, activeLanguage, undefined);
    try {
      const res = await run(activeRoom.id, code, activeLanguage);
      if (res?.state) {
        queryClient.setQueryData(["game-state", token], res.state);
        const solved = res.remaining_errors === 0 || (res.total !== null && res.passed === res.total);
        const clearedRoom = res.state.rooms.find((room) => room.id === activeRoom.id);
        if (solved && activeRoom.status !== "solved" && clearedRoom?.status === "solved") {
          manuallySelectedRoomRef.current = false;
          setCelebration({
            roomId: activeRoom.id,
            roomNumber: activeRoom.number,
            shard: clearedRoom.code_piece,
            speedBonus: res.state.score.speed_bonus > (gameState?.score.speed_bonus ?? 0),
          });
        }
      }
    } finally {
      runInFlightRef.current = false;
    }
  }, [activeRoom, activeLanguage, editorCodes, run, token, queryClient, isRoomInteractive, gameState, proctoring.blocked]);

  useEffect(() => {
    function onWindowKeyDown(event: KeyboardEvent) {
      handleRunShortcut(event, () => { void handleRunCode(); }, () =>
        !runInFlightRef.current && !isRunning && !isRateLimited && isRoomInteractive && !proctoring.blocked,
      );
    }

    window.addEventListener("keydown", onWindowKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onWindowKeyDown, { capture: true });
  }, [handleRunCode, isRunning, isRateLimited, isRoomInteractive, proctoring.blocked]);

  // Request next hint
  const handleRequestHint = useCallback(async () => {
    if (!token || !activeRoom || !team) return;
    setActionError("");
    setIsTakingHint(true);
    try {
      const res = await api.hint(token, activeRoom.id);
      queryClient.setQueryData(["game-state", token], res.state);

    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to retrieve hint.");
    } finally {
      setIsTakingHint(false);
    }
  }, [token, activeRoom, team, queryClient]);

  // Reset starter code
  const handleResetStarter = useCallback(() => {
    if (!activeRoom || !team) return;
    const starter = getStarterCode(activeRoom, activeLanguage);
    const key = `${activeRoom.id}:${activeLanguage}`;
    setEditorCodes((prev) => {
      const next = { ...prev, [key]: starter };
      try {
        localStorage.setItem(`etc.drafts.${team.id}`, JSON.stringify(next));
      } catch {
        // Local storage
      }
      return next;
    });
  }, [activeRoom, activeLanguage, team]);

  // Submit the five room codes assembled in vault order.
  const handleSubmitFinal = useCallback(
    async (code: string) => {
      if (!token) return false;
      setIsSubmittingFinal(true);
      setFinalError("");
      try {
        const res = await api.final(token, code);
        if (res.state) {
          queryClient.setQueryData(["game-state", token], res.state);
        }
        return true;
      } catch (err) {
        setFinalError(err instanceof ApiError ? err.message : "The escape code did not match.");
        return false;
      } finally {
        setIsSubmittingFinal(false);
      }
    },
    [token, queryClient],
  );

  // Switch room
  const handleSelectRoom = useCallback(
    (roomId: string) => {
      const selected = gameState?.rooms.find((room) => room.id === roomId);
      manuallySelectedRoomRef.current = Boolean(selected && (
        selected.status === "solved" || selected.status === "closed" || selected.status === "expired"
      ));
      const roomChanged = roomId !== activeRoomIdRef.current;
      activeRoomIdRef.current = roomId;
      setActiveRoomId(roomId);
      if (team) setActiveLanguage(getRoomLanguage(team.id, roomId));
      if (roomChanged) clearResult();
    },
    [clearResult, gameState, team],
  );

  const handleEnterNextRoom = useCallback(async (fromRoomId?: string) => {
    if (!token) return;
    const latestState = queryClient.getQueryData<GameState>(["game-state", token]) ?? gameState;
    if (!latestState) return;
    const sourceRoom = latestState.rooms.find((room) => room.id === fromRoomId) ?? activeRoom;
    if (!sourceRoom) return;
    const nextRoom = latestState.rooms.find((room) => room.number === sourceRoom.number + 1);
    if (!nextRoom || nextRoom.locked) return;

    manuallySelectedRoomRef.current = false;
    activeRoomIdRef.current = nextRoom.id;
    setActiveRoomId(nextRoom.id);
    if (team) setActiveLanguage(getRoomLanguage(team.id, nextRoom.id));
    clearResult();
    setActionError("");
    setCelebration(null);

    if (nextRoom.status !== "unopened") return;
    setIsOpeningRoom(true);
    try {
      const nextState = await api.openRoom(token, nextRoom.id);
      focusedRoomRef.current = nextRoom.id;
      queryClient.setQueryData(["game-state", token], nextState);
      toast.success(`${nextRoom.title} breached`, { description: "Your 15-minute chamber timer has started." });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not enter the next room.");
    } finally {
      setIsOpeningRoom(false);
    }
  }, [token, activeRoom, gameState, clearResult, queryClient, team]);

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6 py-8">
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
          <Skeleton className="h-[480px] w-full" />
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      </div>
    );
  }

  // Error / Disconnected state
  if (isError || !gameState) {
    return (
      <div className="py-16">
        <EmptyState
          command="connect --state"
          message={
            isConnectionLost
              ? "Connection to game server lost"
              : error instanceof ApiError
                ? error.message
                : "Unable to load game state."
          }
          description={
            isConnectionLost
              ? "Could not load your team's live state. Check your connection and re-sync."
              : "Review the error and try syncing again."
          }
          action={
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-xl bg-accent px-4 py-2 font-mono text-xs font-bold text-bg transition-colors hover:bg-accent-dim"
            >
              Re-sync State
            </button>
          }
        />
      </div>
    );
  }

  const eventExpired = Boolean(
    gameState.event.deadline && Date.parse(gameState.server_time) >= Date.parse(gameState.event.deadline),
  );
  const statusScreen = gameState.team.escaped
    ? { title: "You escaped the compiler", message: "Your team completed the final lock. Your score is final and your finish time is recorded.", kind: "escaped" }
    : gameState.team.status === "expired" || eventExpired
      ? { title: "Event time has expired", message: "The event clock has ended. Your team's recorded progress and score remain available on the leaderboard.", kind: "expired" }
      : gameState.event.starts_at === null
        ? { title: "Waiting room", message: "The organizer has not started the event yet. Stay here; your rooms will unlock when the event begins.", kind: "waiting" }
        : gameState.event.paused_at
          ? { title: "Event paused", message: "The organizer has paused the event. Your remaining time is preserved until play resumes.", kind: "paused" }
          : null;

  if (statusScreen) {
    return (
      <div className="relative isolate min-h-[calc(100vh-2rem)]">
        <div aria-hidden="true" className="vault-dot-grid pointer-events-none fixed inset-0 z-0 opacity-80" />
        <GameHeader gameState={gameState} activeRoomId={activeRoomId} onSelectRoom={handleSelectRoom} />
        <section className="relative z-10 mx-auto mt-8 w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-line bg-surface p-8 text-center sm:mt-12 sm:p-12">
          <span className="mono-label text-accent">{statusScreen.kind === "waiting" ? "PRE-EVENT" : statusScreen.kind.toUpperCase()}</span>
          <h1 className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">{statusScreen.title}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted">{statusScreen.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4 font-mono text-sm">
            <span className="rounded-lg border border-line bg-inset px-4 py-2 text-muted">TEAM <strong className="text-ink">{gameState.team.code}</strong></span>
            <span className="rounded-lg border border-line bg-inset px-4 py-2 text-muted">SCORE <strong className="text-accent">{gameState.score.total}</strong></span>
          </div>
          <Link to="/leaderboard" className="mt-7 inline-flex rounded-xl bg-accent px-5 py-3 font-mono text-sm font-bold text-bg hover:bg-accent-dim focus-visible:outline-none">
            View leaderboard
          </Link>
        </section>
      </div>
    );
  }

  const draftKey = activeRoom ? `${activeRoom.id}:${activeLanguage}` : "";
  const currentCode = editorCodes[draftKey] ?? resolveEditorCode(activeRoom, activeLanguage, undefined);
  const currentHints = activeRoom?.hints_by_language?.[activeLanguage] ?? activeRoom?.hints ?? [];
  const nextRoom = activeRoom && gameState.rooms.find((room) => room.number === activeRoom.number + 1);
  const nextRoomAvailable = Boolean(nextRoom && !nextRoom.locked);
  return (
    <div className="relative isolate min-h-screen">
      <ProctoringNotice
        blocked={proctoring.blocked}
        violations={proctoring.violations}
        warningVisible={proctoring.warningVisible}
        fullscreenError={proctoring.fullscreenError}
        isRequesting={proctoring.isRequesting}
        onEnterFullscreen={proctoring.enterFullscreen}
        onDismissWarning={proctoring.dismissWarning}
      />
      <div aria-hidden="true" className="vault-dot-grid pointer-events-none fixed inset-0 z-0 opacity-80" />
      <GameHeader gameState={gameState} activeRoomId={activeRoom?.id ?? activeRoomId} onSelectRoom={handleSelectRoom} />
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-[1560px] flex-col gap-4 px-4 py-4 sm:px-6 lg:gap-5 lg:py-5">
        {actionError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{actionError}</p>}

        <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(360px,42%)_1fr] lg:items-stretch lg:gap-5">
          <section aria-label="Chamber terminal and vault" className="flex min-w-0 flex-col gap-4">
            {activeRoom && <RoomCard
              room={activeRoom}
              serverTime={gameState.server_time}
              onOpenRoom={handleOpenRoom}
              onReattemptRoom={handleReattemptRoom}
              onEnterNextRoom={handleEnterNextRoom}
              nextRoomAvailable={nextRoomAvailable}
              isOpening={isOpeningRoom}
              isReattempting={isReattemptingRoom}
              className="shrink-0"
            />}
            {activeRoom && <HintPanel room={activeRoom} hints={currentHints} className="shrink-0" />}
            <CodePieces
              rooms={gameState.rooms}
              canEscape={gameState.can_escape}
              escaped={gameState.team.escaped}
              onOpenFinalLock={() => setIsFinalLockOpen(true)}
              className="shrink-0"
            />
          </section>

          <section aria-label="Override IDE and test console" className="flex min-w-0 flex-col gap-3">
            {activeRoom ? <>
              <CodeEditor
                value={currentCode}
                onChange={handleCodeChange}
                onRun={handleRunCode}
                readOnly={!isRoomInteractive || proctoring.blocked}
                height="calc(100vh - 350px)"
                className="min-h-[400px] [&_.cm-editor]:min-h-[400px]"
                language={activeLanguage}
                onLanguageChange={handleLanguageChange}
              />
              <RunBar
                onRun={handleRunCode}
                isRunning={isRunning}
                runPhase={runPhase}
                isRateLimited={isRateLimited}
                cooldownMs={cooldownMs}
                onHint={handleRequestHint}
                hintsAvailable={activeRoom.hints_available}
                hintsUsed={activeRoom.hints_used}
                isTakingHint={isTakingHint}
                onResetStarter={handleResetStarter}
                disabled={!isRoomInteractive || proctoring.blocked}
                error={runError}
              />
              <TestResults result={result} roomId={activeRoom.id} responseError={responseError} className="min-w-0" />
            </> : <Skeleton className="min-h-[400px]" />}
          </section>
        </div>

        <FinalLock
          open={isFinalLockOpen}
          onClose={() => setIsFinalLockOpen(false)}
          onSubmit={handleSubmitFinal}
          isSubmitting={isSubmittingFinal}
          escaped={gameState.team.escaped}
          codeLength={gameState.rooms.reduce((length, room) => length + (room.code_piece?.length ?? 0), 0)}
          error={finalError}
        />
        {celebration && <RoomClearCelebration
          open={Boolean(celebration)}
          roomNumber={celebration.roomNumber}
          shard={celebration.shard}
          speedBonus={celebration.speedBonus}
          onEnterNext={() => handleEnterNextRoom(celebration.roomId)}
          onStay={() => { handleSelectRoom(celebration.roomId); setCelebration(null); }}
          onOpenFinalVault={() => { setCelebration(null); setIsFinalLockOpen(true); }}
          onReviewSolution={() => { handleSelectRoom(celebration.roomId); setCelebration(null); }}
        />}
      </div>
    </div>
  );
}
