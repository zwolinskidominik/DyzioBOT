"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { toast } from "sonner";
import { Check, Loader2, Lock, Send, Trophy } from "lucide-react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { AWARDS_ANSWER_MAX, AWARDS_CATEGORIES, AWARDS_DEADLINE, AWARDS_QUOTES } from "@/lib/awards";
import { cn } from "@/lib/utils";

interface AwardsState {
  open: boolean;
  deadline: string;
  suggestedNick: string;
  vote: { nick: string; answers: Record<string, string>; quotes: number[]; updatedAt: string } | null;
}

type Phase = "loading" | "not_member" | "error" | "ready";

const BLUE = "#3b82f6";
const RED = "#f43f5e";

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ background: "#060b1f" }}>
      <div className="absolute -left-40 -top-40 h-[620px] w-[620px] rounded-full opacity-40 blur-[120px]" style={{ background: BLUE }} />
      <div className="absolute -right-40 top-1/3 h-[520px] w-[520px] rounded-full opacity-25 blur-[130px]" style={{ background: RED }} />
      <div className="absolute bottom-[-200px] left-1/3 h-[480px] w-[480px] rounded-full opacity-20 blur-[120px]" style={{ background: BLUE }} />
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)", backgroundSize: "28px 28px" }}
      />
    </div>
  );
}

/** Baner z grafiki (public/awards/banner.png); bez pliku - napis w tym samym stylu. */
function Hero() {
  const [imgOk, setImgOk] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);
  // Błąd ładowania mógł nastąpić przed podpięciem onError (hydracja) - sprawdź stan obrazka.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setImgOk(false);
  }, []);
  return (
    <header className="relative overflow-hidden rounded-3xl" style={{ boxShadow: `0 0 0 1px rgba(255,255,255,0.08), 0 30px 80px rgba(59,130,246,0.25)` }}>
      {imgOk ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={imgRef} src="/awards/banner.png" alt="GameZone Awards 2026" className="block w-full" onError={() => setImgOk(false)} />
      ) : (
        <div className="flex aspect-[16/9] flex-col items-start justify-center overflow-visible px-8 sm:px-16 lg:px-24" style={{ background: "linear-gradient(135deg,#0a1230,#111a44)" }}>
          <p className="text-4xl font-black text-white sm:text-6xl lg:text-7xl">GameZone</p>
          <p
            className="pr-[0.18em] text-6xl font-black italic leading-[1.05] tracking-tight sm:text-8xl lg:text-9xl"
            style={{ background: `linear-gradient(180deg,#fff 0%,#c7d2fe 45%,${RED} 100%)`, WebkitBackgroundClip: "text", color: "transparent" }}
          >
            AWARDS
          </p>
          <p className="mt-2 text-3xl font-bold tracking-[0.6em] text-white sm:text-4xl lg:text-5xl">2026</p>
        </div>
      )}
    </header>
  );
}

