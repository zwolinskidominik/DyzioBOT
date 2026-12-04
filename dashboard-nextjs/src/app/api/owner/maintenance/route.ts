import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import { parseJsonBody } from "@/lib/apiValidation";
import dbConnect from "@/lib/mongodb";
import { BotSettings, type BotSettingsDoc } from "@/models/BotControl";

export const dynamic = "force-dynamic";

const maintenanceSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(300),
});

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    await dbConnect();
    const doc = await BotSettings.findOne({ key: "main" }).lean<BotSettingsDoc>();
    return NextResponse.json({
      enabled: doc?.maintenance?.enabled === true,
      message: doc?.maintenance?.message ?? "",
      updatedAt: doc?.updatedAt ?? null,
    });
  } catch (error) {
    console.error("Maintenance GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Przerwa techniczna: baner w panelu + krótka odpowiedź bota na komendy (bot czyta co ~30 s). */
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const parsed = await parseJsonBody(request, maintenanceSchema);
    if (!parsed.ok) return parsed.response;

    await dbConnect();
    await BotSettings.updateOne(
      { key: "main" },
      { $set: { "maintenance.enabled": parsed.data.enabled, "maintenance.message": parsed.data.message } },
      { upsert: true }
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Maintenance PUT error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
