import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import { AWARDS_CATEGORIES, AWARDS_EDITION, AWARDS_QUOTES } from "@/lib/awards";
import AwardsVote, { type AwardsVoteDoc } from "@/models/AwardsVote";

export const dynamic = "force-dynamic";

/** Wyniki GameZone Awards dla właściciela: odpowiedzi zgrupowane bez względu na wielkość liter. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    await dbConnect();
    const votes = await AwardsVote.find({ edition: AWARDS_EDITION }).sort({ updatedAt: -1 }).lean<AwardsVoteDoc[]>();

    const categories = AWARDS_CATEGORIES.map((c) => {
      const counts = new Map<string, { label: string; count: number }>();
      for (const v of votes) {
        const raw = v.answers?.[c.id]?.trim();
        if (!raw) continue;
        const key = raw.toLowerCase().replace(/^@/, "");
        const entry = counts.get(key) ?? { label: raw.replace(/^@/, ""), count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
      return { id: c.id, title: c.title, emoji: c.emoji, results: [...counts.values()].sort((a, b) => b.count - a.count) };
    });
    const quotes = AWARDS_QUOTES.map((text, i) => ({ text, count: votes.filter((v) => v.quotes?.includes(i)).length })).sort(
      (a, b) => b.count - a.count
    );

    return NextResponse.json({
      total: votes.length,
      voters: votes.map((v) => ({ nick: v.nick, userId: v.userId, updatedAt: v.updatedAt })),
      categories,
      quotes,
    });
  } catch (error) {
    console.error("Owner awards GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