function Countdown({ deadline }: { deadline: Date }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const diff = Math.max(0, deadline.getTime() - now);
  const parts = [
    { v: Math.floor(diff / 86_400_000), l: "dni" },
    { v: Math.floor((diff / 3_600_000) % 24), l: "godz." },
    { v: Math.floor((diff / 60_000) % 60), l: "min" },
    { v: Math.floor((diff / 1000) % 60), l: "sek" },
  ];
  return (
    <div className="flex gap-2">
      {parts.map((p) => (
        <div key={p.l} className="min-w-[64px] rounded-xl px-3 py-2 text-center" style={{ background: "rgba(255,255,255,0.06)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
          <p className="text-2xl font-extrabold tabular-nums text-white">{String(p.v).padStart(2, "0")}</p>
          <p className="text-[10px] uppercase tracking-widest text-[#93a4cf]">{p.l}</p>
        </div>
      ))}
    </div>
  );
}

function Glass({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cn("rounded-2xl p-5 backdrop-blur-md sm:p-6", className)}
      style={{ background: "rgba(13,20,48,0.72)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.07)" }}
    >
      {children}
    </section>
  );
}


interface MemberHit {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

/**
 * Pole odpowiedzi. W kategoriach o osobach podpowiada członków GameZone (wyszukiwanie po nicku).
 * Duo: podpowiedź dotyczy fragmentu po ostatnim „&” albo przecinku.
 */
function AnswerInput({ value, onChange, disabled, people, multi, games }: { value: string; onChange: (v: string) => void; disabled: boolean; people: boolean; multi: boolean; games?: boolean }) {
  const suggest = people || Boolean(games);
  const [hits, setHits] = useState<MemberHit[]>([]);
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const sep = multi ? Math.max(value.lastIndexOf("&"), value.lastIndexOf(",")) : -1;
  const term = (sep >= 0 ? value.slice(sep + 1) : value).trim();

  useEffect(() => {
    if (!suggest || !focus || term.length < (games ? 2 : 1)) {
      setHits([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      fetchWithAuth(`/api/awards/members?q=${encodeURIComponent(term)}${games ? "&type=game" : ""}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<{ members: MemberHit[] }>) : { members: [] }))
        .then((j) => {
          setHits(j.members);
          setActive(0);
        })
        .catch(() => undefined);
    }, 220);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [term, focus, suggest, games]);

  const pick = (m: MemberHit) => {
    const prefix = sep >= 0 ? `${value.slice(0, sep + 1).trimEnd()} ` : "";
    onChange(`${prefix}${m.name}`.slice(0, AWARDS_ANSWER_MAX));
    setHits([]);
  };

  const showList = focus && hits.length > 0;
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocus(true)}
        onBlur={() => window.setTimeout(() => setFocus(false), 150)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % hits.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + hits.length) % hits.length);
          } else if (e.key === "Enter" || e.key === "Tab") {
            const hit = hits[active];
            if (hit) {
              e.preventDefault();
              pick(hit);
            }
          } else if (e.key === "Escape") setHits([]);
        }}
        maxLength={AWARDS_ANSWER_MAX}
        disabled={disabled}
        autoComplete="off"
        placeholder={games ? "Zacznij wpisywać tytuł gry…" : people ? (multi ? "Wpisz nick, potem „&” i drugi nick…" : "Zacznij wpisywać nick…") : "Twój typ…"}
        className="h-11 w-full rounded-xl bg-[#0a1130] px-4 pr-10 text-white outline-none ring-1 ring-white/10 transition placeholder:text-[#5f6d96] focus:ring-2 focus:ring-[#3b82f6]"
      />
      {showList ? (
        <ul
          className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl py-1 backdrop-blur-xl"
          style={{ background: "rgba(10,17,48,0.97)", boxShadow: "0 0 0 1px rgba(255,255,255,0.1), 0 18px 40px rgba(0,0,0,0.55)" }}
        >
          {hits.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(m);
                }}
                onMouseEnter={() => setActive(i)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors"
                style={{ background: i === active ? "rgba(59,130,246,0.18)" : "transparent" }}
              >
                {m.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.avatar} alt="" className={games ? "h-9 w-[26px] rounded object-cover" : "h-7 w-7 rounded-full"} />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1e2a5a] text-xs font-bold">{m.name.charAt(0).toUpperCase()}</span>
                )}
                <span className="min-w-0 flex-1 truncate font-medium text-white">{m.name}</span>
                {m.username ? <span className="truncate text-xs text-[#7d8bb5]">@{m.username}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function AwardsPage() {
  const { data: session, status } = useSession();
  const [phase, setPhase] = useState<Phase>("loading");
  const [state, setState] = useState<AwardsState | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quotes, setQuotes] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") void signIn("discord", { callbackUrl: "/awards" });
    if (status !== "authenticated") return;
    fetchWithAuth("/api/awards")
      .then(async (res) => {
        if (res.status === 403) return setPhase("not_member");
        if (!res.ok) return setPhase("error");
        const json = (await res.json()) as AwardsState;
        setState(json);
        setAnswers(json.vote?.answers ?? {});
        setQuotes(json.vote?.quotes ?? []);
        setPhase("ready");
      })
      .catch(() => setPhase("error"));
  }, [status]);

  const filled = useMemo(() => AWARDS_CATEGORIES.filter((c) => answers[c.id]?.trim()).length + (quotes.length ? 1 : 0), [answers, quotes]);
  const total = AWARDS_CATEGORIES.length + 1;
  const open = state?.open ?? false;

  const save = async () => {
    setSaving(true);
    const res = await fetchWithAuth("/api/awards", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, quotes }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) return void toast.error(res?.status === 403 ? "Głosowanie jest już zamknięte." : "Nie udało się zapisać. Spróbuj ponownie.");
    toast.success(state?.vote ? "Głos zaktualizowany! 🏆" : "Głos oddany! Dzięki 🏆");
    setState((s) => (s ? { ...s, vote: { nick: s.suggestedNick, answers, quotes, updatedAt: new Date().toISOString() } } : s));
  };

  return (
    <div className="relative min-h-dvh text-white">
      <Backdrop />
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-40 pt-6 sm:pt-10">
        <Hero />

        {phase === "loading" || status !== "authenticated" ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#93a4cf]" />
          </div>
        ) : phase === "not_member" ? (
          <Glass className="text-center">
            <Lock className="mx-auto h-10 w-10 text-[#f43f5e]" />
            <h1 className="mt-3 text-xl font-bold">Tylko dla członków GameZone</h1>
            <p className="mt-2 text-sm text-[#b6c2e2]">Głosować mogą wyłącznie osoby z serwera GameZone. Zaloguj się kontem Discord, które jest na serwerze.</p>
          </Glass>
        ) : phase === "error" ? (
          <Glass className="text-center">
            <p className="text-sm text-[#b6c2e2]">Nie udało się wczytać głosowania. Odśwież stronę za chwilę.</p>
          </Glass>
        ) : (
          <>
            <Glass>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#93a4cf]">
                    <Trophy className="h-4 w-4 text-[#fbbf24]" /> Oficjalne głosowanie
                  </p>
                  <p className="text-sm text-[#b6c2e2]">{open ? "Do końca głosowania zostało:" : "Głosowanie zostało zakończone."}</p>
                </div>
                {open ? <Countdown deadline={AWARDS_DEADLINE} /> : null}
              </div>
              <div className="mt-5 space-y-3 text-sm leading-6 text-[#d5dcf0]">
                <p>
                  Rok 2026 powoli dobiega końca, więc czas na oficjalne podsumowanie wszystkiego, co działo się na naszym serwerze! Wybierzmy wspólnie osoby, które
                  najbardziej zapadły nam w pamięć, rozbawiły nas do łez albo po prostu tworzyły klimat tego miejsca.
                </p>
                <ul className="space-y-1.5">
                  <li>🗳️ <b>Głosujemy raz</b> - jeden głos na osobę (możesz go poprawiać do końca głosowania).</li>
                  <li>🏷️ <b>Podpowiadamy nicki z serwera</b> - zacznij pisać, a lista członków GameZone sama się pojawi.</li>
                  <li>⏭️ <b>Nie musisz wypełniać wszystkiego</b> - jeśli nie masz swojego typu, pomiń kategorię.</li>
                </ul>
                <p className="rounded-xl px-4 py-3 text-[#e7ecfb]" style={{ background: "rgba(59,130,246,0.12)", boxShadow: "inset 0 0 0 1px rgba(59,130,246,0.3)" }}>
                  📅 Głosowanie trwa do <b>28 grudnia, 23:59</b>. Ogłoszenie zwycięzców na żywo na kanale głosowym <b>„Eventy”</b> - <b>30 grudnia o 20:30</b>.
                </p>
              </div>
            </Glass>

            <Glass>
              <div className="flex items-center gap-4">
                {session?.user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={session.user.image} alt="" className="h-12 w-12 rounded-full ring-2 ring-[#3b82f6]/60" />
                ) : null}
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#93a4cf]">Głosujesz jako</p>
                  <p className="truncate text-lg font-bold">{state?.suggestedNick || session?.user?.name}</p>
                  <p className="text-xs text-[#93a4cf]">Nick bierzemy z Discorda. Twoje typy widzi tylko administracja przy liczeniu głosów.</p>
                </div>
              </div>
            </Glass>

            <div className="grid gap-6 lg:grid-cols-2">
            {AWARDS_CATEGORIES.map((c, i) => {
              const done = Boolean(answers[c.id]?.trim());
              return (
                <Glass key={c.id} className="group relative transition-transform duration-300 hover:-translate-y-0.5 focus-within:z-20">
                  <div className="flex items-start gap-4">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                      style={{ background: done ? "rgba(59,130,246,0.22)" : "rgba(255,255,255,0.06)", boxShadow: done ? `0 0 24px rgba(59,130,246,0.45)` : "none" }}
                    >
                      {c.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 inline-block rounded-md px-2.5 py-1 text-[13px] font-bold tracking-wide text-[#fda4af]" style={{ background: "rgba(244,63,94,0.16)", boxShadow: "inset 0 0 0 1px rgba(244,63,94,0.35)" }}>
                        Kategoria {i + 1}
                      </p>
                      <h2 className="text-lg font-extrabold uppercase tracking-wide">{c.title}</h2>
                      <p className="mt-0.5 text-sm text-[#b6c2e2]">{c.description}</p>
                      <div className="relative mt-3">
                        <AnswerInput
                          value={answers[c.id] ?? ""}
                          onChange={(v) => setAnswers((a) => ({ ...a, [c.id]: v }))}
                          disabled={!open}
                          people={Boolean(c.people)}
                          multi={c.id === "duo"}
                          games={c.id === "game"}
                        />
                        {done ? <Check className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4ade80]" /> : null}
                      </div>
                    </div>
                  </div>
                </Glass>
              );
            })}
            </div>

            <Glass>
              <p className="mb-1 inline-block rounded-md px-2.5 py-1 text-[13px] font-bold tracking-wide text-[#fda4af]" style={{ background: "rgba(244,63,94,0.16)", boxShadow: "inset 0 0 0 1px rgba(244,63,94,0.35)" }}>
                Kategoria {AWARDS_CATEGORIES.length + 1}
              </p>
              <h2 className="text-lg font-extrabold uppercase tracking-wide">💬 Cytaty roku</h2>
              <p className="mt-0.5 text-sm text-[#b6c2e2]">Słowa, które przeszły do historii serwera (możesz wybrać kilka). Zaczerpnięte z kanału „cytaty”.</p>
              <div className="mt-4 grid gap-2 lg:grid-cols-2">
                {AWARDS_QUOTES.map((q, i) => {
                  const on = quotes.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!open}
                      onClick={() => setQuotes((list) => (on ? list.filter((x) => x !== i) : [...list, i]))}
                      className="flex items-start gap-3 rounded-xl px-4 py-3 text-left text-sm transition-all duration-200"
                      style={{
                        background: on ? "rgba(244,63,94,0.14)" : "rgba(255,255,255,0.04)",
                        boxShadow: on ? "inset 0 0 0 1px rgba(244,63,94,0.55)" : "inset 0 0 0 1px rgba(255,255,255,0.06)",
                      }}
                    >
                      <span
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition"
                        style={{ background: on ? RED : "transparent", boxShadow: on ? "none" : "inset 0 0 0 1.5px rgba(255,255,255,0.3)" }}
                      >
                        {on ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                      </span>
                      <span className="text-[#e7ecfb]">{q}</span>
                    </button>
                  );
                })}
              </div>
            </Glass>
          </>
        )}
      </div>

      {phase === "ready" && open ? (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-5">
          <div
            className="mx-auto flex max-w-6xl items-center gap-4 rounded-2xl px-5 py-3 backdrop-blur-xl"
            style={{ background: "rgba(10,17,48,0.85)", boxShadow: "0 0 0 1px rgba(255,255,255,0.1), 0 20px 50px rgba(0,0,0,0.5)" }}
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs text-[#93a4cf]">
                Wypełnione: <b className="text-white">{filled}</b> / {total}
                {state?.vote ? " · głos zapisany" : ""}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${(filled / total) * 100}%`, background: `linear-gradient(90deg, ${BLUE}, ${RED})` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
              style={{ background: `linear-gradient(90deg, ${BLUE}, ${RED})`, boxShadow: "0 8px 24px rgba(244,63,94,0.35)" }}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {state?.vote ? "Zaktualizuj głos" : "Oddaj głos"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
