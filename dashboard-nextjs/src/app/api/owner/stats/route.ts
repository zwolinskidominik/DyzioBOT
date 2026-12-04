import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import BotGuild from "@/models/BotGuild";
import BotStatus, { BOT_HEARTBEAT_STALE_MS, type BotStatusDoc } from "@/models/BotStatus";
import { BotErrorGroup, CommandUsageDaily, type UsageDoc } from "@/models/BotControl";
import FeedbackThread from "@/models/FeedbackThread";
import { getDeployRuns } from "@/lib/githubRuns";
import { DAY_MS, lastDays, utcDay } from "@/lib/hq";

export const dynamic = "force-dynamic";

const CHART_DAYS = 30;
const TOP_COMMANDS_DAYS = 7;

interface GuildRow {
  memberCount?: number;
  present?: boolean;
  joinedAt?: Date | null;
  leftAt?: Date | null;
}

/** Przegląd Deezy HQ: serwery, wykres dołączeń/wyjść, stan bota, błędy, kopie, wdrożenia, top komend. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;

    await dbConnect();
    const now = new Date();
    const since30 = new Date(now.getTime() - CHART_DAYS * DAY_MS);
    const since24h = new Date(now.getTime() - DAY_MS);
    const usageDays = lastDays(TOP_COMMANDS_DAYS, now);

    const [guilds, status, errors24h, usage, inboxOpen, inboxUnread, deploys] = await Promise.all([
      BotGuild.find({}, { memberCount: 1, present: 1, joinedAt: 1, leftAt: 1 }).limit(10000).lean<GuildRow[]>(),
      BotStatus.findOne({ key: "main" }).lean<BotStatusDoc>(),
      BotErrorGroup.find({ lastAt: mongoose.trusted({ $gte: since24h }) }, { count: 1 }).lean<{ count: number }[]>(),
      CommandUsageDaily.find({ day: mongoose.trusted({ $gte: usageDays[0] }) }).lean<UsageDoc[]>(),
      FeedbackThread.countDocuments({ status: mongoose.trusted({ $in: ["new", "open"] }) }),
      FeedbackThread.countDocuments({ unreadForOwner: true }),
      getDeployRuns(),
    ]);

    const present = guilds.filter((g) => g.present !== false);
    const chart = lastDays(CHART_DAYS, now).map((day) => ({ day, joined: 0, left: 0 }));
    const byDay = new Map(chart.map((c) => [c.day, c]));
    for (const g of guilds) {
      if (g.joinedAt && g.joinedAt >= since30) {
        const bucket = byDay.get(utcDay(new Date(g.joinedAt)));
        if (bucket) bucket.joined += 1;
      }
      if (g.present === false && g.leftAt && g.leftAt >= since30) {
        const bucket = byDay.get(utcDay(new Date(g.leftAt)));
        if (bucket) bucket.left += 1;
      }
    }

    const totals = new Map<string, number>();
    for (const u of usage) totals.set(u.command, (totals.get(u.command) ?? 0) + u.count);
    const topCommands = [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([command, count]) => ({ command, count }));

    const updatedAt = status?.updatedAt ? new Date(status.updatedAt) : null;
    return NextResponse.json({
      servers: present.length,
      members: present.reduce((sum, g) => sum + (g.memberCount ?? 0), 0),
      chart,
      bot: {
        online: updatedAt !== null && now.getTime() - updatedAt.getTime() < BOT_HEARTBEAT_STALE_MS,
        ping: status?.ping ?? null,
        startedAt: status?.startedAt ?? null,
        updatedAt,
      },
      errors24h: { groups: errors24h.length, events: errors24h.reduce((sum, e) => sum + e.count, 0) },
      backup: status?.backup ?? null,
      deploys: deploys?.slice(0, 3) ?? null,
      topCommands,
      inbox: { open: inboxOpen, unread: inboxUnread },
    });
  } catch (error) {
    console.error("Owner stats GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
