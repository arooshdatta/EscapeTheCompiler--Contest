import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth";
import { LandingPage } from "@/pages/LandingPage";
import { LeaderboardPage } from "@/pages/LeaderboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { TeamDetailPage } from "@/pages/TeamDetailPage";
import { TeamsPage } from "@/pages/TeamsPage";

const PlayPage = lazy(() => import("@/pages/PlayPage").then(({ PlayPage }) => ({ default: PlayPage })));
const AdminPage = lazy(() => import("@/pages/AdminPage").then(({ AdminPage }) => ({ default: AdminPage })));

function RequireTeam({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route
          path="play"
          element={
            <RequireTeam>
              <Suspense fallback={<div className="p-8 text-center font-mono text-sm text-muted">Loading game…</div>}>
                <PlayPage />
              </Suspense>
            </RequireTeam>
          }
        />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="teams" element={<TeamsPage />} />
        <Route path="teams/:teamId" element={<TeamDetailPage />} />
        <Route
          path="admin"
          element={
            <Suspense fallback={<div className="p-8 text-center font-mono text-sm text-muted">Loading organizer tools…</div>}>
              <AdminPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
