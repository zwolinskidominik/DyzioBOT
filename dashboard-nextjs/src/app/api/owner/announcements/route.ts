import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth.config";
import { requireBotOwner } from "@/lib/requireBotOwner";
import { hexColor, parseJsonBody } from "@/lib/apiValidation";
import { ANNOUNCE_TARGETS, DISCORD_EMBED_DESCRIPTION_MAX, DISCORD_MESSAGE_MAX, SUPPORT_CHANNELS } from "@/lib/hq";
import { sendChannelMessage } from "@/lib/hqDiscord";

export const dynamic = "force-dynamic";

const announceSchema = z
  .object({
    target: z.enum(ANNOUNCE_TARGETS),
    content: z.string().trim().min(1).max(DISCORD_EMBED_DESCRIPTION_MAX),
    embed: z.boolean(),
    color: hexColor.optional(),
  })
  .refine((v) => v.embed || v.content.length <= DISCORD_MESSAGE_MAX, { path: ["content"] });

/**
 * Changelog / ogłoszenie na serwerze wsparcia przez bota. Kanał tylko z whitelisty (nigdy ID z body),
 * bez pingów - `@everyone` w treści zostaje zwykłym tekstem.
 */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const ownerError = requireBotOwner(session);
    if (ownerError) return ownerError;
    const parsed = await parseJsonBody(request, announceSchema);
    if (!parsed.ok) return parsed.response;

    const { target, content, embed, color } = parsed.data;
    const payload = embed
      ? { embeds: [{ description: content, color: parseInt((color ?? "#5865F2").slice(1), 16) }] }
      : { content };
    const result = await sendChannelMessage(SUPPORT_CHANNELS[target], payload);
    if (!result.ok) return NextResponse.json({ error: "Discord error", status: result.status }, { status: 502 });
    return NextResponse.json({ success: true, messageId: result.id });
  } catch (error) {
    console.error("Announcement POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
