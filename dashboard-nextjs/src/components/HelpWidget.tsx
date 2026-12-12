"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Send, X } from "lucide-react";
import { ChatBubbleIcon } from "@/components/ChatBubbleIcon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { OPEN_HELP_EVENT, notifyNotificationsChanged } from "@/lib/notificationEvents";
import { cn } from "@/lib/utils";
import { useMessages } from "@/i18n/LanguageProvider";
import { helpMessages } from "@/i18n/messages/help";

type Category = "bug" | "suggestion" | "question" | "abuse" | "privacy";
const CATEGORIES: Category[] = ["bug", "suggestion", "question", "abuse", "privacy"];
const MIN_LENGTH = 10;
const MAX_LENGTH = 2000;
/** Strony bez widżetu: logowanie, dokumenty prawne i sam Deezy HQ. */
const HIDDEN_PREFIXES = ["/login", "/privacy", "/terms", "/admin", "/gz", "/awards"];
/** Animacja: okrągły przycisk → pigułka z napisem (hover) → okienko (klik), jeden element zmieniający kształt. */
const BUTTON_SIZE = 52;
const MORPH_MS = 380;
/** Najechanie: pigułka rozwija się wolniej i miękko, napis dojeżdża do ikony. */
const HOVER_MS = 520;
/** Rogi rozwiniętej pigułki: koło (26) płynnie przechodzi w zaokrąglony prostokąt. */
const HOVER_RADIUS = 14;
const HOVER_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const OPEN_WIDTH = "min(380px, calc(100vw - 40px))";
const OPEN_HEIGHT = "min(600px, calc(100dvh - 100px))";

interface Thread {
  id: string;
  category: Category;
  status: "new" | "open" | "resolved";
  unreadForUser: boolean;
  updatedAt: string;
  messages: { author: "user" | "owner"; text: string; at: string }[];
}

