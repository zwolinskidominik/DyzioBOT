"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Search, Lock, Copy, Server, Ban } from "lucide-react";
import { OWNER_IDS } from "@/lib/owner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { SlideIn } from "@/components/ui/animated";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { cn } from "@/lib/utils";
import { useLang, useMessages } from "@/i18n/LanguageProvider";
import { botServersMessages } from "@/i18n/messages/botServers";
import { commonMessages } from "@/i18n/messages/common";
import { adminMessages } from "@/i18n/messages/admin";
import { sendJson } from "@/components/admin/hq";

interface BotServer {
  id: string;
  name: string;
  icon: string | null;
  memberCount: number;
  ownerId: string | null;
  joinedAt: string | null;
  present: boolean;
  leftAt: string | null;
  language: "pl" | "en";
}

const DAY_MS = 24 * 60 * 60 * 1000;

const inputClass =
  "border border-[#3f4455] bg-dark-900 text-white/90 placeholder:text-[#9aa2b8] focus-visible:border-[#3b82f6] focus-visible:ring-[#3b82f6]/30 focus-visible:ring-offset-0";

function iconUrl(server: BotServer): string | null {
  return server.icon ? `https://cdn.discordapp.com/icons/${server.id}/${server.icon}.png?size=64` : null;
}

