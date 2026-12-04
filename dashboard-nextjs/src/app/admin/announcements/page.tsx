"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DiscordMessagePreview } from "@/components/DiscordMessagePreview";
import EmbedColorPicker from "@/components/EmbedColorPicker";
import { cn } from "@/lib/utils";
import { useMessages } from "@/i18n/LanguageProvider";
import { adminMessages } from "@/i18n/messages/admin";
import { PageHeader, Panel, sendJson } from "@/components/admin/hq";

const TARGETS = ["changelog", "announcements"] as const;
const MESSAGE_MAX = 2000;
const EMBED_MAX = 4096;

/** Wzorzec changelogu z CLAUDE.md (PL nad EN, `** **` pod nagłówkiem). */
function changelogTemplate(now: Date): string {
  const date = `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}.${now.getFullYear()}`;
  return [
    `## 📝 Changelog | ${date}`,
    "** **",
    "🇵🇱 **Polski**",
    "",
    "✨ **Nowe**",
    "- ",
    "",
    "🐛 **Poprawione**",
    "- ",
    "",
    "🇬🇧 **English**",
    "",
    "✨ **New**",
    "- ",
    "",
    "🐛 **Fixed**",
    "- ",
  ].join("\n");
}

export default function AdminAnnouncementsPage() {
  const t = useMessages(adminMessages);
  const a = t.announcements;
  const [target, setTarget] = useState<(typeof TARGETS)[number]>("changelog");
  const [embed, setEmbed] = useState(false);
  const [color, setColor] = useState("#5865F2");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);

  const max = embed ? EMBED_MAX : MESSAGE_MAX;
  const tooLong = content.length > max;

  const send = async () => {
    if (!window.confirm(a.confirm(a.targets[target]))) return;
    setBusy(true);
    const res = await sendJson("/api/owner/announcements", "POST", { target, content, embed, color });
    setBusy(false);
    if (!res?.ok) return void toast.error(t.error);
    toast.success(a.sent);
    setContent("");
  };

  return (
    <div className="space-y-5">
      <PageHeader title={a.title} subtitle={a.subtitle} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#8d94a8]">{a.target}</p>
              <div className="flex gap-2">
                {TARGETS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTarget(k)}
                    className={cn("rounded-md px-3 py-1.5 text-sm font-medium", target === k ? "bg-[#3b4aa8] text-white" : "bg-dark-900 text-[#9aa2b8] hover:text-white")}
                  >
                    {a.targets[k]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#c4cad8]">
                <Switch checked={embed} onCheckedChange={setEmbed} />
                {a.embed}
              </label>
              {embed ? (
                <div className="flex items-center gap-2 text-sm text-[#c4cad8]">
                  {a.color}
                  <EmbedColorPicker value={color} onChange={setColor} />
                </div>
              ) : null}
            </div>
            <p className="text-[11px] text-[#6f7690]">{a.embedHint}</p>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8d94a8]">{a.content}</p>
                <button type="button" onClick={() => setContent(changelogTemplate(new Date()))} className="flex items-center gap-1 text-xs text-[#93c5fd] hover:underline">
                  <FileText className="h-3.5 w-3.5" />
                  {a.template}
                </button>
              </div>
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={16} className="font-mono text-[13px]" />
              <p className={cn("mt-1 text-right text-[11px]", tooLong ? "text-red-400" : "text-[#6f7690]")}>
                {tooLong ? a.tooLong(max) : a.chars(content.length, max)}
              </p>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => void send()} disabled={busy || !content.trim() || tooLong}>
                <Send className="mr-1.5 h-4 w-4" />
                {a.send}
              </Button>
            </div>
          </div>
        </Panel>
        <Panel title={a.preview}>
          <DiscordMessagePreview content={content || " "} {...(embed ? { embed: { color } } : {})} />
        </Panel>
      </div>
    </div>
  );
}