async function postJson(url: string, method: "POST" | "PATCH", body?: unknown): Promise<Response | null> {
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

/**
 * Widżet „Pomoc” (prawy dolny róg) dla zalogowanych. Zgłoszenie trafia do Deezy HQ, odpowiedź zespołu
 * wraca tutaj i jako DM od bota. Tekst renderowany jako zwykły tekst (React escapuje), bez HTML.
 */
export function HelpWidget() {
  const { status } = useSession();
  const pathname = usePathname() ?? "";
  const t = useMessages(helpMessages);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"list" | "new" | string>("new");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [unread, setUnread] = useState(0);
  const [category, setCategory] = useState<Category>("question");
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [labelWidth, setLabelWidth] = useState(56);
  const labelRef = useRef<HTMLSpanElement>(null);

  // Na stronach bez widżetu (np. Deezy HQ) dzwonek może go otworzyć na żądanie.
  const [forced, setForced] = useState(false);
  // Zamknięcie; widżet otwarty na żądanie znika dopiero po animacji zwijania.
  const closeWidget = useCallback(() => {
    setOpen(false);
    window.setTimeout(() => setForced(false), 450);
  }, []);
  const hidden = status !== "authenticated" || (!forced && HIDDEN_PREFIXES.some((p) => pathname.startsWith(p)));

  const load = useCallback(async () => {
    const res = await fetchWithAuth("/api/feedback").catch(() => null);
    if (!res?.ok) return [];
    const json = (await res.json()) as { threads: Thread[]; unread: number };
    setThreads(json.threads);
    setUnread(json.unread);
    return json.threads;
  }, []);

  useEffect(() => {
    if (!hidden) void load();
  }, [hidden, load]);

  // Dzwonek w górnym pasku otwiera widżet na liście zgłoszeń.
  useEffect(() => {
    // Kliknięcie powiadomienia: otwórz widżet od razu na wątku z nową odpowiedzią (albo na liście).
    const onOpen = () => {
      setForced(true);
      setOpen(true);
      setView("list");
      void load().then((list) => {
        const fresh = list.find((th) => th.unreadForUser);
        if (!fresh) return;
        setView(fresh.id);
        void postJson(`/api/feedback/${fresh.id}`, "PATCH")
          .then(() => load())
          .then(() => notifyNotificationsChanged());
      });
    };
    window.addEventListener(OPEN_HELP_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_HELP_EVENT, onOpen);
  }, [load]);

  // Szerokość napisu „Pomoc”/„Help” - pigułka rozszerza się dokładnie o tyle.
  useEffect(() => {
    if (labelRef.current) setLabelWidth(labelRef.current.offsetWidth);
  }, [t.button, hidden]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWidget();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (hidden) return null;

  const fail = (res: Response | null) => toast.error(res?.status === 429 ? t.rateLimited : t.error);

  const create = async () => {
    if (text.trim().length < MIN_LENGTH) return void toast.error(t.tooShort(MIN_LENGTH));
    setBusy(true);
    const res = await postJson("/api/feedback", "POST", { category, text });
    setBusy(false);
    if (!res?.ok) return fail(res);
    toast.success(t.sent);
    setText("");
    await load();
    setView("list");
  };

  const sendReply = async (id: string) => {
    setBusy(true);
    const res = await postJson(`/api/feedback/${id}`, "POST", { text: reply });
    setBusy(false);
    if (!res?.ok) return fail(res);
    setReply("");
    void load();
  };

  const openThread = (th: Thread) => {
    setView(th.id);
    if (th.unreadForUser) {
      void postJson(`/api/feedback/${th.id}`, "PATCH")
        .then(() => load())
        .then(() => notifyNotificationsChanged());
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) setView(threads.length ? "list" : "new");
  };

  const current = threads.find((th) => th.id === view);

  const easing = "cubic-bezier(0.32, 0.72, 0, 1)";
  const containerStyle: CSSProperties = {
    width: open ? OPEN_WIDTH : hovered ? `${BUTTON_SIZE + labelWidth + 8}px` : `${BUTTON_SIZE}px`,
    height: open ? OPEN_HEIGHT : `${BUTTON_SIZE}px`,
    borderRadius: open ? 16 : hovered ? HOVER_RADIUS : BUTTON_SIZE / 2,
    backgroundColor: open ? "#1F2129" : "#5865f2",
    boxShadow: open ? "0 0 0 1px #2f3341, 0 24px 60px rgba(0,0,0,0.55)" : "0 8px 24px rgba(88,101,242,0.35)",
    // Szerokość zmienia się też przy najechaniu - wtedy wolniej i miękko; przy otwieraniu okienka szybciej.
    // Jedna bryła: szerokość i rogi tego samego elementu animują się razem (bez scaleX - nie rozciąga ikony).
    // Prawa krawędź zakotwiczona (right-5), więc rośnie tylko w lewo. Przerwane przejście CSS
    // wraca płynnie od bieżącej wartości.
    transition: open
      ? `width ${MORPH_MS}ms ${easing}, height ${MORPH_MS}ms ${easing}, border-radius ${MORPH_MS}ms ${easing}, background-color 220ms ease, box-shadow ${MORPH_MS}ms ease`
      : `width ${HOVER_MS}ms ${HOVER_EASING}, height ${MORPH_MS}ms ${easing}, border-radius ${HOVER_MS}ms ${HOVER_EASING}, background-color 220ms ease, box-shadow ${MORPH_MS}ms ease`,
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] overflow-hidden"
      style={containerStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Przycisk (stan zwinięty). Ikona stoi w miejscu, napis wysuwa się w lewo po najechaniu. */}
      <button
        type="button"
        onClick={toggle}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        aria-label={t.button}
        aria-expanded={open}
        className="absolute bottom-0 right-0 flex h-[52px] w-full flex-row-reverse items-center text-white"
        style={{ opacity: open ? 0 : 1, pointerEvents: open ? "none" : "auto", transition: `opacity ${open ? 120 : 200}ms ease ${open ? 0 : 140}ms` }}
        tabIndex={open ? -1 : 0}
      >
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center">
          <ChatBubbleIcon className="h-[26px] w-[26px] text-white" dotColor="#5865f2" />
        </span>
        <span
          ref={labelRef}
          className="whitespace-nowrap pl-4 text-sm font-semibold"
          style={{
            opacity: hovered && !open ? 1 : 0,
            transform: hovered && !open ? "translateX(0)" : "translateX(10px)",
            transition: `opacity ${hovered ? 260 : 140}ms ease ${hovered ? 90 : 0}ms, transform ${HOVER_MS}ms ${HOVER_EASING}`,
          }}
        >
          {t.button}
        </span>
        {unread && !open ? <span className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-[#5865f2] bg-red-500" /> : null}
      </button>

      {/* Okienko (stan rozwinięty) - zakotwiczone w prawym dolnym rogu, więc „wyrasta” z przycisku. */}
      <div
        inert={!open}
        className="absolute bottom-0 right-0 flex flex-col"
        style={{
          width: OPEN_WIDTH,
          height: OPEN_HEIGHT,
          opacity: open ? 1 : 0,
          transform: open ? "translateY(0)" : "translateY(6px)",
          transition: `opacity ${open ? 220 : 120}ms ease ${open ? 160 : 0}ms, transform ${MORPH_MS}ms ${easing}`,
        }}
      >
          <div className="flex items-start gap-2 border-b border-[#23252f] p-4">
            {view !== "new" && view !== "list" ? (
              <button type="button" onClick={() => setView("list")} className="rounded p-1 text-[#8d94a8] hover:text-white" aria-label={t.back}>
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">{t.title}</p>
              <p className="text-xs text-[#8d94a8]">{t.subtitle}</p>
            </div>
            <button type="button" onClick={closeWidget} className="rounded p-1 text-[#8d94a8] hover:text-white" aria-label={t.close}>
              <X className="h-4 w-4" />
            </button>
          </div>

          {view === "new" || view === "list" ? (
            <div className="flex border-b border-[#23252f] text-sm">
              {(["new", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={cn("flex-1 py-2 font-medium", view === v ? "border-b-2 border-[#5865f2] text-white" : "text-[#8d94a8] hover:text-white")}
                >
                  {v === "new" ? t.newMessage : t.myMessages}
                  {v === "list" && unread ? <span className="ml-1.5 rounded-full bg-[#5865f2] px-1.5 text-[10px] text-white">{unread}</span> : null}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex-1 overflow-y-auto p-4">
            {view === "new" ? (
              <div className="flex h-full flex-col gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8d94a8]">{t.category}</p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={cn("rounded-full px-2.5 py-1 text-xs", category === c ? "bg-[#5865f2] text-white" : "bg-dark-900 text-[#c4cad8] hover:text-white")}
                    >
                      {t.categories[c]}
                    </button>
                  ))}
                </div>
                <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t.placeholder} rows={6} maxLength={MAX_LENGTH} className="min-h-[120px] flex-1 resize-none" />
                <Button className="w-full" onClick={() => void create()} disabled={busy || !text.trim()}>
                  <Send className="mr-1.5 h-4 w-4" />
                  {t.send}
                </Button>
              </div>
            ) : view === "list" ? (
              threads.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8d94a8]">{t.empty}</p>
              ) : (
                <ul className="space-y-2">
                  {threads.map((th) => (
                    <li key={th.id}>
                      <button type="button" onClick={() => openThread(th)} className="w-full rounded-md bg-dark-900 px-3 py-2.5 text-left hover:bg-dark-700">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-white/90">{t.categories[th.category]}</span>
                          <span className="text-[#8d94a8]">{t.status[th.status]}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-[#c4cad8]">{th.messages[th.messages.length - 1]?.text}</p>
                        {th.unreadForUser ? <p className="mt-1 text-[11px] font-semibold text-[#93c5fd]">● {t.newReply}</p> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : current ? (
              <div className="space-y-2.5">
                {current.messages.map((m, i) => (
                  <div key={i} className={cn("max-w-[88%] rounded-lg px-3 py-2 text-sm", m.author === "user" ? "ml-auto bg-[#3b4aa8] text-white" : "bg-dark-900 text-white/90")}>
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <p className="mt-1 text-[10px] opacity-60">{m.author === "user" ? t.you : t.team}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {current ? (
            <div className="flex gap-2 border-t border-[#23252f] p-3">
              <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t.reply} rows={2} maxLength={MAX_LENGTH} className="min-h-0 flex-1" />
              <Button size="icon" onClick={() => void sendReply(current.id)} disabled={busy || !reply.trim()} aria-label={t.send}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
      </div>
    </div>
  );
}
