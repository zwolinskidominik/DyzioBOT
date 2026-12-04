import mongoose from "mongoose";
import type { FeedbackThreadDoc } from "@/models/FeedbackThread";

/** Widok wątku zgłoszenia dla API (panel właściciela i widżet Pomoc). */

export function isObjectId(value: string): boolean {
  return /^[0-9a-f]{24}$/i.test(value) && mongoose.isValidObjectId(value);
}

export function threadSummary(t: FeedbackThreadDoc) {
  const last = t.messages[t.messages.length - 1];
  return {
    id: String(t._id),
    category: t.category,
    status: t.status,
    source: t.source,
    lang: t.lang,
    userId: t.userId,
    username: t.username,
    guildId: t.guildId ?? null,
    preview: (last?.text ?? "").slice(0, 160),
    lastAuthor: last?.author ?? "user",
    messageCount: t.messages.length,
    unreadForOwner: t.unreadForOwner,
    unreadForUser: t.unreadForUser,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export function threadDetail(t: FeedbackThreadDoc, includeNote: boolean) {
  return {
    ...threadSummary(t),
    messages: t.messages.map((m) => ({ author: m.author, text: m.text, at: m.at })),
    ...(includeNote ? { ownerNote: t.ownerNote ?? "" } : {}),
  };
}
