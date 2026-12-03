import mongoose from "mongoose";

// Kształt musi odzwierciedlać bot/src/models/BotGuild.ts (kolekcja bot_guilds, zapisywana przez bota
// z pamięci gateway - dashboard tylko czyta).
const BotGuildSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    icon: { type: String, default: null },
    memberCount: { type: Number, default: 0 },
    ownerId: { type: String },
    joinedAt: { type: Date, default: null },
    present: { type: Boolean, default: true },
    leftAt: { type: Date, default: null },
  },
  { collection: "bot_guilds", timestamps: true }
);

export default mongoose.models.BotGuild || mongoose.model("BotGuild", BotGuildSchema);
