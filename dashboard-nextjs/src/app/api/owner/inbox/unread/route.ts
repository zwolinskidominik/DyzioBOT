import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import dbConnect from "@/lib/mongodb";
import FeedbackThread from "@/models/FeedbackThread";

export const dynamic = "force-dynamic";

/** Licznik nieprzeczytanych zgłoszeń dla bocznego menu Deezy HQ. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    await dbConnect();
    const unread = await FeedbackThread.countDocuments({ unreadForOwner: true });
    return NextResponse.json({ unread });
  } catch (error) {
    console.error("Inbox unread GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
