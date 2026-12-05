import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { parseJsonBody } from "@/lib/apiValidation";
import { notifyStaff, staffNotification } from "@/lib/hqDiscord";
import { isObjectId } from "@/lib/feedbackView";
import dbConnect from "@/lib/mongodb";
import FeedbackThread, {
  FEEDBACK_REPLY_HOURLY_LIMIT,
  FEEDBACK_TEXT_MAX,
  FEEDBACK_THREAD_MAX_MESSAGES,
  type FeedbackThreadDoc,
} from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };
const HOUR_MS = 60 * 60 * 1000;

const replySchema = z.object({ text: z.string().trim().min(1).max(FEEDBACK_TEXT_MAX) });

/** Odpowiedź użytkownika we własnym wątku (IDOR: wątek szukany po _id ORAZ userId z sesji). */
export async function POST(request: Request, { params }: Params) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const parsed = await parseJsonBody(request, replySchema);
    if (!parsed.ok) return parsed.response;

    await dbConnect();
    const thread = await FeedbackThread.findOne({ _id: id, userId }).lean<FeedbackThreadDoc>();
    if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const now = Date.now();
    const lastHour = thread.messages.filter((m) => m.author === "user" && now - new Date(m.at).getTime() < HOUR_MS).length;
    if (lastHour >= FEEDBACK_REPLY_HOURLY_LIMIT || thread.messages.length >= FEEDBACK_THREAD_MAX_MESSAGES) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    await FeedbackThread.updateOne(
      { _id: id, userId },
      {
        $push: { messages: { author: "user", text: parsed.data.text, at: new Date(now) } },
        $set: { unreadForOwner: true, unreadForUser: false, ...(thread.status === "resolved" ? { status: "open" } : {}) },
      }
    );
    await notifyStaff(
      staffNotification({ threadId: id, category: thread.category, userId, text: parsed.data.text, source: "web", kind: "reply" })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Feedback reply POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Oznaczenie odpowiedzi zespołu jako przeczytanej (otwarcie wątku w widżecie). */
export async function PATCH(_request: Request, { params }: Params) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await dbConnect();
    await FeedbackThread.updateOne({ _id: id, userId }, { $set: { unreadForUser: false } }, { timestamps: false });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Feedback PATCH error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
