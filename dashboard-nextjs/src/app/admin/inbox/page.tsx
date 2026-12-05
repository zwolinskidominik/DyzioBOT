"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Ban, CheckCircle2, Copy, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { notifyNotificationsChanged } from "@/lib/notificationEvents";
import { cn } from "@/lib/utils";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import { helpMessages } from "@/i18n/messages/help";
import { LoadError, LoadingBlock, PageHeader, sendJson, timeAgo, useOwnerData, type AdminText } from "@/components/admin/hq";

type Status = "new" | "open" | "resolved";
type Category = "bug" | "suggestion" | "question" | "abuse" | "privacy";
const FILTERS = ["active", "new", "open", "resolved", "all"] as const;
const CATEGORIES: Category[] = ["bug", "suggestion", "question", "abuse", "privacy"];
const STATUS_COLOR: Record<Status, string> = { new: "#fcd34d", open: "#93c5fd", resolved: "#86efac" };

interface Summary {
  id: string;
  category: Category;
  status: Status;
  source: "web" | "discord";
  userId: string;
  username: string;
  guildId: string | null;
  preview: string;
  lastAuthor: "user" | "owner";
  unreadForOwner: boolean;
  updatedAt: string;
}

interface Thread extends Summary {
  messages: { author: "user" | "owner"; text: string; at: string }[];
  ownerNote: string;
}

