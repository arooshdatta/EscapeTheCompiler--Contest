import { Outlet, useLocation } from "react-router-dom";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HangingLogoBadge } from "@/components/ui/HangingLogoBadge";

export function AppShell() {
  const { pathname } = useLocation();
  const isPlayRoute = pathname === "/play";

  return (
    <div className="noise relative isolate flex min-h-screen flex-col bg-bg">
      {!isPlayRoute && <SiteHeader />}
      <main className={isPlayRoute ? "w-full flex-1" : "mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8"}><Outlet /></main>
      <SiteFooter />
      {pathname === "/" && <HangingLogoBadge />}
    </div>
  );
}
