import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { LiveIndicator } from "@/components/leaderboard/LiveIndicator";
import { Podium } from "@/components/leaderboard/Podium";
import { TeamFilters } from "@/components/teams/TeamFilters";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useLeaderboard } from "@/hooks/useGameState";
import { useAuth } from "@/lib/auth";

export function LeaderboardPage() {
  const { team } = useAuth();
  const [searchParams] = useSearchParams();
  const projector = searchParams.get("display") === "projector";
  const { data, isLoading, isError } = useLeaderboard();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const rows = data?.rows ?? [];

  // Filtered rows for the table
  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchesSearch =
        row.name.toLowerCase().includes(search.toLowerCase()) ||
        row.code.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "escaped" && row.escaped) ||
        (statusFilter === "racing" && row.status === "racing") ||
        (statusFilter === "expired" && row.status === "expired");

      return matchesSearch && matchesStatus;
    });
  }, [rows, search, statusFilter]);

  return (
    <div className={projector ? "space-y-10 py-10 pb-24 text-lg" : "space-y-8 py-8 pb-20"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className={`font-display font-semibold text-ink ${projector ? "text-5xl sm:text-6xl" : "text-3xl sm:text-4xl"}`}>
            Live Leaderboard
          </h1>
          <p className={`mt-1 text-muted ${projector ? "text-lg sm:text-xl" : "text-sm"}`}>
            Real-time standings across all competing teams. Teams with tied scores and finish states share a rank.
          </p>
        </div>

        <LiveIndicator updatedAt={data?.updated_at} />
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : isError || !data ? (
        <EmptyState
          command="leaderboard --fetch"
          message="Could not load leaderboard"
          description="Failed to retrieve standings from the server. Check connectivity."
        />
      ) : (
        <>
          {/* Top 3 Podium */}
          {rows.length > 0 && rows.some((row) => row.score > 0) && (
            <div className={projector ? "[&_h2]:text-3xl [&_p]:text-base" : undefined}>
              <Podium teams={rows.slice(0, 3)} currentTeamId={team?.id} />
            </div>
          )}

          {/* Filters & Full Ranking Table */}
          <div className="space-y-4 pt-4">
            <TeamFilters
              search={search}
              onSearchChange={setSearch}
              status={statusFilter}
              onStatusChange={setStatusFilter}
            />

            <LeaderboardTable
              rows={filteredRows}
              currentTeamId={team?.id}
              className={projector ? "[&_table]:text-base [&_thead_tr]:text-sm [&_tbody_td]:py-6 [&_tbody_a]:text-lg [&_tbody_span]:text-sm" : undefined}
            />
          </div>
        </>
      )}
    </div>
  );
}
