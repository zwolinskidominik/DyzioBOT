import mongoose from 'mongoose';
import { FeedbackThreadModel, FEEDBACK_TEXT_MAX, type FeedbackCategory } from '../models/FeedbackThread';
import { ServiceResult, ok, fail } from '../types/serviceResult';
import logger from '../utils/logger';

/** Najwyżej tyle nowych zgłoszeń od jednej osoby na dobę (/feedback i widżet razem). */
export const FEEDBACK_DAILY_LIMIT = 5;
export const FEEDBACK_MIN_LENGTH = 10;

export interface NewFeedback {
  userId: string;
  username: string;
  source: 'web' | 'discord';
  category: FeedbackCategory;
  guildId: string | null;
  lang: 'pl' | 'en';
  text: string;
}

/** Zakłada wątek zgłoszenia. Limit liczony po userId (z interakcji / sesji, nigdy z inputu). */
export async function createFeedbackThread(input: NewFeedback, now: Date = new Date()): Promise<ServiceResult<{ id: string }>> {
  const text = input.text.trim().slice(0, FEEDBACK_TEXT_MAX);
  if (text.length < FEEDBACK_MIN_LENGTH) return fail('TOO_SHORT', 'Opis jest za krótki.');
  try {
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const recent = await FeedbackThreadModel.countDocuments({ userId: input.userId, createdAt: mongoose.trusted({ $gte: since }) });
    if (recent >= FEEDBACK_DAILY_LIMIT) return fail('RATE_LIMIT', 'Limit zgłoszeń na dobę.');
    const thread = await FeedbackThreadModel.create({
      userId: input.userId,
      username: input.username.slice(0, 100),
      source: input.source,
      category: input.category,
      guildId: input.guildId,
      lang: input.lang,
      status: 'new',
      messages: [{ author: 'user', text, at: now }],
      unreadForOwner: true,
      unreadForUser: false,
    });
    return ok({ id: String(thread._id) });
  } catch (err) {
    logger.error('[Feedback] create failed', { err });
    return fail('INTERNAL_ERROR', 'Błąd serwera.');
  }
}
