"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState, type ReactNode } from "react";
import { DashboardTopbar } from "@/components/DashboardTopbar";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { OWNER_IDS } from "@/lib/owner";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";

/** Deezy HQ - układ jak panel serwera (ten sam boczny pasek i topbar). Każde API sprawdza requireBotOwner. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const t = useMessages(adminMessages);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isOwner = OWNER_IDS.includes(session?.user?.id ?? "");

  // Jak w panelu serwera: blokada przewijania przy otwartym menu na telefonie, zamknięcie od lg.
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? "hidden" : "";
    const handleResize = () => {
      if (window.innerWidth >= 1024) setSidebarOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  return (
    <div className="fixed left-0 top-0 z-10 flex h-dvh w-screen grow overflow-hidden bg-dark-800 transition-all [padding-left:var(--dashboard-sidebar-gutter)]">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="relative flex max-w-full grow flex-col overflow-hidden bg-dark-700 lg:max-w-[calc(100vw-var(--dashboard-sidebar-width)-var(--dashboard-sidebar-gutter))]">
        <DashboardTopbar
          sidebarOpen={sidebarOpen}
          onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
          showSidebarToggle
          showBrandOnDesktop={false}
          className="bg-dark-800"
        />
        <main className="relative flex flex-1 overflow-y-auto bg-dark-700 px-6 pt-4 lg:px-10 lg:pt-10">
          <div className="min-h-full w-full max-w-[1540px]">
            {status === "loading" ? null : isOwner ? (
              children
            ) : (
              <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
                <p className="text-4xl">🔒</p>
                <h2 className="text-xl font-semibold">{t.noAccess}</h2>
                <p className="text-sm text-muted-foreground">{t.noAccessText}</p>
              </div>
            )}
            <div aria-hidden className="h-16 lg:h-10" />
          </div>
        </main>
      </div>
    </div>
  );
}
