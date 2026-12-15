"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import { LoadError, LoadingBlock, PageHeader, Panel, StatCard, timeAgo, useOwnerData } from "@/components/admin/hq";

interface Results {
  total: number;
  voters: { nick: string; userId: string; updatedAt: string }[];
  categories: { id: string; title: string; emoji: string; results: { label: string; count: number }[] }[];
  quotes: { text: string; count: number }[];
}

/** Wyniki GameZone Awards (tylko właściciel). Odpowiedzi zgrupowane bez względu na wielkość liter i „@”. */
export default function AdminAwardsPage() {
  const t = useMessages(adminMessages);
  const { data, error, loading, reload } = useOwnerData<Results>("/api/owner/awards", t.loadError);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  if (loading) return <LoadingBlock />;
  if (error || !data) return <LoadError message={error ?? t.loadError} t={t} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="GameZone Awards 2026"
        subtitle="Wyniki głosowania na deezy.cc/awards. Widzisz je tylko Ty - członkowie widzą wyłącznie swój głos."
        actions={
          <a href="/awards" target="_blank" className="flex items-center gap-1.5 text-sm text-[#93c5fd] hover:underline">
            Otwórz stronę głosowania <ExternalLink className="h-3.5 w-3.5" />
          </a>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard value={data.total} label="oddanych głosów" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.categories.map((c) => {
          const max = Math.max(1, ...c.results.map((r) => r.count));
          return (
            <Panel key={c.id} title={`${c.emoji} ${c.title}`}>
              {c.results.length === 0 ? (
                <p className="text-sm text-[#8d94a8]">Brak głosów.</p>
              ) : (
                <ul className="space-y-2">
                  {(expanded[c.id] ? c.results : c.results.slice(0, 8)).map((r, i) => (
                    <li key={r.label} className="text-sm">
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-white/90">
                          {i === 0 ? "🥇 " : i === 1 ? "🥈 " : i === 2 ? "🥉 " : ""}
                          {r.label}
                        </span>
                        <span className="tabular-nums text-[#8d94a8]">{r.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-[#23252f]">
                        <div className="h-1.5 rounded-full bg-[#818cf8]" style={{ width: `${(r.count / max) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {c.results.length > 8 ? (
                <button
                  type="button"
                  onClick={() => setExpanded((e) => ({ ...e, [c.id]: !e[c.id] }))}
                  className="mt-3 text-xs font-medium text-[#93c5fd] hover:underline"
                >
                  {expanded[c.id] ? "Pokaż mniej" : `Pokaż wszystkie (${c.results.length})`}
                </button>
              ) : null}
            </Panel>
          );
        })}
      </div>

      <Panel title="💬 Cytaty roku">
        <ul className="space-y-2">
          {data.quotes.map((q) => (
            <li key={q.text} className="flex gap-3 text-sm">
              <span className="w-8 shrink-0 text-right font-bold tabular-nums text-[#fca5a5]">{q.count}</span>
              <span className="text-white/85">{q.text}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Głosujący">
        {data.voters.length === 0 ? (
          <p className="text-sm text-[#8d94a8]">Nikt jeszcze nie zagłosował.</p>
        ) : (
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {data.voters.map((v) => (
              <li key={v.userId} className="flex justify-between gap-2 text-white/85">
                <span className="truncate">{v.nick}</span>
                <span className="shrink-0 text-[11px] text-[#6f7690]">{timeAgo(v.updatedAt, t)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
