import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import BotGuild from "@/models/BotGuild";
import GuildSettings from "@/models/GuildSettings";

export const dynamic = "force-dynamic";

interface BotGuildDoc {
  guildId: string;
  name: string;
  icon?: string | null;
  memberCount?: number;
  ownerId?: string;
  joinedAt?: Date | null;
  present?: boolean;
  leftAt?: Date | null;
  updatedAt?: Date;
}

/**
 * Wszystkie serwery bota - tylko właściciel bota (lista dotyczy całego bota, nie jednego serwera, więc
 * nie ma tu guildId ani requireGuildAccess). Dane z bazy (bot_guilds), zero zapytań do API Discorda.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;

    await dbConnect();
    const guilds = await BotGuild.find({}).sort({ present: -1, memberCount: -1 }).limit(5000).lean<BotGuildDoc[]>();
    const settings = await GuildSettings.find({}, { guildId: 1, language: 1 }).lean<{ guildId: string; language?: string }[]>();
    const languages = new Map(settings.map((s) => [s.guildId, s.language === "en" ? "en" : "pl"]));

    return NextResponse.json({
      guilds: guilds.map((g) => ({
        id: g.guildId,
        name: g.name,
        icon: g.icon ?? null,
        memberCount: g.memberCount ?? 0,
        ownerId: g.ownerId ?? null,
        joinedAt: g.joinedAt ?? null,
        present: g.present !== false,
        leftAt: g.leftAt ?? null,
        language: languages.get(g.guildId) ?? "pl",
      })),
      syncedAt: guilds.reduce<Date | null>((latest, g) => (g.updatedAt && (!latest || g.updatedAt > latest) ? g.updatedAt : latest), null),
    });
  } catch (error) {
    console.error("Bot guilds GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
