/**
 * Deezy HQ - panel właściciela bota (deezy.cc/admin). Stałe serwera wsparcia i wspólne pomocniki.
 * ID kanałów muszą się zgadzać z CLAUDE.md (serwer Deezy • Support).
 */
export const SUPPORT_GUILD_ID = "1563365696153329766";
export const SUPPORT_CHANNELS = {
  staff: "1563365697784913933",
  changelog: "1563365697357221995",
  announcements: "1563365697357221994",
} as const;

export const ANNOUNCE_TARGETS = ["changelog", "announcements"] as const;
export type AnnounceTarget = (typeof ANNOUNCE_TARGETS)[number];

/** Limit treści zwykłej wiadomości Discorda; embed pozwala na 4096 w opisie. */
export const DISCORD_MESSAGE_MAX = 2000;
export const DISCORD_EMBED_DESCRIPTION_MAX = 4096;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Dzień UTC jako YYYY-MM-DD (tak samo jak bot zapisuje command_usage_daily). */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Ostatnie `days` dni (UTC), od najstarszego do dzisiaj. */
export function lastDays(days: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(utcDay(new Date(now.getTime() - i * DAY_MS)));
  return out;
}

/** Strona Ko-fi Deezy (wsparcie projektu) - link w menu użytkownika, bez skryptów Ko-fi na stronie. */
export const KOFI_URL = "https://ko-fi.com/R2K12BLE5Y";
