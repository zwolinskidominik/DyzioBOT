import mongoose from "mongoose";

/**
 * Kolekcje sterujące botem z Deezy HQ - kształt musi odzwierciedlać src/models/BotControl.ts bota.
 * bot_settings i bot_blacklist zapisuje panel (bot czyta co ~30 s), command_usage_daily i bot_errors
 * zapisuje bot (panel tylko czyta).
 */

export const BLACKLIST_TYPES = ["guild", "user"] as const;
export type BlacklistType = (typeof BLACKLIST_TYPES)[number];

const BotSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    maintenance: {
      enabled: { type: Boolean, default: false },
      message: { type: String, default: "" },
    },
  },
  { collection: "bot_settings", timestamps: true }
);

const BotBlacklistSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, enum: BLACKLIST_TYPES },
    targetId: { type: String, required: true },
    reason: { type: String, default: "" },
    addedBy: { type: String },
  },
  { collection: "bot_blacklist", timestamps: true }
);
BotBlacklistSchema.index({ type: 1, targetId: 1 }, { unique: true });

const CommandUsageDailySchema = new mongoose.Schema(
  {
    day: { type: String, required: true },
    command: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { collection: "command_usage_daily" }
);

const BotErrorGroupSchema = new mongoose.Schema(
  {
    fingerprint: { type: String, required: true, unique: true },
    message: { type: String, required: true },
    stack: { type: String },
    count: { type: Number, default: 0 },
    firstAt: { type: Date },
    lastAt: { type: Date },
  },
  { collection: "bot_errors" }
);

export interface BotSettingsDoc {
  maintenance?: { enabled?: boolean; message?: string };
  updatedAt?: Date;
}
export interface BlacklistDoc {
  _id: unknown;
  type: BlacklistType;
  targetId: string;
  reason?: string;
  addedBy?: string;
  createdAt?: Date;
}
export interface UsageDoc {
  day: string;
  command: string;
  count: number;
}
export interface ErrorGroupDoc {
  fingerprint: string;
  message: string;
  stack?: string;
  count: number;
  firstAt?: Date;
  lastAt?: Date;
}

export const BotSettings = mongoose.models.BotSettings || mongoose.model("BotSettings", BotSettingsSchema);
export const BotBlacklist = mongoose.models.BotBlacklist || mongoose.model("BotBlacklist", BotBlacklistSchema);
export const CommandUsageDaily =
  mongoose.models.CommandUsageDaily || mongoose.model("CommandUsageDaily", CommandUsageDailySchema);
export const BotErrorGroup = mongoose.models.BotErrorGroup || mongoose.model("BotErrorGroup", BotErrorGroupSchema);
