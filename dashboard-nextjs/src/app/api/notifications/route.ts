import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { OWNER_IDS } from "@/lib/owner";
import dbConnect from "@/lib/mongodb";
import FeedbackThread from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

/**
 * Dzwonek w górnym pasku: odpowiedzi zespołu w moich zgłoszeniach (każdy zalogowany) oraz
 * nieprzeczytane zgłoszenia w Skrzynce (tylko właściciel bota). userId wyłącznie z sesji.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const isOwner = OWNER_IDS.includes(userId);

    await dbConnect();
    const [replies, inbox] = await Promise.all([
      FeedbackThread.countDocuments({ userId, unreadForUser: true }),
      isOwner ? FeedbackThread.countDocuments({ unreadForOwner: true }) : Promise.resolve(0),
    ]);
    return NextResponse.json({ replies, inbox, isOwner });
  } catch (error) {
    console.error("Notifications GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
