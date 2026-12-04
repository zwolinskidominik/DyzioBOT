import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import { parseJsonBody } from "@/lib/apiValidation";
import { replyDm, sendDirectMessage } from "@/lib/hqDiscord";
import dbConnect from "@/lib/mongodb";
import { isObjectId } from "@/lib/feedbackView";
import FeedbackThread, { FEEDBACK_TEXT_MAX, type FeedbackThreadDoc } from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

const replySchema = z.object({ text: z.string().trim().min(1).max(FEEDBACK_TEXT_MAX) });

/**
 * Odpowiedź zespołu: zapis w wątku (widać ją w widżecie Pomoc) + DM od bota. Brak DM (zamknięte
 * wiadomości prywatne) nie cofa odpowiedzi - panel dostaje dmDelivered: false.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const { id } = await params;
    if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const parsed = await parseJsonBody(request, replySchema);
    if (!parsed.ok) return parsed.response;

    await dbConnect();
    const thread = await FeedbackThread.findOneAndUpdate(
      { _id: id },
      {
        $push: { messages: { author: "owner", text: parsed.data.text, at: new Date() } },
        $set: { status: "open", unreadForUser: true, unreadForOwner: false },
      },
      { returnDocument: "after" }
    ).lean<FeedbackThreadDoc>();
    if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const dm = await sendDirectMessage(thread.userId, replyDm({ lang: thread.lang, text: parsed.data.text }));
    return NextResponse.json({ success: true, dmDelivered: dm.ok });
  } catch (error) {
    console.error("Inbox reply POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
