import { Outlet } from "react-router-dom";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export function AppShell() {
  return (
    <div className="noise relative isolate flex min-h-screen flex-col overflow-hidden bg-bg">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8"><Outlet /></main>
      <SiteFooter />
    </div>
  );
}
