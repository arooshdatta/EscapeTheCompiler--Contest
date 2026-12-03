import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";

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
