"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import type { Widen } from "@/i18n/config";
import type { adminMessages } from "@/i18n/messages/admin";

export type AdminText = Widen<(typeof adminMessages)["pl"]>;

/** Pobranie danych z API właściciela; reload() odświeża bez migania szkieletu. */
export function useOwnerData<T>(url: string, errorText: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const res = await fetchWithAuth(url);
      if (!res.ok) throw new Error(errorText);
      setData((await res.json()) as T);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : errorText);
    } finally {
      setLoading(false);
    }
  }, [url, errorText]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

/** JSON do API z metodą; zwraca odpowiedź albo null przy błędzie sieci. */
export async function sendJson(url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<Response | null> {
  try {
    return await fetchWithAuth(url, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    return null;
  }
}

export function timeAgo(iso: string | Date | null | undefined, t: AdminText, now: number = Date.now()): string {
  if (!iso) return t.never;
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return t.ago.now;
  if (min < 60) return t.ago.minutes(min);
  const h = Math.floor(min / 60);
  if (h < 48) return t.ago.hours(h);
  return t.ago.days(Math.floor(h / 24));
}

export function formatDuration(ms: number): string {
  const min = Math.floor(ms / 60_000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle ? <p className="max-w-2xl text-sm leading-6 text-[#969db0]">{subtitle}</p> : null}
      </div>
      {actions}
    </header>
  );
}

export function Panel({ title, children, className, right }: { title?: string; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={cn("rounded-md bg-dark-800 p-5", className)}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#8d94a8]">{title}</h2>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ value, label, hint, color = "#fff" }: { value: ReactNode; label: string; hint?: string; color?: string }) {
  return (
    <div className="rounded-[10px] px-4 py-3.5" style={{ background: "#1F2129" }}>
      <p className="text-2xl font-extrabold tabular-nums" style={{ color }}>
        {value}
      </p>
      <p className="text-[11px] text-[#8d94a8]">{label}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-[#6f7690]">{hint}</p> : null}
    </div>
  );
}

export function StatusDot({ ok }: { ok: boolean | null }) {
  const color = ok === null ? "#6f7690" : ok ? "#22c55e" : "#ef4444";
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />;
}

export function LoadingBlock() {
  return (
    <div className="w-full space-y-5">
      <Skeleton className="h-7 w-48" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-md bg-dark-800" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-md bg-dark-800" />
    </div>
  );
}

export function LoadError({ message, t, onRetry }: { message: string; t: AdminText; onRetry: () => void }) {
  return <ErrorState title={t.loadError} message={message} onRetry={onRetry} />;
}

export interface DeployRun {
  id: number;
  title: string;
  sha: string;
  status: string;
  conclusion: string | null;
  createdAt: string;
  url: string;
}

export function DeployList({ runs, t, unavailable }: { runs: DeployRun[] | null; t: AdminText; unavailable: string }) {
  if (!runs) return <p className="text-sm text-[#8d94a8]">{unavailable}</p>;
  return (
    <ul className="space-y-2">
      {runs.map((r) => {
        const ok = r.status !== "completed" ? null : r.conclusion === "success";
        return (
          <li key={r.id} className="flex items-center gap-2.5 text-sm">
            <StatusDot ok={ok} />
            <a href={r.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-white/85 hover:underline">
              {r.title || r.sha}
            </a>
            <span className="shrink-0 font-mono text-[11px] text-[#6f7690]">{r.sha}</span>
            <span className="shrink-0 text-[11px] text-[#8d94a8]">{timeAgo(r.createdAt, t)}</span>
          </li>
        );
      })}
    </ul>
  );
}
