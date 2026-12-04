import { useQuery } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";
import type { GameState } from "@/types/api";

export type FocusedRoomRef = { current: string | null };

export function isEventActive(state: GameState | undefined): boolean {
  if (!state || state.team.status !== "racing" || state.team.escaped) return false;
  const { starts_at: startsAt, paused_at: pausedAt, deadline } = state.event;
  const now = Date.parse(state.server_time);
  return Boolean(
    startsAt && !pausedAt && deadline &&
    Number.isFinite(now) && now >= Date.parse(startsAt) && now < Date.parse(deadline),
  );
}

export function canFocusRoom(
  state: GameState | undefined,
  roomId: string,
  hidden = typeof document !== "undefined" && document.hidden,
): boolean {
  if (hidden || !isEventActive(state)) return false;
  const room = state?.rooms.find((candidate) => candidate.id === roomId);
  return Boolean(room && !room.locked && room.status === "open");
}

/** Deduplicates focus requests across polling and quietly absorbs stale 409s. */
export async function focusRoomOnce(
  state: GameState | undefined,
  roomId: string,
  focusedRoomRef: FocusedRoomRef,
  focus: (roomId: string) => Promise<GameState>,
  hidden = typeof document !== "undefined" && document.hidden,
): Promise<GameState | null> {
  const room = state?.rooms.find((candidate) => candidate.id === roomId);
  if (!room || room.locked || room.status !== "open") {
    if (focusedRoomRef.current === roomId) focusedRoomRef.current = null;
    return null;
  }
  if (!canFocusRoom(state, roomId, hidden) || focusedRoomRef.current === roomId) return null;

  focusedRoomRef.current = roomId;
  try {
    return await focus(roomId);
  } catch (error) {
    focusedRoomRef.current = null;
    if (error instanceof ApiError && error.status === 409) return null;
    throw error;
  }
}

export async function pauseFocusedRoom(
  state: GameState | undefined,
  focusedRoomRef: FocusedRoomRef,
  pause: () => Promise<unknown>,
): Promise<void> {
  if (!focusedRoomRef.current) return;
  focusedRoomRef.current = null;
  if (!isEventActive(state)) return;
  try {
    await pause();
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return;
    // Hiding or leaving the page must not surface an action error.
  }
}

function jitteredPollInterval(baseMs: number): number | false {
  if (typeof document !== "undefined" && document.hidden) return false;
  return baseMs + 1_000 + Math.floor(Math.random() * 2_001);
}

/** The play page's single source of truth. Refetches keep timers honest. */
export function useGameState(token: string | null) {
  return useQuery({
    queryKey: ["game-state", token],
    queryFn: () => api.state(token as string),
    enabled: Boolean(token),
    refetchInterval: () => jitteredPollInterval(15_000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useLeaderboard() {
  return useQuery({
    queryKey: ["leaderboard"],
    queryFn: api.leaderboard,
    refetchInterval: () => jitteredPollInterval(10_000),
    refetchIntervalInBackground: false,
  });
}

export function useTeams() {
  return useQuery({
    queryKey: ["teams"],
    queryFn: api.teams,
    refetchInterval: 10_000,
  });
}
