"use client";

import { useState } from "react";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import { DeployList, LoadError, LoadingBlock, PageHeader, Panel, StatusDot, timeAgo, useOwnerData, type DeployRun } from "@/components/admin/hq";

interface Health {
  errors: { fingerprint: string; message: string; stack: string | null; count: number; firstAt: string | null; lastAt: string | null }[];
  backup: { lastSuccessAt?: string | null; lastPullAt?: string | null; lastErrorAt?: string | null; problems?: string[]; checkedAt?: string } | null;
  services: { dashboard: "ok" | "down"; database: "ok" | "down"; bot: "ok" | "down"; redis: "ok" | "down" };
  deploys: DeployRun[] | null;
}

const SERVICES = ["dashboard", "database", "bot", "redis"] as const;

export default function AdminHealthPage() {
  const t = useMessages(adminMessages);
  const h = t.health;
  const { data, error, loading, reload } = useOwnerData<Health>("/api/owner/health", t.loadError);
  const [openStack, setOpenStack] = useState<string | null>(null);

  if (loading) return <LoadingBlock />;
  if (error || !data) return <LoadError message={error ?? t.loadError} t={t} onRetry={reload} />;

  const problems = data.backup?.problems ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title={h.title} subtitle={h.subtitle} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title={h.services}>
          <ul className="space-y-2.5 text-sm">
            {SERVICES.map((s) => (
              <li key={s} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-white/90">
                  <StatusDot ok={data.services[s] === "ok"} />
                  {h.service[s]}
                </span>
                <span className="text-[#8d94a8]">{data.services[s] === "ok" ? h.ok : h.down}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={h.backupTitle}>
          {data.backup ? (
            <dl className="space-y-2 text-sm">
              {(
                [
                  [h.lastSuccess, data.backup.lastSuccessAt],
                  [h.lastPull, data.backup.lastPullAt],
                  [h.lastError, data.backup.lastErrorAt],
                  [h.checkedAt, data.backup.checkedAt],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt className="text-[#8d94a8]">{label}</dt>
                  <dd className="text-white/85">{timeAgo(value, t)}</dd>
                </div>
              ))}
              {problems.length ? (
                <div className="pt-2">
                  <dt className="text-xs font-semibold text-red-400">{h.problems}</dt>
                  {problems.map((p) => (
                    <dd key={p} className="text-xs text-red-300">
                      - {p}
                    </dd>
                  ))}
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="text-sm text-[#8d94a8]">{t.overview.backupUnknown}</p>
          )}
        </Panel>

        <Panel title={h.deploysTitle}>
          <DeployList runs={data.deploys} t={t} unavailable={t.overview.deploysUnavailable} />
        </Panel>
      </div>

      <Panel title={h.errorsTitle}>
        {data.errors.length === 0 ? (
          <p className="text-sm text-[#8d94a8]">{h.noErrors}</p>
        ) : (
          <ul className="divide-y divide-[#23252f]">
            {data.errors.map((e) => (
              <li key={e.fingerprint} className="py-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0 rounded bg-red-500/15 px-1.5 py-0.5 text-xs font-bold tabular-nums text-red-300">{h.times(e.count)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-mono text-xs text-white/90">{e.message}</p>
                    <p className="mt-1 text-[11px] text-[#6f7690]">
                      {h.lastSeen}: {timeAgo(e.lastAt, t)} · {h.firstSeen}: {timeAgo(e.firstAt, t)}
                      {e.stack ? (
                        <button type="button" onClick={() => setOpenStack(openStack === e.fingerprint ? null : e.fingerprint)} className="ml-2 text-[#93c5fd] hover:underline">
                          {openStack === e.fingerprint ? h.hideStack : h.showStack}
                        </button>
                      ) : null}
                    </p>
                    {openStack === e.fingerprint && e.stack ? (
                      <pre className="mt-2 max-h-64 overflow-auto rounded bg-dark-900 p-3 text-[11px] text-[#c4cad8]">{e.stack}</pre>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
