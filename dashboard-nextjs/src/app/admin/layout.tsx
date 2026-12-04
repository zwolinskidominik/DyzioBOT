"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, type ReactNode } from "react";
import { ArrowLeft, HeartPulse, Inbox, LayoutDashboard, Megaphone, Server, Wrench } from "lucide-react";
import { DashboardTopbar } from "@/components/DashboardTopbar";
import { OWNER_IDS } from "@/lib/owner";
import { cn } from "@/lib/utils";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";

const NAV = [
  { href: "/admin", key: "overview", icon: LayoutDashboard },
  { href: "/admin/servers", key: "servers", icon: Server },
  { href: "/admin/inbox", key: "inbox", icon: Inbox },
  { href: "/admin/announcements", key: "announcements", icon: Megaphone },
  { href: "/admin/health", key: "health", icon: HeartPulse },
  { href: "/admin/tools", key: "tools", icon: Wrench },
] as const;

/** Deezy HQ - osobny panel właściciela bota. Każde API pod spodem sprawdza requireBotOwner. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const t = useMessages(adminMessages);
  const [open, setOpen] = useState(false);
  const isOwner = OWNER_IDS.includes(session?.user?.id ?? "");

  const nav = (
    <nav className="flex flex-col gap-1 p-3">
      <p className="px-3 pb-3 pt-1 text-lg font-bold text-white">{t.brand}</p>
      {NAV.map(({ href, key, icon: Icon }) => {
        const active = href === "/admin" ? pathname === "/admin" : pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-dark-700 text-white" : "text-[#9aa2b8] hover:bg-dark-700 hover:text-white"
            )}
          >
            <Icon className="h-4 w-4" />
            {t.nav[key]}
          </Link>
        );
      })}
      <Link href="/guilds" className="mt-4 flex items-center gap-3 rounded-md px-3 py-2 text-sm text-[#6f7690] hover:text-white">
        <ArrowLeft className="h-4 w-4" />
        {t.backToDashboard}
      </Link>
    </nav>
  );

  return (
    <div className="fixed inset-0 z-10 flex overflow-hidden bg-dark-800">
      <aside className="hidden w-60 shrink-0 border-r border-[#23252f] lg:block">{nav}</aside>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-64 bg-dark-800" onClick={(e) => e.stopPropagation()}>
            {nav}
          </aside>
        </div>
      ) : null}
      <div className="flex min-w-0 grow flex-col overflow-hidden bg-dark-700">
        <DashboardTopbar sidebarOpen={open} onSidebarToggle={() => setOpen(!open)} showSidebarToggle className="bg-dark-800" />
        <main className="flex-1 overflow-y-auto px-6 pb-16 pt-4 lg:px-10 lg:pt-8">
          <div className="mx-auto w-full max-w-[1400px]">
            {status === "loading" ? null : isOwner ? (
              children
            ) : (
              <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
                <p className="text-4xl">🔒</p>
                <h2 className="text-xl font-semibold">{t.noAccess}</h2>
                <p className="text-sm text-muted-foreground">{t.noAccessText}</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