/** Lista serwerów bota (Deezy HQ → Serwery). */
export default function BotServersList() {
  const { data: session, status } = useSession();
  const currentUserId = (session?.user as { id?: string })?.id;
  const isOwner = OWNER_IDS.includes(currentUserId ?? "");

  const t = useMessages(botServersMessages);
  const a = useMessages(adminMessages).servers;
  const m = useMessages(commonMessages).module;
  const { lang } = useLang();
  const locale = lang === "pl" ? "pl-PL" : "en-US";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [servers, setServers] = useState<BotServer[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showLeft, setShowLeft] = useState(false);
  const [langFilter, setLangFilter] = useState<"all" | "pl" | "en">("all");
  const [sort, setSort] = useState<"members" | "joined">("members");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchWithAuth("/api/owner/bot-guilds");
      if (!res.ok) throw new Error(t.fetchError);
      const json = (await res.json()) as { guilds: BotServer[]; syncedAt: string | null };
      setServers(json.guilds);
      setSyncedAt(json.syncedAt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : m.loadErrorShort);
    } finally {
      setLoading(false);
    }
  }, [t, m]);

  useEffect(() => {
    if (status === "authenticated" && isOwner) fetchData();
  }, [fetchData, status, isOwner]);

  const stats = useMemo(() => {
    const now = Date.now();
    const present = servers.filter((s) => s.present);
    return {
      servers: present.length,
      members: present.reduce((sum, s) => sum + s.memberCount, 0),
      joined7d: present.filter((s) => s.joinedAt && now - Date.parse(s.joinedAt) < 7 * DAY_MS).length,
      left30d: servers.filter((s) => !s.present && s.leftAt && now - Date.parse(s.leftAt) < 30 * DAY_MS).length,
    };
  }, [servers]);

  const query = search.trim().toLowerCase();
  const visible = useMemo(() => {
    const list = servers.filter(
      (s) =>
        (showLeft || s.present) &&
        (langFilter === "all" || s.language === langFilter) &&
        (!query || s.name.toLowerCase().includes(query) || s.id.includes(query))
    );
    if (sort === "joined") {
      return [...list].sort((x, y) => (Date.parse(y.joinedAt ?? "") || 0) - (Date.parse(x.joinedAt ?? "") || 0));
    }
    return list;
  }, [servers, showLeft, query, langFilter, sort]);

  const blacklist = async (server: BotServer) => {
    if (!window.confirm(a.blacklistConfirm(server.name))) return;
    const res = await sendJson("/api/owner/blacklist", "POST", { type: "guild", targetId: server.id, reason: "" });
    if (!res?.ok) {
      toast.error(m.error);
      return;
    }
    const json = (await res.json()) as { left: boolean | null };
    toast.success(json.left ? a.blacklisted : a.blacklistedNotLeft);
    void fetchData();
  };

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" }) : "-";

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      toast.success(t.copied);
    } catch {
      toast.error(m.error);
    }
  };

  // Po wszystkich hookach - inaczej liczba hooków zmienia się między renderami.
  if (status !== "loading" && !isOwner) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <p className="text-4xl">🔒</p>
        <h2 className="text-xl font-semibold">{m.noAccess}</h2>
        <p className="text-sm text-muted-foreground">{m.ownerOnlyText}</p>
      </div>
    );
  }

  if (loading || status === "loading") {
    return (
      <div className="w-full space-y-5">
        <div className="space-y-3 pb-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-[420px] max-w-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md bg-dark-800" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-md bg-dark-800" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title={m.loadErrorGeneric} message={error} onRetry={() => window.location.reload()} />;
  }

  const statCards = [
    { value: stats.servers, label: t.servers, color: "#fff" },
    { value: stats.members.toLocaleString(locale), label: t.members, color: "#93c5fd" },
    { value: stats.joined7d, label: t.joined7d, color: "#86efac" },
    { value: stats.left30d, label: t.left30d, color: "#fca5a5" },
  ];

  return (
    <div className="min-h-full pb-32">
      <div className="w-full space-y-5">
        <SlideIn delay={0}>
          <header className="flex flex-col gap-4 pb-2 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2">
              <h1 className="flex items-center gap-2 text-2xl font-semibold text-white">
                <Server className="h-6 w-6 text-[#818cf8]" />
                {t.title}
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-[#969db0]">{t.subtitle}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-400">
              <Lock className="h-3.5 w-3.5" />
              {m.ownerOnlyBadge}
            </span>
          </header>
        </SlideIn>

        <SlideIn delay={50}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statCards.map((card) => (
              <div key={card.label} className="rounded-[10px] px-4 py-3.5" style={{ background: "#1F2129" }}>
                <p className="text-2xl font-extrabold" style={{ color: card.color }}>
                  {card.value}
                </p>
                <p className="text-[11px] text-[#8d94a8]">{card.label}</p>
              </div>
            ))}
          </div>
        </SlideIn>

        <SlideIn delay={90}>
          <div className="rounded-md bg-dark-800 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d94a8]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className={cn(inputClass, "h-10 pl-9")}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value === "pl" || e.target.value === "en" ? e.target.value : "all")}
                  className="h-9 rounded-md border border-[#3f4455] bg-dark-900 px-2 text-xs text-white/90"
                >
                  <option value="all">{a.filterAll}</option>
                  <option value="pl">{a.filterPl}</option>
                  <option value="en">{a.filterEn}</option>
                </select>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value === "joined" ? "joined" : "members")}
                  className="h-9 rounded-md border border-[#3f4455] bg-dark-900 px-2 text-xs text-white/90"
                >
                  <option value="members">{a.sortMembers}</option>
                  <option value="joined">{a.sortJoined}</option>
                </select>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#c4cad8]">
                  <Switch checked={showLeft} onCheckedChange={setShowLeft} />
                  {t.showLeft}
                </label>
              </div>
            </div>

            {visible.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#8d94a8]">{query ? t.notFound(search) : t.empty}</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-[#5f6b85]">
                      <th className="px-2 pb-2 font-semibold">{t.colServer}</th>
                      <th className="px-2 pb-2 text-right font-semibold">{t.colMembers}</th>
                      <th className="px-2 pb-2 font-semibold">{t.colLanguage}</th>
                      <th className="px-2 pb-2 font-semibold">{t.colJoined}</th>
                      <th className="w-20 px-2 pb-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((s) => {
                      const icon = iconUrl(s);
                      return (
                        <tr key={s.id} className={cn("border-t border-[#23252f]", !s.present && "opacity-50")}>
                          <td className="px-2 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {icon ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={icon} alt="" className="h-8 w-8 shrink-0 rounded-full" />
                              ) : (
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2f3341] text-xs font-bold text-[#c4cad8]">
                                  {s.name.charAt(0).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-medium text-white/90">{s.name}</p>
                                <p className="font-mono text-[11px] text-[#6f7690]">
                                  {s.id}
                                  {s.ownerId ? ` · ${a.owner}: ${s.ownerId}` : ""}
                                  {!s.present ? ` · ${t.left} ${formatDate(s.leftAt)}` : ""}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-[#c4cad8]">{s.memberCount.toLocaleString(locale)}</td>
                          <td className="px-2 py-2.5 text-[#c4cad8]">
                            {/* Obrazki zamiast emoji flag - Windows nie rysuje flag z emoji (pokazuje same litery). */}
                            <span className="flex items-center gap-2">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={s.language === "en" ? "/flags/us.svg" : "/flags/pl.svg"} alt="" className="h-3.5 w-5 rounded-[2px] object-cover" />
                              {s.language === "en" ? "EN" : "PL"}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-[#c4cad8]">{formatDate(s.joinedAt)}</td>
                          <td className="flex gap-1 px-2 py-2.5">
                            {s.present ? (
                              <button
                                type="button"
                                onClick={() => void blacklist(s)}
                                className="rounded-md p-1.5 text-[#8d94a8] transition-colors hover:text-red-400"
                                aria-label={a.blacklist}
                                title={a.blacklist}
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => copyId(s.id)}
                              className="rounded-md p-1.5 text-[#8d94a8] transition-colors hover:text-white"
                              aria-label={t.copyId}
                              title={t.copyId}
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {syncedAt ? (
              <p className="mt-3 text-[11px] text-[#6f7690]">
                {t.syncedAt(new Date(syncedAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }))}
              </p>
            ) : null}
          </div>
        </SlideIn>
      </div>
    </div>
  );
}
