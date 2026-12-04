"use client";

import Link from "next/link";
import { useLang, useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import {
  DeployList,
  LoadError,
  LoadingBlock,
  PageHeader,
  Panel,
  StatCard,
  StatusDot,
  formatDuration,
  timeAgo,
  useOwnerData,
  type AdminText,
  type DeployRun,
} from "@/components/admin/hq";

interface Stats {
  servers: number;
  members: number;
  chart: { day: string; joined: number; left: number }[];
  bot: { online: boolean; ping: number | null; startedAt: string | null; updatedAt: string | null };
  errors24h: { groups: number; events: number };
  backup: { lastSuccessAt?: string | null; problems?: string[]; checkedAt?: string } | null;
  deploys: DeployRun[] | null;
  topCommands: { command: string; count: number }[];
  inbox: { open: number; unread: number };
}

function JoinLeaveChart({ chart, t }: { chart: Stats["chart"]; t: AdminText }) {
  const max = Math.max(1, ...chart.map((c) => Math.max(c.joined, c.left)));
  const w = 100 / chart.length;
  return (
    <div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label={t.overview.chartTitle}>
        {chart.map((c, i) => {
          const jh = (c.joined / max) * 38;
          const lh = (c.left / max) * 38;
          return (
            <g key={c.day}>
              <title>{`${c.day}: +${c.joined} / -${c.left}`}</title>
              <rect x={i * w + w * 0.1} y={40 - jh} width={w * 0.38} height={jh} fill="#22c55e" rx={0.4} />
              <rect x={i * w + w * 0.52} y={40 - lh} width={w * 0.38} height={lh} fill="#ef4444" rx={0.4} />
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-[#6f7690]">
        <span>{chart[0]?.day.slice(5)}</span>
        <span className="flex gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#22c55e]" />
            {t.overview.joined} ({chart.reduce((s, c) => s + c.joined, 0)})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#ef4444]" />
            {t.overview.left} ({chart.reduce((s, c) => s + c.left, 0)})
          </span>
        </span>
        <span>{chart[chart.length - 1]?.day.slice(5)}</span>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const t = useMessages(adminMessages);
  const { lang } = useLang();
  const locale = lang === "pl" ? "pl-PL" : "en-US";
  const { data, error, loading, reload } = useOwnerData<Stats>("/api/owner/stats", t.loadError);

  if (loading) return <LoadingBlock />;
  if (error || !data) return <LoadError message={error ?? t.loadError} t={t} onRetry={reload} />;

  const o = t.overview;
  const backupOk = data.backup ? (data.backup.problems?.length ?? 0) === 0 : null;
  const maxUsage = Math.max(1, ...data.topCommands.map((c) => c.count));

  return (
    <div className="space-y-5">
      <PageHeader title={o.title} subtitle={o.subtitle} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard value={data.servers.toLocaleString(locale)} label={o.servers} />
        <StatCard value={data.members.toLocaleString(locale)} label={o.members} color="#93c5fd" />
        <Link href="/admin/inbox" className="block transition-opacity hover:opacity-85">
          <StatCard value={data.inbox.open} label={o.inboxOpen} hint={o.inboxUnread(data.inbox.unread)} color={data.inbox.unread ? "#fcd34d" : "#fff"} />
        </Link>
        <Link href="/admin/health" className="block transition-opacity hover:opacity-85">
          <StatCard value={data.errors24h.events} label={o.errors24h} hint={o.errorGroups(data.errors24h.groups)} color={data.errors24h.events ? "#fca5a5" : "#86efac"} />
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title={o.chartTitle} className="xl:col-span-2">
          <JoinLeaveChart chart={data.chart} t={t} />
        </Panel>

        <Panel title={o.botTitle}>
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-white">
                <StatusDot ok={data.bot.online} />
                {data.bot.online ? o.online : o.offline}
              </dt>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#8d94a8]">{o.ping}</dt>
              <dd className="tabular-nums text-white/85">{data.bot.ping !== null ? `${data.bot.ping} ms` : "-"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#8d94a8]">{o.uptime}</dt>
              <dd className="tabular-nums text-white/85">
                {data.bot.startedAt && data.bot.online ? formatDuration(Date.now() - new Date(data.bot.startedAt).getTime()) : "-"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#8d94a8]">{o.lastHeartbeat}</dt>
              <dd className="text-white/85">{timeAgo(data.bot.updatedAt, t)}</dd>
            </div>
          </dl>
          <div className="my-4 h-px bg-[#23252f]" />
          <p className="flex items-center gap-2 text-sm text-white">
            <StatusDot ok={backupOk} />
            {backupOk === null ? o.backupUnknown : backupOk ? o.backupOk : o.backupProblems}
          </p>
          {data.backup ? (
            <p className="mt-1 text-xs text-[#8d94a8]">
              {o.lastBackup}: {timeAgo(data.backup.lastSuccessAt, t)}
            </p>
          ) : null}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={o.topCommandsTitle}>
          {data.topCommands.length === 0 ? (
            <p className="text-sm text-[#8d94a8]">{o.noUsage}</p>
          ) : (
            <ul className="space-y-2">
              {data.topCommands.map((c) => (
                <li key={c.command} className="text-sm">
                  <div className="flex justify-between">
                    <span className="font-mono text-white/85">/{c.command}</span>
                    <span className="tabular-nums text-[#8d94a8]">{c.count.toLocaleString(locale)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-[#23252f]">
                    <div className="h-1.5 rounded-full bg-[#818cf8]" style={{ width: `${(c.count / maxUsage) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={o.deploysTitle}>
          <DeployList runs={data.deploys} t={t} unavailable={o.deploysUnavailable} />
        </Panel>
      </div>
    </div>
  );
}
