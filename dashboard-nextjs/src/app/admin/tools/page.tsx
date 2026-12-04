"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { OWNER_GUILD_IDS } from "@/lib/owner";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import { LoadError, LoadingBlock, PageHeader, Panel, sendJson, timeAgo, useOwnerData } from "@/components/admin/hq";

type BlacklistType = "guild" | "user";
interface Entry {
  type: BlacklistType;
  targetId: string;
  reason: string;
  name: string | null;
  createdAt: string | null;
}

/** Globalne pule są edytowane w modułach panelu - tam muszą mieć kontekst serwera właściciela. */
const POOLS = ["wordle", "hangman", "qotd", "fortunes"] as const;

function Maintenance() {
  const t = useMessages(adminMessages);
  const { data, reload } = useOwnerData<{ enabled: boolean; message: string }>("/api/owner/maintenance", t.loadError);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!data) return;
    setEnabled(data.enabled);
    setMessage(data.message);
  }, [data]);

  const save = async () => {
    const res = await sendJson("/api/owner/maintenance", "PUT", { enabled, message });
    if (res?.ok) toast.success(t.saved);
    else toast.error(t.error);
    void reload();
  };

  return (
    <Panel title={t.tools.maintenanceTitle}>
      <p className="mb-3 text-xs text-[#8d94a8]">{t.tools.maintenanceHint}</p>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-white/90">
        <Switch checked={enabled} onCheckedChange={setEnabled} />
        {t.tools.maintenanceOn}
      </label>
      <Input className="mt-3" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.tools.maintenanceMessage} maxLength={300} />
      <Button className="mt-3" onClick={() => void save()}>
        {t.tools.save}
      </Button>
    </Panel>
  );
}

export default function AdminToolsPage() {
  const t = useMessages(adminMessages);
  const tt = t.tools;
  const { data, error, loading, reload } = useOwnerData<{ entries: Entry[] }>("/api/owner/blacklist", t.loadError);
  const [type, setType] = useState<BlacklistType>("user");
  const [targetId, setTargetId] = useState("");
  const [reason, setReason] = useState("");
  const homeGuild = OWNER_GUILD_IDS[0];

  if (loading) return <LoadingBlock />;
  if (error || !data) return <LoadError message={error ?? t.loadError} t={t} onRetry={reload} />;

  const add = async () => {
    const res = await sendJson("/api/owner/blacklist", "POST", { type, targetId: targetId.trim(), reason });
    if (!res?.ok) return void toast.error(t.error);
    toast.success(t.saved);
    setTargetId("");
    setReason("");
    void reload();
  };

  const remove = async (entry: Entry) => {
    const res = await sendJson("/api/owner/blacklist", "DELETE", { type: entry.type, targetId: entry.targetId });
    if (!res?.ok) return void toast.error(t.error);
    void reload();
  };

  return (
    <div className="space-y-5">
      <PageHeader title={tt.title} subtitle={tt.subtitle} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={tt.poolsTitle}>
          <p className="mb-3 text-xs text-[#8d94a8]">{tt.poolsHint}</p>
          <div className="grid grid-cols-2 gap-2">
            {POOLS.map((p) => (
              <Link
                key={p}
                href={`/${homeGuild}/${p}`}
                className="flex items-center justify-between rounded-md bg-dark-900 px-3 py-2.5 text-sm text-white/90 transition-colors hover:bg-dark-700"
              >
                {tt.pools[p]}
                <ExternalLink className="h-3.5 w-3.5 text-[#6f7690]" />
              </Link>
            ))}
          </div>
        </Panel>
        <Maintenance />
      </div>

      <Panel title={tt.blacklistTitle}>
        <p className="mb-3 text-xs text-[#8d94a8]">{tt.blacklistHint}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={type}
            onChange={(e) => setType(e.target.value === "guild" ? "guild" : "user")}
            className="h-10 rounded-md border border-[#3f4455] bg-dark-900 px-2 text-sm text-white/90"
          >
            <option value="user">{tt.type.user}</option>
            <option value="guild">{tt.type.guild}</option>
          </select>
          <Input value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder={tt.targetId} className="sm:w-56" inputMode="numeric" />
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tt.reason} maxLength={300} />
          <Button onClick={() => void add()} disabled={!/^\d{17,20}$/.test(targetId.trim())}>
            {tt.add}
          </Button>
        </div>
        {data.entries.length === 0 ? (
          <p className="mt-4 text-sm text-[#8d94a8]">{tt.emptyBlacklist}</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#23252f]">
            {data.entries.map((e) => (
              <li key={`${e.type}:${e.targetId}`} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="w-24 shrink-0 text-[11px] font-semibold uppercase text-[#8d94a8]">{tt.type[e.type]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-white/90">{e.name ?? e.targetId}</p>
                  <p className="truncate text-[11px] text-[#6f7690]">
                    {e.name ? `${e.targetId} · ` : ""}
                    {e.reason || "-"} · {timeAgo(e.createdAt, t)}
                  </p>
                </div>
                <button type="button" onClick={() => void remove(e)} className="rounded-md p-1.5 text-[#8d94a8] hover:text-red-400" aria-label={tt.remove} title={tt.remove}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
