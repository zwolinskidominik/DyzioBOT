import type { Client, Guild } from 'discord.js';
import mongoose from 'mongoose';
import { BotGuildModel } from '../models/BotGuild';
import { ServiceResult, ok, fail } from '../types/serviceResult';
import logger from '../utils/logger';

/**
 * Zapis listy serwerów bota do bazy (kolekcja bot_guilds) dla dashboardu.
 * Wszystko pochodzi z pamięci klienta discord.js (gateway), bez zapytań REST - koszt dla limitów
 * Discorda jest zerowy niezależnie od liczby serwerów.
 *
 * Celowo działa na wszystkich serwerach naraz (to globalna lista dla właściciela bota), ale każdy zapis
 * jest kluczowany po guildId.
 */

export interface BotGuildSnapshot {
  guildId: string;
  name: string;
  icon: string | null;
  memberCount: number;
  ownerId: string;
  joinedAt: Date | null;
}

export function snapshotOf(guild: Pick<Guild, 'id' | 'name' | 'icon' | 'memberCount' | 'ownerId' | 'joinedAt'>): BotGuildSnapshot {
  return {
    guildId: guild.id,
    name: guild.name,
    icon: guild.icon ?? null,
    memberCount: guild.memberCount ?? 0,
    ownerId: guild.ownerId,
    joinedAt: guild.joinedAt ?? null,
  };
}

/** Bot dołączył albo zmieniły się dane serwera. */
export async function upsertBotGuild(snapshot: BotGuildSnapshot): Promise<ServiceResult<void>> {
  try {
    await BotGuildModel.updateOne(
      { guildId: snapshot.guildId },
      { $set: { ...snapshot, present: true, leftAt: null } },
      { upsert: true }
    );
    return ok(undefined);
  } catch (err) {
    logger.error('[BotGuilds] upsert failed', { guildId: snapshot.guildId, err });
    return fail('INTERNAL_ERROR', 'Nie udało się zapisać serwera.');
  }
}

/** Bot opuścił serwer - wpis zostaje jako historia. */
export async function markBotGuildLeft(guildId: string, now: Date = new Date()): Promise<ServiceResult<void>> {
  try {
    await BotGuildModel.updateOne({ guildId }, { $set: { present: false, leftAt: now } });
    return ok(undefined);
  } catch (err) {
    logger.error('[BotGuilds] mark left failed', { guildId, err });
    return fail('INTERNAL_ERROR', 'Nie udało się zapisać wyjścia z serwera.');
  }
}

/**
 * Pełna synchronizacja z pamięci bota: jeden bulkWrite z aktualnymi serwerami, a serwery, których bot
 * już nie widzi, oznaczane jako opuszczone. Przy starcie i raz na godzinę (liczba członków).
 */
export async function syncAllBotGuilds(client: Pick<Client, 'guilds'>, now: Date = new Date()): Promise<ServiceResult<{ present: number; left: number }>> {
  try {
    const snapshots = [...client.guilds.cache.values()].map(snapshotOf);
    if (snapshots.length > 0) {
      await BotGuildModel.bulkWrite(
        snapshots.map((s) => ({
          updateOne: {
            filter: { guildId: s.guildId },
            update: { $set: { ...s, present: true, leftAt: null } },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    }
    const ids = snapshots.map((s) => s.guildId);
    // sanitizeFilter usuwa operatory z filtrów - trusted(), bo ID pochodzą z pamięci bota, nie od użytkownika.
    const left = await BotGuildModel.updateMany(
      { present: true, guildId: mongoose.trusted({ $nin: ids }) },
      { $set: { present: false, leftAt: now } }
    );
    return ok({ present: snapshots.length, left: left.modifiedCount });
  } catch (err) {
    logger.error('[BotGuilds] full sync failed', { err });
    return fail('INTERNAL_ERROR', 'Nie udało się zsynchronizować listy serwerów.');
  }
}
