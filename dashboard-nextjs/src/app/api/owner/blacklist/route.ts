import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import { parseJsonBody, snowflake } from "@/lib/apiValidation";
import { OWNER_IDS } from "@/lib/owner";
import { SUPPORT_GUILD_ID } from "@/lib/hq";
import { leaveGuild } from "@/lib/hqDiscord";
import dbConnect from "@/lib/mongodb";
import { BLACKLIST_TYPES, BotBlacklist, type BlacklistDoc } from "@/models/BotControl";
import BotGuild from "@/models/BotGuild";

export const dynamic = "force-dynamic";

const addSchema = z.object({
  type: z.enum(BLACKLIST_TYPES),
  targetId: snowflake,
  reason: z.string().trim().max(300).default(""),
});
const removeSchema = z.object({ type: z.enum(BLACKLIST_TYPES), targetId: snowflake });

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    await dbConnect();
    const entries = await BotBlacklist.find({}).sort({ createdAt: -1 }).limit(1000).lean<BlacklistDoc[]>();
    const guildIds = entries.filter((e) => e.type === "guild").map((e) => e.targetId);
    const names = new Map(
      (
        await BotGuild.find({ guildId: mongoose.trusted({ $in: guildIds }) }, { guildId: 1, name: 1 }).lean<{ guildId: string; name: string }[]>()
      ).map((g) => [g.guildId, g.name])
    );
    return NextResponse.json({
      entries: entries.map((e) => ({
        type: e.type,
        targetId: e.targetId,
        reason: e.reason ?? "",
        name: e.type === "guild" ? names.get(e.targetId) ?? null : null,
        createdAt: e.createdAt ?? null,
      })),
    });
  } catch (error) {
    console.error("Blacklist GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Dodanie do czarnej listy. Serwer: bot od razu go opuszcza (i opuści przy ponownym zaproszeniu). */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const parsed = await parseJsonBody(request, addSchema);
    if (!parsed.ok) return parsed.response;
    const { type, targetId, reason } = parsed.data;

    // Bezpiecznik: nie da się zablokować właściciela ani serwera wsparcia.
    if ((type === "user" && OWNER_IDS.includes(targetId)) || (type === "guild" && targetId === SUPPORT_GUILD_ID)) {
      return NextResponse.json({ error: "Protected target" }, { status: 400 });
    }

    await dbConnect();
    await BotBlacklist.updateOne(
      { type, targetId },
      { $set: { reason, addedBy: session?.user?.id }, $setOnInsert: { type, targetId } },
      { upsert: true }
    );
    const left = type === "guild" ? await leaveGuild(targetId) : null;
    return NextResponse.json({ success: true, left });
  } catch (error) {
    console.error("Blacklist POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const parsed = await parseJsonBody(request, removeSchema);
    if (!parsed.ok) return parsed.response;
    await dbConnect();
    await BotBlacklist.deleteOne({ type: parsed.data.type, targetId: parsed.data.targetId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Blacklist DELETE error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
