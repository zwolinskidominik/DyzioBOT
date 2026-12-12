import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { parseJsonBody } from "@/lib/apiValidation";
import dbConnect from "@/lib/mongodb";
import {
  AWARDS_ANSWER_MAX,
  AWARDS_CATEGORIES,
  AWARDS_DEADLINE,
  AWARDS_EDITION,
  AWARDS_QUOTES,
  awardsOpen,
  getGameZoneMember,
} from "@/lib/awards";
import AwardsVote, { type AwardsVoteDoc } from "@/models/AwardsVote";

export const dynamic = "force-dynamic";

const CATEGORY_IDS = AWARDS_CATEGORIES.map((c) => c.id) as [string, ...string[]];

const voteSchema = z.object({
  nick: z.string().trim().min(1).max(60),
  answers: z.partialRecord(z.enum(CATEGORY_IDS), z.string().trim().max(AWARDS_ANSWER_MAX)),
  quotes: z.array(z.number().int().min(0).max(AWARDS_QUOTES.length - 1)).max(AWARDS_QUOTES.length),
});

async function guard() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  const member = await getGameZoneMember(userId);
  if (member === "error") return { error: NextResponse.json({ error: "discord_unavailable" }, { status: 503 }) } as const;
  if (!member) return { error: NextResponse.json({ error: "not_member" }, { status: 403 }) } as const;
  return { userId, member, username: session?.user?.name ?? "" } as const;
}

/** Stan głosowania + mój głos. Dostęp tylko dla członków GameZone (sprawdzane tokenem bota). */
export async function GET() {
  try {
    const g = await guard();
    if ("error" in g) return g.error;
    await dbConnect();
    const vote = await AwardsVote.findOne({ edition: AWARDS_EDITION, userId: g.userId }).lean<AwardsVoteDoc>();
    return NextResponse.json({
      open: awardsOpen(),
      deadline: AWARDS_DEADLINE,
      suggestedNick: g.member.nick,
      vote: vote ? { nick: vote.nick, answers: vote.answers ?? {}, quotes: vote.quotes ?? [], updatedAt: vote.updatedAt } : null,
    });
  } catch (error) {
    console.error("Awards GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Zapis głosu (jeden na osobę, nadpisywany). userId wyłącznie z sesji. */
export async function PUT(request: Request) {
  try {
    const g = await guard();
    if ("error" in g) return g.error;
    if (!awardsOpen()) return NextResponse.json({ error: "closed" }, { status: 403 });
    const parsed = await parseJsonBody(request, voteSchema);
    if (!parsed.ok) return parsed.response;

    const answers: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed.data.answers)) {
      if (value) answers[key] = value;
    }
    await dbConnect();
    await AwardsVote.updateOne(
      { edition: AWARDS_EDITION, userId: g.userId },
      {
        $set: {
          nick: parsed.data.nick,
          username: g.username.slice(0, 100),
          answers,
          quotes: [...new Set(parsed.data.quotes)].sort((a, b) => a - b),
        },
      },
      { upsert: true }
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Awards PUT error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
