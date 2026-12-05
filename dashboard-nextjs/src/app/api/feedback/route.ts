import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { parseJsonBody } from "@/lib/apiValidation";
import { notifyStaff, staffNotification } from "@/lib/hqDiscord";
import { threadDetail } from "@/lib/feedbackView";
import { DAY_MS } from "@/lib/hq";
import dbConnect from "@/lib/mongodb";
import { getLang } from "@/i18n/server";
import FeedbackThread, {
  FEEDBACK_CATEGORIES,
  FEEDBACK_DAILY_LIMIT,
  FEEDBACK_MIN_LENGTH,
  FEEDBACK_TEXT_MAX,
  type FeedbackThreadDoc,
} from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  text: z.string().trim().min(FEEDBACK_MIN_LENGTH).max(FEEDBACK_TEXT_MAX),
});

/** Widżet Pomoc: moje zgłoszenia z odpowiedziami. userId tylko z sesji. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await dbConnect();
    const threads = await FeedbackThread.find({ userId }).sort({ updatedAt: -1 }).limit(20).lean<FeedbackThreadDoc[]>();
    return NextResponse.json({
      threads: threads.map((t) => threadDetail(t, false)),
      unread: threads.filter((t) => t.unreadForUser).length,
    });
  } catch (error) {
    console.error("Feedback GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Nowe zgłoszenie z widżetu. Limit na dobę wspólny z /feedback w bocie. */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const parsed = await parseJsonBody(request, createSchema);
    if (!parsed.ok) return parsed.response;

    await dbConnect();
    const since = new Date(Date.now() - DAY_MS);
    const recent = await FeedbackThread.countDocuments({ userId, createdAt: mongoose.trusted({ $gte: since }) });
    if (recent >= FEEDBACK_DAILY_LIMIT) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    const now = new Date();
    const thread = await FeedbackThread.create({
      userId,
      username: (session?.user?.name ?? userId).slice(0, 100),
      source: "web",
      category: parsed.data.category,
      guildId: null,
      lang: await getLang(),
      status: "new",
      messages: [{ author: "user", text: parsed.data.text, at: now }],
      unreadForOwner: true,
      unreadForUser: false,
    });
    const threadId = String(thread._id);
    await notifyStaff(
      staffNotification({ threadId, category: parsed.data.category, userId, text: parsed.data.text, source: "web", kind: "new" })
    );
    return NextResponse.json({ success: true, id: threadId });
  } catch (error) {
    console.error("Feedback POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
