import mongoose from 'mongoose';
import { BotBlacklistModel, BotSettingsModel, CommandUsageDailyModel } from '../models/BotControl';
import logger from '../utils/logger';

/**
 * Stan sterowany z panelu właściciela (Deezy HQ): przerwa techniczna i czarna lista. Czytany przy
 * każdej komendzie, więc trzymany w pamięci przez CONTROL_CACHE_MS - zmiana w panelu działa po chwili.
 * Błąd bazy nigdy nie blokuje komend (fail-open, jak commandToggle).
 */

export const CONTROL_CACHE_MS = 30_000;

export interface ControlState {
  maintenance: { enabled: boolean; message: string };
  blockedUsers: ReadonlySet<string>;
  blockedGuilds: ReadonlySet<string>;
}

const EMPTY: ControlState = { maintenance: { enabled: false, message: '' }, blockedUsers: new Set(), blockedGuilds: new Set() };

let cache: { at: number; state: ControlState } | null = null;
let inFlight: Promise<ControlState> | null = null;

/** Podmienialne w testach. */
export const controlDeps = {
  now: (): number => Date.now(),
  dbReady: (): boolean => mongoose.connection.readyState === mongoose.ConnectionStates.connected,
};

async function load(): Promise<ControlState> {
  const [settings, blacklist] = await Promise.all([
    BotSettingsModel.findOne({ key: 'main' }).lean(),
    BotBlacklistModel.find({}, { type: 1, targetId: 1 }).lean(),
  ]);
  return {
    maintenance: {
      enabled: settings?.maintenance?.enabled === true,
      message: settings?.maintenance?.message ?? '',
    },
    blockedUsers: new Set(blacklist.filter((b) => b.type === 'user').map((b) => b.targetId)),
    blockedGuilds: new Set(blacklist.filter((b) => b.type === 'guild').map((b) => b.targetId)),
  };
}

export async function getControlState(): Promise<ControlState> {
  const now = controlDeps.now();
  if (cache && now - cache.at < CONTROL_CACHE_MS) return cache.state;
  if (!controlDeps.dbReady()) return cache?.state ?? EMPTY;
  if (inFlight) return inFlight;
  inFlight = load()
    .then((state) => {
      cache = { at: controlDeps.now(), state };
      return state;
    })
    .catch((err: unknown) => {
      logger.warn(`[HQ] Nie udało się odczytać przerwy/czarnej listy: ${err}`);
      return cache?.state ?? EMPTY;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Tylko dla testów. */
export function clearControlCache(): void {
  cache = null;
  inFlight = null;
}

export function isBlocked(state: ControlState, userId: string, guildId: string | null): boolean {
  return state.blockedUsers.has(userId) || (guildId !== null && state.blockedGuilds.has(guildId));
}

/** Dzień w UTC jako YYYY-MM-DD. */
export function usageDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** +1 do licznika komendy na dziś. Bez serwera i użytkownika. Nigdy nie rzuca. */
export function recordCommandUsage(command: string, now: Date = new Date()): void {
  if (!controlDeps.dbReady()) return;
  CommandUsageDailyModel.updateOne({ day: usageDay(now), command }, { $inc: { count: 1 } }, { upsert: true }).catch(
    (err: unknown) => logger.debug(`[HQ] Nie zapisano użycia komendy ${command}: ${err}`)
  );
}
