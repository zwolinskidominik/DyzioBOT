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

type Guard =
  | { ok: false; response: NextResponse }
  | { ok: true; userId: string; member: { nick: string }; username: string };

async function guard(): Promise<Guard> {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const member = await getGameZoneMember(userId);
  if (member === "error") return { ok: false, response: NextResponse.json({ error: "discord_unavailable" }, { status: 503 }) };
  if (!member) return { ok: false, response: NextResponse.json({ error: "not_member" }, { status: 403 }) };
  return { ok: true, userId, member, username: session?.user?.name ?? "" };
}

/** Stan głosowania + mój głos. Dostęp tylko dla członków GameZone (sprawdzane tokenem bota). */
export async function GET() {
  try {
    const g = await guard();
    if (!g.ok) return g.response;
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
    if (!g.ok) return g.response;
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
