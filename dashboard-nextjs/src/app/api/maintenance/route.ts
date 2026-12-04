import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { BotSettings, type BotSettingsDoc } from "@/models/BotControl";

export const dynamic = "force-dynamic";

const CACHE_MS = 30_000;
let cache: { at: number; body: { enabled: boolean; message: string } } | null = null;

/** Stan przerwy technicznej dla banera w panelu (zalogowani). Krótki cache - baner pyta przy każdym wejściu. */
export async function GET() {
  try {
    const now = Date.now();
    if (!cache || now - cache.at > CACHE_MS) {
      await dbConnect();
      const doc = await BotSettings.findOne({ key: "main" }).lean<BotSettingsDoc>();
      cache = {
        at: now,
        body: { enabled: doc?.maintenance?.enabled === true, message: doc?.maintenance?.message ?? "" },
      };
    }
    return NextResponse.json(cache.body);
  } catch {
    return NextResponse.json({ enabled: false, message: "" });
  }
}
