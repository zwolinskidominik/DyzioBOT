"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Inbox, MessageCircle } from "lucide-react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { NOTIFICATIONS_CHANGED_EVENT, openHelpWidget } from "@/lib/notificationEvents";
import { useMessages } from "@/i18n/LanguageProvider";
import { helpMessages } from "@/i18n/messages/help";

/** Co ile dzwonek pyta o nowe powiadomienia, gdy karta jest widoczna. */
const POLL_MS = 60_000;

interface Counts {
  replies: number;
  inbox: number;
  isOwner: boolean;
}

/** Dzwonek obok nicku: odpowiedzi zespołu na moje zgłoszenia + (właściciel) nowe zgłoszenia w Skrzynce. */
export function NotificationBell() {
  const t = useMessages(helpMessages).notifications;
  const pathname = usePathname();
  const [counts, setCounts] = useState<Counts>({ replies: 0, inbox: 0, isOwner: false });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetchWithAuth("/api/notifications").catch(() => null);
    if (res?.ok) setCounts((await res.json()) as Counts);
  }, []);

  useEffect(() => {
    void load();
  }, [load, pathname]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(tick, POLL_MS);
    const onChanged = () => void load();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const total = counts.replies + counts.inbox;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
        aria-label={total ? t.bellUnread(total) : t.bell}
        title={total ? t.bellUnread(total) : t.bell}
      >
        <Bell className="h-5 w-5" />
        {total > 0 && (
          <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-72 rounded-lg shadow-2xl animate-in fade-in slide-in-from-top-2 duration-150"
          style={{ backgroundColor: "#13161a", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <p className="px-4 pb-2 pt-3 text-xs font-semibold uppercase tracking-wide text-[#8d94a8]">{t.title}</p>
          <div className="p-1.5 pt-0">
            {counts.isOwner && counts.inbox > 0 && (
              <Link
                href="/admin/inbox"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/90 transition-colors hover:bg-white/5"
              >
                <Inbox className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="flex-1">{t.inbox(counts.inbox)}</span>
              </Link>
            )}
            {counts.replies > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openHelpWidget();
                }}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-white/90 transition-colors hover:bg-white/5"
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-[#93c5fd]" />
                <span className="flex-1">{t.replies(counts.replies)}</span>
              </button>
            )}
            {total === 0 && <p className="px-3 pb-3 pt-1 text-sm text-[#8d94a8]">{t.empty}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
