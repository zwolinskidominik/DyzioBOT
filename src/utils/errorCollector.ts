// winston-transport jest zależnością samego winstona (ta sama wersja, której używa logger).
import Transport from 'winston-transport';
import mongoose from 'mongoose';
import { createHash } from 'crypto';

/**
 * Zbiera błędy z loggera do kolekcji bot_errors (sekcja „Zdrowie” w Deezy HQ). Ten sam błąd jest
 * grupowany po „odcisku” (komunikat bez liczb i ID), a zapis idzie zbiorczo raz na FLUSH_MS -
 * lawina błędów nie zamieni się w lawinę zapytań do bazy.
 */

export const FLUSH_MS = 60_000;
const MAX_MESSAGE = 500;
const MAX_STACK = 4000;

interface Pending {
  message: string;
  stack: string | undefined;
  count: number;
  firstAt: Date;
  lastAt: Date;
}

/** Komunikat bez liczb, ID i szczegółów zmiennych - żeby ten sam błąd miał ten sam odcisk. */
export function fingerprintOf(message: string): string {
  const normalized = message
    .replace(/\b[0-9a-f]{24}\b/gi, 'ID')
    .replace(/\d{5,}/g, '#')
    .replace(/\d+/g, 'N')
    .slice(0, 300);
  return createHash('sha1').update(normalized).digest('hex');
}

export class ErrorCollectorTransport extends Transport {
  private readonly pending = new Map<string, Pending>();
  private readonly timer: NodeJS.Timeout;

  public constructor() {
    super({ level: 'error' });
    this.timer = setInterval(() => void this.flush(), FLUSH_MS);
    this.timer.unref();
  }

  public override log(info: { message?: unknown; stack?: unknown }, next: () => void): void {
    const message = String(info.message ?? '').slice(0, MAX_MESSAGE);
    if (message) {
      const key = fingerprintOf(message);
      const now = new Date();
      const entry = this.pending.get(key);
      if (entry) {
        entry.count += 1;
        entry.lastAt = now;
      } else {
        const stack = typeof info.stack === 'string' ? info.stack.slice(0, MAX_STACK) : undefined;
        this.pending.set(key, { message, stack, count: 1, firstAt: now, lastAt: now });
      }
    }
    next();
  }

  /** Zapis zebranych błędów. Bez połączenia z bazą czeka do następnej próby. */
  public async flush(): Promise<void> {
    if (this.pending.size === 0 || mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return;
    const batch = [...this.pending.entries()];
    this.pending.clear();
    // Leniwy import: logger ładuje się przed modelami i bazą.
    const { BotErrorGroupModel } = await import('../models/BotControl');
    try {
      await BotErrorGroupModel.bulkWrite(
        batch.map(([fingerprint, e]) => ({
          updateOne: {
            filter: { fingerprint },
            update: {
              $inc: { count: e.count },
              $set: { message: e.message, lastAt: e.lastAt, ...(e.stack ? { stack: e.stack } : {}) },
              $setOnInsert: { firstAt: e.firstAt },
            },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    } catch {
      // Celowo bez logger.error - inaczej błąd zapisu błędów wracałby tutaj w pętli.
    }
  }

  public override close(): void {
    clearInterval(this.timer);
  }
}