function ThreadView({ id, t, onChanged }: { id: string; t: AdminText; onChanged: () => void }) {
  const c = useMessages(helpMessages).categories;
  const [thread, setThread] = useState<Thread | null>(null);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetchWithAuth(`/api/owner/inbox/${id}`).catch(() => null);
    if (!res?.ok) {
      setThread(null);
      return;
    }
    const json = (await res.json()) as { thread: Thread };
    setThread(json.thread);
    setNote(json.thread.ownerNote);
    onChanged();
    notifyNotificationsChanged();
  }, [id, onChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!thread) return <p className="p-6 text-sm text-[#8d94a8]">{t.inbox.pick}</p>;

  const sendReply = async () => {
    setBusy(true);
    const res = await sendJson(`/api/owner/inbox/${id}/reply`, "POST", { text: reply });
    setBusy(false);
    if (!res?.ok) return void toast.error(t.error);
    const json = (await res.json()) as { dmDelivered: boolean };
    if (json.dmDelivered) toast.success(t.inbox.sent);
    else toast.warning(t.inbox.sentNoDm);
    setReply("");
    void load();
  };

  const patch = async (body: { status?: Status; ownerNote?: string }) => {
    const res = await sendJson(`/api/owner/inbox/${id}`, "PATCH", body);
    if (!res?.ok) return void toast.error(t.error);
    toast.success(t.saved);
    void load();
  };

  const blockUser = async () => {
    if (!window.confirm(t.inbox.blockUserConfirm)) return;
    const res = await sendJson("/api/owner/blacklist", "POST", { type: "user", targetId: thread.userId, reason: `feedback ${id}` });
    if (res?.ok) toast.success(t.saved);
    else toast.error(t.error);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#23252f] p-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">
            {c[thread.category]} · {thread.username}
          </p>
          <p className="font-mono text-[11px] text-[#6f7690]">
            {thread.userId} · {t.inbox.source[thread.source]}
            {thread.guildId ? ` · ${t.inbox.server}: ${thread.guildId}` : ""}
          </p>
        </div>
        <button
          type="button"
          title={t.inbox.copyUserId}
          aria-label={t.inbox.copyUserId}
          onClick={() => void navigator.clipboard.writeText(thread.userId).then(() => toast.success(t.saved))}
          className="rounded-md p-1.5 text-[#8d94a8] hover:text-white"
        >
          <Copy className="h-4 w-4" />
        </button>
        <button type="button" title={t.inbox.blockUser} aria-label={t.inbox.blockUser} onClick={() => void blockUser()} className="rounded-md p-1.5 text-[#8d94a8] hover:text-red-400">
          <Ban className="h-4 w-4" />
        </button>
        {thread.status === "resolved" ? (
          <Button size="sm" variant="outline" onClick={() => void patch({ status: "open" })}>
            <RotateCcw className="mr-1.5 h-4 w-4" />
            {t.inbox.reopen}
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => void patch({ status: "resolved" })}>
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
            {t.inbox.markResolved}
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {thread.messages.map((m, i) => (
          <div key={i} className={cn("max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm", m.author === "owner" ? "ml-auto bg-[#3b4aa8] text-white" : "bg-dark-900 text-white/90")}>
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            <p className="mt-1 text-[10px] opacity-60">
              {m.author === "owner" ? t.inbox.you : thread.username} · {timeAgo(m.at, t)}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-3 border-t border-[#23252f] p-4">
        <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t.inbox.replyPlaceholder} maxLength={2000} rows={3} />
        <div className="flex justify-end">
          <Button onClick={() => void sendReply()} disabled={busy || !reply.trim()}>
            <Send className="mr-1.5 h-4 w-4" />
            {t.inbox.send}
          </Button>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-[#8d94a8]">{t.inbox.note}</summary>
          <Textarea className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={2} />
          <Button size="sm" variant="outline" className="mt-2" onClick={() => void patch({ ownerNote: note })}>
            {t.inbox.saveNote}
          </Button>
        </details>
      </div>
    </div>
  );
}

function InboxContent() {
  const t = useMessages(adminMessages);
  const c = useMessages(helpMessages).categories;
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get("thread");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("active");
  const [category, setCategory] = useState<Category | "">("");
  const url = `/api/owner/inbox?status=${filter}${category ? `&category=${category}` : ""}`;
  const { data, error, loading, reload } = useOwnerData<{ threads: Summary[] }>(url, t.loadError);

  if (loading) return <LoadingBlock />;
  if (error || !data) return <LoadError message={error ?? t.loadError} t={t} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <PageHeader title={t.inbox.title} subtitle={t.inbox.subtitle} />
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn("rounded-full px-3 py-1 text-xs font-medium", filter === f ? "bg-[#3b4aa8] text-white" : "bg-dark-800 text-[#9aa2b8] hover:text-white")}
          >
            {t.inbox.filters[f]}
          </button>
        ))}
        <select
          value={category}
          onChange={(e) => {
            const v = e.target.value;
            setCategory(CATEGORIES.find((x) => x === v) ?? "");
          }}
          className="ml-auto h-8 rounded-md border border-[#3f4455] bg-dark-900 px-2 text-xs text-white/90"
        >
          <option value="">{t.inbox.allCategories}</option>
          {CATEGORIES.map((k) => (
            <option key={k} value={k}>
              {c[k]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid min-h-[560px] gap-0 overflow-hidden rounded-md bg-dark-800 lg:grid-cols-[360px_1fr]">
        <ul className="max-h-[70vh] overflow-y-auto border-b border-[#23252f] lg:border-b-0 lg:border-r">
          {data.threads.length === 0 ? <li className="p-6 text-sm text-[#8d94a8]">{t.inbox.empty}</li> : null}
          {data.threads.map((th) => (
            <li key={th.id}>
              <button
                type="button"
                onClick={() => router.replace(`/admin/inbox?thread=${th.id}`)}
                className={cn("w-full border-b border-[#23252f] px-4 py-3 text-left transition-colors hover:bg-dark-700", selected === th.id && "bg-dark-700")}
              >
                <div className="flex items-center gap-2">
                  {th.unreadForOwner ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#fcd34d]" /> : null}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{th.username}</span>
                  <span className="shrink-0 text-[10px] font-semibold uppercase" style={{ color: STATUS_COLOR[th.status] }}>
                    {t.inbox.status[th.status]}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#8d94a8]">
                  {c[th.category]} · {t.inbox.source[th.source]} · {timeAgo(th.updatedAt, t)}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-[#c4cad8]">
                  {th.lastAuthor === "owner" ? `${t.inbox.you}: ` : ""}
                  {th.preview}
                </p>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-h-[400px]">
          {selected ? <ThreadView key={selected} id={selected} t={t} onChanged={reload} /> : <p className="p-6 text-sm text-[#8d94a8]">{t.inbox.pick}</p>}
        </div>
      </div>
    </div>
  );
}

export default function AdminInboxPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <InboxContent />
    </Suspense>
  );
}
