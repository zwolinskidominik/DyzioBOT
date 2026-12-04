import mongoose from "mongoose";

/**
 * Zgłoszenia do zespołu Deezy (widżet „Pomoc” w panelu i /feedback w bocie) - ta sama kolekcja co
 * src/models/FeedbackThread.ts bota. Stałe muszą się zgadzać z botem.
 */

export const FEEDBACK_CATEGORIES = ["bug", "suggestion", "question", "abuse", "privacy"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export const FEEDBACK_STATUSES = ["new", "open", "resolved"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const FEEDBACK_TEXT_MAX = 2000;
export const FEEDBACK_MIN_LENGTH = 10;
/** Nowe wątki od jednej osoby na dobę (widżet i /feedback razem). */
export const FEEDBACK_DAILY_LIMIT = 5;
/** Odpowiedzi użytkownika w wątku na godzinę. */
export const FEEDBACK_REPLY_HOURLY_LIMIT = 10;
/** Najwięcej wiadomości w jednym wątku - potem trzeba założyć nowy. */
export const FEEDBACK_THREAD_MAX_MESSAGES = 100;

const FeedbackMessageSchema = new mongoose.Schema(
  {
    author: { type: String, required: true, enum: ["user", "owner"] },
    text: { type: String, required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const FeedbackThreadSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    username: { type: String, required: true },
    source: { type: String, required: true, enum: ["web", "discord"] },
    category: { type: String, required: true, enum: FEEDBACK_CATEGORIES },
    guildId: { type: String, default: null },
    lang: { type: String, enum: ["pl", "en"], default: "pl" },
    status: { type: String, enum: FEEDBACK_STATUSES, default: "new" },
    messages: { type: [FeedbackMessageSchema], default: [] },
    unreadForOwner: { type: Boolean, default: true },
    unreadForUser: { type: Boolean, default: false },
    ownerNote: { type: String, default: "" },
  },
  { collection: "feedback_threads", timestamps: true }
);
FeedbackThreadSchema.index({ userId: 1, createdAt: -1 });
FeedbackThreadSchema.index({ status: 1, updatedAt: -1 });

export interface FeedbackMessage {
  author: "user" | "owner";
  text: string;
  at: Date;
}

export interface FeedbackThreadDoc {
  _id: unknown;
  userId: string;
  username: string;
  source: "web" | "discord";
  category: FeedbackCategory;
  guildId: string | null;
  lang: "pl" | "en";
  status: FeedbackStatus;
  messages: FeedbackMessage[];
  unreadForOwner: boolean;
  unreadForUser: boolean;
  ownerNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

export default mongoose.models.FeedbackThread || mongoose.model("FeedbackThread", FeedbackThreadSchema);
