"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowLeft, ChevronRight, HeartPulse, Inbox, LayoutDashboard, Megaphone, Server, Trophy, Wrench } from "lucide-react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notificationEvents";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import type { AdminText } from "@/components/admin/hq";

interface NavItem {
  href: string;
  key: keyof AdminText["nav"];
  icon: React.ElementType;
}

interface NavGroup {
  id: string;
  label: keyof AdminText["groups"] | null;
  items: NavItem[];
}

/** Ten sam układ co Sidebar panelu serwera: grupy z nagłówkami, zwijane, aktywna pozycja z paskiem. */
const GROUPS: NavGroup[] = [
  { id: "main", label: null, items: [{ href: "/admin", key: "overview", icon: LayoutDashboard }] },
  {
    id: "community",
    label: "community",
    items: [
      { href: "/admin/inbox", key: "inbox", icon: Inbox },
      { href: "/admin/announcements", key: "announcements", icon: Megaphone },
      { href: "/admin/awards", key: "awards", icon: Trophy },
    ],
  },
  {
    id: "bot",
    label: "bot",
    items: [
      { href: "/admin/servers", key: "servers", icon: Server },
      { href: "/admin/health", key: "health", icon: HeartPulse },
    ],
  },
  { id: "system", label: "system", items: [{ href: "/admin/tools", key: "tools", icon: Wrench }] },
];

const COLLAPSED_KEY = "hq-sidebar-collapsed-groups";

export function AdminSidebar({ isOpen = false, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname() ?? "";
  const t = useMessages(adminMessages);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COLLAPSED_KEY);
      if (saved) setCollapsed(JSON.parse(saved) as Record<string, boolean>);
    } catch {}
  }, []);

  // Licznik odświeżany przy zmianie strony i po przeczytaniu zgłoszenia w Skrzynce.
  useEffect(() => {
    const load = () =>
      fetchWithAuth("/api/owner/inbox/unread")
        .then((res) => (res.ok ? (res.json() as Promise<{ unread: number }>) : null))
        .then((json) => setUnread(json?.unread ?? 0))
        .catch(() => setUnread(0));
    void load();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
  }, [pathname]);

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`dashboard-sidebar absolute left-0 top-0 z-[50] m-0 flex h-dvh w-[300px] min-w-[300px] transform flex-col overflow-y-auto overscroll-contain bg-dark-800 p-0 transition-all duration-200 ease-out no-scrollbar lg:relative ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:!translate-x-0`}
      >
        {/* Brand */}
        <div className="flex h-20 shrink-0 items-center justify-center px-5">
          <Link href="/admin" onClick={onClose} className="flex min-w-0 items-center gap-4 transition-opacity hover:opacity-85">
            <Image src="/deezy.png" alt="Deezy" width={42} height={42} className="flex-shrink-0 rounded-full" />
            <span className="mt-1.5 truncate text-2xl font-bold text-white/90">Deezy</span>
            <span className="mt-1.5 rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-xs font-bold tracking-wider text-amber-400">
              HQ
            </span>
          </Link>
        </div>

        {/* Powrót do panelu - w miejscu wyboru serwera */}
        <div className="shrink-0 px-5 pb-1 pt-3">
          <Link
            href="/guilds"
            onClick={onClose}
            className="flex w-full items-center gap-3 rounded-lg border border-bot-primary/40 px-3 py-2 transition-colors hover:border-bot-primary/70"
            style={{ backgroundColor: "#13161a" }}
          >
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-discord-blurple text-white">
              <ArrowLeft className="h-4 w-4" />
            </span>
            <span className="flex-1 truncate text-left text-sm font-semibold">{t.backToDashboard}</span>
          </Link>
        </div>

        <nav className="mt-6 space-y-3 px-5 pb-4">
          {GROUPS.map((group) => {
            const isCollapsed = collapsed[group.id] ?? false;
            return (
              <div key={group.id}>
                {group.label && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="flex w-full items-center gap-1 px-3 pb-1 pt-3 text-[10px] font-semibold tracking-widest transition-colors hover:text-muted-foreground"
                    style={{ color: "rgb(242 244 251)" }}
                  >
                    <ChevronRight className={`h-3 w-3 transition-transform duration-200 ${isCollapsed ? "" : "rotate-90"}`} />
                    {t.groups[group.label]}
                  </button>
                )}
                {!isCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map(({ href, key, icon: Icon }) => {
                      const active = isActive(href);
                      const badge = key === "inbox" && unread > 0 ? unread : null;
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={onClose}
                          className={`relative flex items-center gap-3 px-3 py-2 transition-all duration-150 ${
                            active ? "rounded bg-bot-primary/15 text-white" : "rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground"
                          }`}
                        >
                          {active && <span className="absolute bottom-0 left-0 top-0 w-0.5 rounded-r-full bg-bot-primary" aria-hidden="true" />}
                          <Icon className="h-6 w-6 flex-shrink-0" strokeWidth={1.5} />
                          <span className="flex-1 truncate text-sm font-medium">{t.nav[key]}</span>
                          {badge !== null && (
                            <span className="min-w-[20px] rounded-full bg-bot-primary px-1.5 text-center text-[11px] font-bold leading-5 text-white">
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
