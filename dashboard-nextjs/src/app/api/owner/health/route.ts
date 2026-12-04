import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import BotStatus, { BOT_HEARTBEAT_STALE_MS, type BotStatusDoc } from "@/models/BotStatus";
import { BotErrorGroup, type ErrorGroupDoc } from "@/models/BotControl";
import { getDeployRuns } from "@/lib/githubRuns";
import { getHealth } from "@/lib/health";
import redis from "@/lib/redis";

export const dynamic = "force-dynamic";

/** Prawdziwy PING - klient Redisa łączy się leniwie, więc sam `status` bywa „wait” mimo działającej usługi. */
async function redisOk(): Promise<boolean> {
  try {
    if (redis.status === "wait") await redis.connect();
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

/** Zdrowie systemu: zgrupowane błędy bota, kopie zapasowe, usługi, wdrożenia. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;

    await dbConnect();
    const [errors, status, deploys, services, redisUp] = await Promise.all([
      BotErrorGroup.find({}).sort({ lastAt: -1 }).limit(50).lean<ErrorGroupDoc[]>(),
      BotStatus.findOne({ key: "main" }).lean<BotStatusDoc>(),
      getDeployRuns(),
      getHealth(),
      redisOk(),
    ]);
    const updatedAt = status?.updatedAt ? new Date(status.updatedAt) : null;

    return NextResponse.json({
      errors: errors.map((e) => ({
        fingerprint: e.fingerprint,
        message: e.message,
        stack: e.stack ?? null,
        count: e.count,
        firstAt: e.firstAt ?? null,
        lastAt: e.lastAt ?? null,
      })),
      backup: status?.backup ?? null,
      bot: {
        online: updatedAt !== null && Date.now() - updatedAt.getTime() < BOT_HEARTBEAT_STALE_MS,
        ping: status?.ping ?? null,
        startedAt: status?.startedAt ?? null,
        updatedAt,
      },
      services: { ...services.components, redis: redisUp ? "ok" : "down" },
      deploys,
    });
  } catch (error) {
    console.error("Owner health GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
