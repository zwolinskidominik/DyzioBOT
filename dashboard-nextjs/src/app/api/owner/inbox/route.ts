import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import { threadSummary } from "@/lib/feedbackView";
import FeedbackThread, { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, type FeedbackThreadDoc } from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

/** Skrzynka Deezy HQ: lista zgłoszeń (filtr statusu i typu z whitelisty). */
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;

    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const category = url.searchParams.get("category");
    const filter: Record<string, unknown> = {};
    if (status === "active") filter.status = mongoose.trusted({ $in: ["new", "open"] });
    else if (status && (FEEDBACK_STATUSES as readonly string[]).includes(status)) filter.status = status;
    if (category && (FEEDBACK_CATEGORIES as readonly string[]).includes(category)) filter.category = category;

    await dbConnect();
    const threads = await FeedbackThread.find(filter).sort({ updatedAt: -1 }).limit(200).lean<FeedbackThreadDoc[]>();
    return NextResponse.json({ threads: threads.map(threadSummary) });
  } catch (error) {
    console.error("Inbox GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
