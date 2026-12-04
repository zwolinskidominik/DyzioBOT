import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import { parseJsonBody } from "@/lib/apiValidation";
import dbConnect from "@/lib/mongodb";
import { isObjectId, threadDetail } from "@/lib/feedbackView";
import FeedbackThread, { FEEDBACK_STATUSES, type FeedbackThreadDoc } from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    status: z.enum(FEEDBACK_STATUSES).optional(),
    ownerNote: z.string().max(2000).optional(),
  })
  .refine((v) => v.status !== undefined || v.ownerNote !== undefined);

/** Wątek do podglądu - otwarcie oznacza go jako przeczytany przez zespół. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const { id } = await params;
    if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await dbConnect();
    const thread = await FeedbackThread.findOneAndUpdate(
      { _id: id },
      { $set: { unreadForOwner: false } },
      { returnDocument: "after", timestamps: false }
    ).lean<FeedbackThreadDoc>();
    if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ thread: threadDetail(thread, true) });
  } catch (error) {
    console.error("Inbox thread GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Zmiana statusu albo notatki zespołu (notatka nigdy nie trafia do użytkownika). */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const { id } = await params;
    if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const parsed = await parseJsonBody(request, patchSchema);
    if (!parsed.ok) return parsed.response;

    const set: Record<string, string> = {};
    if (parsed.data.status !== undefined) set.status = parsed.data.status;
    if (parsed.data.ownerNote !== undefined) set.ownerNote = parsed.data.ownerNote;

    await dbConnect();
    const result = await FeedbackThread.updateOne({ _id: id }, { $set: set });
    if (result.matchedCount === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Inbox thread PATCH error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
