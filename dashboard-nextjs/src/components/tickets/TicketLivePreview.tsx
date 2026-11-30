"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { EmojiDisplay } from "@/components/EmojiDisplay";
import { useLang, useMessages } from "@/i18n/LanguageProvider";
import { commonMessages } from "@/i18n/messages/common";
import { ticketsMessages } from "@/i18n/messages/tickets";

export type TicketBannerMode = "preset" | "text" | "none";

export interface TicketTypeBannerDraft {
  mode: TicketBannerMode;
  presetId?: string;
  text?: string;
}

export interface TicketTypeDraft {
  id: string;
  emoji: string;
  name: string;
  description: string;
  roleIds: string[];
  color: string;
  banner: TicketTypeBannerDraft;
  thumbnail?: string;
  dropdownDescription?: string;
}

const DEFAULT_PRESET = "ticketBanner.png";

/** Base banner.png texture with the configured text overlaid — a CSS approximation of the server-side canvas render. */
export function TextOverBannerPreview({ text }: { text: string }) {
  const safeText = (text || "Nowy ticket").trim();
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-cover bg-center px-3 py-2"
      style={{ backgroundImage: "url(/api/tickets/assets/banner)" }}
    >
      <p
        className="line-clamp-2 text-center text-white"
        style={{
          fontFamily: "TicketAgeer, sans-serif",
          fontSize: "1.4rem",
          textShadow: "0 1px 10px rgba(0, 0, 0, 0.7), 0 0 4px rgba(0, 0, 0, 0.6)",
        }}
      >
        {safeText}
      </p>
      <style jsx global>{`
        @font-face {
          font-family: "TicketAgeer";
          src: url("/api/tickets/assets/font") format("opentype");
          font-display: swap;
        }
      `}</style>
    </div>
  );
}

/** Resolves a ticket type's banner (preset thumbnail or text-over-banner) to a visual element. Renders nothing for "none". */
export function TicketBannerThumbnail({ banner, className }: { banner: TicketTypeBannerDraft; className?: string }) {
  if (banner.mode === "none") {
    return null;
  }

  if (banner.mode === "text") {
    return (
      <div className={className}>
        <TextOverBannerPreview text={banner.text ?? ""} />
      </div>
    );
  }

  const presetFile = banner.presetId || DEFAULT_PRESET;
  return <PresetBanner presetFile={presetFile} className={className} />;
}

function PresetBanner({ presetFile, className }: { presetFile: string; className?: string | undefined }) {
  const alt = useMessages(ticketsMessages).bannerAlt;
  return (
    <div className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/tickets/assets/preset/${presetFile}`}
        alt={alt}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

/** Mirrors tickets/deploy/route.ts::truncate() exactly, so the preview matches what Discord will actually show. */
function truncateOptionDescription(text: string, max = 100): string {
  const clean = text.replace(/\{user\}/g, "").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean || "Otwórz zgłoszenie";
}

/** Illustrative preview of this type's row in the panel's select menu (label + description Discord actually renders). */
export function DropdownOptionPreview({ type }: { type: TicketTypeDraft }) {
  const description = truncateOptionDescription(type.dropdownDescription?.trim() ? type.dropdownDescription : type.description);
  return (
    <div className="flex items-center gap-2 rounded-md border border-[#1f2024] bg-[#2b2d31] px-3 py-2">
      {type.emoji ? (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          <EmojiDisplay emoji={type.emoji} size={16} />
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-white/90">{type.name || "Nowy typ ticketa"}</p>
        <p className="truncate text-xs text-[#949ba4]">{description}</p>
      </div>
    </div>
  );
}

/** Live, illustrative preview of the Discord welcome message a ticket type will produce when a ticket is created. */
export function TicketLivePreview({ type, botLanguage = 'pl' }: { type: TicketTypeDraft; botLanguage?: 'pl' | 'en' }) {
  const [timestamp, setTimestamp] = useState<string | null>(null);
  const { lang } = useLang();
  const m = useMessages(commonMessages).module;

  useEffect(() => {
    const now = new Date();
    setTimestamp(m.todayAt(now.toLocaleTimeString(lang === "en" ? "en-US" : "pl-PL", { hour: "2-digit", minute: "2-digit" })));
  }, [lang, m]);

  const en = botLanguage === 'en';
  const description = (type.description || (en ? 'Welcome, {user}!' : 'Witaj {user}!'))
    .replace(/\{user\}/g, en ? '@ExampleUser' : '@Użytkownik');

  return (
    <div className="rounded-md bg-[#313338] p-4">
      <div className="flex gap-3">
        <Image src="/deezy.png" alt="Deezy" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-white/90">Deezy</span>
            <span className="rounded bg-[#5865f2] px-1 py-0.5 text-[10px] font-bold leading-none text-white">
              BOT
            </span>
            <span className="text-xs text-[#8d94a8]">{timestamp ?? " "}</span>
          </div>

          <div
            className="space-y-2 rounded border-l-4 bg-[#2b2d31] py-2.5 pl-3 pr-3"
            style={{ borderColor: type.color || "#5865f2" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-semibold text-white/90">
                  {type.name || (en ? 'New ticket type' : 'Nowy typ ticketa')}
                </p>
                <p className="whitespace-pre-wrap text-xs text-[#c4cad8]">{description}</p>
              </div>
              {type.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={type.thumbnail}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded object-cover"
                />
              ) : null}
            </div>

            {type.banner.mode !== "none" ? (
              <div className="overflow-hidden rounded" style={{ aspectRatio: "3 / 1" }}>
                <TicketBannerThumbnail banner={type.banner} className="h-full w-full" />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <span className="rounded-md bg-[#3b82f6] px-2.5 py-1 text-xs font-medium text-white">{en ? 'Claim ticket' : 'Zajmij zgłoszenie'}</span>
            <span className="rounded-md bg-[#da373c] px-2.5 py-1 text-xs font-medium text-white">{en ? 'Close ticket' : 'Zamknij zgłoszenie'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
