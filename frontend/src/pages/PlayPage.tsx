import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Code2, KeyRound, ListOrdered, Play } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";

import { CodeEditor } from "@/components/game/CodeEditor";
import { CodePieces } from "@/components/game/CodePieces";
import { FinalLock } from "@/components/game/FinalLock";
import { GameHeader } from "@/components/game/GameHeader";
import { HintPanel } from "@/components/game/HintPanel";
import { RoomCard } from "@/components/game/RoomCard";
import { RoomRail } from "@/components/game/RoomRail";
import { RunBar } from "@/components/game/RunBar";
import { TestResults } from "@/components/game/TestResults";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { focusRoomOnce, isEventActive, pauseFocusedRoom, useGameState } from "@/hooks/useGameState";
import { useRunTests } from "@/hooks/useRunTests";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { RoomState, SupportedLanguage } from "@/types/api";

function getStarterCode(room: RoomState | undefined, lang: SupportedLanguage): string {
  if (!room) return "";
  if (room.starter_codes && room.starter_codes[lang]) {
    return room.starter_codes[lang]!;
  }
  return room.starter_code ?? "";
}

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
  const [mobileTab, setMobileTab] = useState<string>("editor");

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

  // Load editor drafts from localStorage on mount / team change
  useEffect(() => {
    if (!team) return;
    try {
      const storedCodes = localStorage.getItem(`etc.drafts.${team.id}`);
      if (storedCodes) setEditorCodes(JSON.parse(storedCodes));

    } catch {
      // Ignore parse errors
    }
  }, [team]);

  // Sync editor code with room starter code if not drafted yet
  useEffect(() => {
    if (!activeRoom) return;
    const key = `${activeRoom.id}:${activeLanguage}`;
    setEditorCodes((prev) => {
      if (prev[key] !== undefined) return prev;
      if (activeLanguage === "javascript" && prev[activeRoom.id] !== undefined) {
        return { ...prev, [key]: prev[activeRoom.id] };
      }
      return { ...prev, [key]: getStarterCode(activeRoom, activeLanguage) };
    });
  }, [activeRoom, activeLanguage]);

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
    if (!activeRoom || !isRoomInteractive || runInFlightRef.current) return;
    runInFlightRef.current = true;
    const draftKey = `${activeRoom.id}:${activeLanguage}`;
    const code =
      editorCodes[draftKey] ??
      (activeLanguage === "javascript" ? editorCodes[activeRoom.id] : undefined) ??
      getStarterCode(activeRoom, activeLanguage);
    try {
      const res = await run(activeRoom.id, code, activeLanguage);
      if (res && (res.remaining_errors === 0 || (res.total !== null && res.passed === res.total)) && res.state) {
        queryClient.setQueryData(["game-state", token], res.state);
      }
    } finally {
      runInFlightRef.current = false;
    }
  }, [activeRoom, activeLanguage, editorCodes, run, token, queryClient, isRoomInteractive]);

  useEffect(() => {
    function onWindowKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key !== "Enter") return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.closest(".cm-editor")) return;

      event.preventDefault();
      event.stopPropagation();
      if (!isRunning && !isRateLimited && isRoomInteractive) {
        void handleRunCode();
      }
    }

    window.addEventListener("keydown", onWindowKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onWindowKeyDown, { capture: true });
  }, [handleRunCode, isRunning, isRateLimited, isRoomInteractive]);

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

  // Submit final lock code + word
  const handleSubmitFinal = useCallback(
    async (code: string, word: string) => {
      if (!token) return false;
      setIsSubmittingFinal(true);
      setFinalError("");
      try {
        const res = await api.final(token, code, word);
        if (res.state) {
          queryClient.setQueryData(["game-state", token], res.state);
        }
        return true;
      } catch (err) {
        setFinalError(err instanceof ApiError ? err.message : "The passcode or keyword did not match.");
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
      const roomChanged = roomId !== activeRoomIdRef.current;
      activeRoomIdRef.current = roomId;
      setActiveRoomId(roomId);
      if (roomChanged) clearResult();
    },
    [clearResult],
  );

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
        <GameHeader gameState={gameState} />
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
  const currentCode =
    (activeRoom && (editorCodes[draftKey] ?? (activeLanguage === "javascript" ? editorCodes[activeRoom.id] : undefined))) ??
    getStarterCode(activeRoom, activeLanguage);
  const currentHints = activeRoom?.hints ?? [];
  return (
    <div className="relative isolate min-h-screen">
      <div aria-hidden="true" className="vault-dot-grid pointer-events-none fixed inset-0 z-0 opacity-80" />
      <GameHeader gameState={gameState} />
      <div className="relative z-10 mx-auto flex w-full max-w-[1360px] flex-col gap-4 px-4 py-4 pb-20 sm:px-6 lg:gap-5 lg:py-5">
      {actionError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{actionError}</p>}

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden">
        <Tabs value={mobileTab} onValueChange={setMobileTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="rooms" className="text-xs">
              <ListOrdered size={14} /> Rooms
            </TabsTrigger>
            <TabsTrigger value="editor" className="text-xs">
              <Code2 size={14} /> Code
            </TabsTrigger>
            <TabsTrigger value="results" className="text-xs">
              <Play size={14} /> Results
            </TabsTrigger>
            <TabsTrigger value="vault" className="text-xs">
              <KeyRound size={14} /> Vault
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 items-start gap-4 lg:items-stretch lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-5">
        {/* Left Column: Room Rail & Vault */}
        <aside className="flex flex-col gap-5">
          <div className={mobileTab === "rooms" ? "block" : "hidden lg:block"}>
            <RoomRail
              rooms={gameState.rooms}
              activeRoomId={activeRoom?.id ?? "debug"}
              serverTime={gameState.server_time}
              onSelectRoom={(id) => {
                handleSelectRoom(id);
                setMobileTab("editor");
              }}
            />
          </div>

          <div className={mobileTab === "vault" ? "block" : "hidden lg:block"}>
            <CodePieces
              rooms={gameState.rooms}
              canEscape={gameState.can_escape}
              escaped={gameState.team.escaped}
              onOpenFinalLock={() => setIsFinalLockOpen(true)}
            />
          </div>
        </aside>

        {/* Right Workspace: prompt and hints beside the editor on wide screens */}
        <section aria-label="Coding workspace" className={`${mobileTab === "editor" || mobileTab === "results" ? "block" : "hidden"} min-w-0 lg:block`}>
          {activeRoom && (
            <>
              {activeRoom.status === "unopened" ? (
                <RoomCard
                  room={activeRoom}
                  serverTime={gameState.server_time}
                  onOpenRoom={handleOpenRoom}
                  onReattemptRoom={handleReattemptRoom}
                  isOpening={isOpeningRoom}
                  isReattempting={isReattemptingRoom}
                />
              ) : (
                <div className="grid min-w-0 items-start gap-4 xl:items-stretch xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:gap-5">
                  <div className={mobileTab === "editor"
                    ? "flex min-w-0 flex-col gap-4 xl:h-[min(72vh,760px)] xl:min-h-[540px] xl:overflow-y-auto xl:rounded-xl xl:border xl:border-line xl:bg-surface/70 xl:p-3"
                    : "hidden xl:flex xl:min-w-0 xl:flex-col xl:gap-4 xl:h-[min(72vh,760px)] xl:min-h-[540px] xl:overflow-y-auto xl:rounded-xl xl:border xl:border-line xl:bg-surface/70 xl:p-3"}>
                    <RoomCard
                      room={activeRoom}
                      serverTime={gameState.server_time}
                      onOpenRoom={handleOpenRoom}
                      onReattemptRoom={handleReattemptRoom}
                      isOpening={isOpeningRoom}
                      isReattempting={isReattemptingRoom}
                      className="xl:shrink-0 xl:border-0 xl:bg-transparent xl:shadow-none"
                    />
                    <HintPanel
                      room={activeRoom}
                      hints={currentHints}
                      className="xl:shrink-0 xl:border-0 xl:bg-transparent"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className={mobileTab === "editor" ? "flex flex-col gap-3" : "hidden xl:flex xl:flex-col xl:gap-3"}>
                      <CodeEditor
                        value={currentCode}
                        onChange={handleCodeChange}
                        onRun={handleRunCode}
                        readOnly={!isRoomInteractive}
                        height="min(60vh, 520px)"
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
                        disabled={!isRoomInteractive}
                        error={runError}
                      />
                    </div>

                    <div className={mobileTab === "results" ? "mt-3 block" : "mt-3 hidden xl:block"}>
                      <TestResults result={result} roomId={activeRoom.id} responseError={responseError} />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Final Lock Modal */}
      <FinalLock
        open={isFinalLockOpen}
        onClose={() => setIsFinalLockOpen(false)}
        onSubmit={handleSubmitFinal}
        isSubmitting={isSubmittingFinal}
        escaped={gameState.team.escaped}
        error={finalError}
      />
      </div>
    </div>
  );
}
