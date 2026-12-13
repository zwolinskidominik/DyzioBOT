import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { getGameZoneMember, searchGameZoneMembers } from "@/lib/awards";
import { searchTwitchGames } from "@/lib/twitchApi";

export const dynamic = "force-dynamic";

/** Podpowiedzi członków GameZone do pól głosowania - tylko dla członków serwera. */
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const member = await getGameZoneMember(userId);
    if (member === "error") return NextResponse.json({ error: "discord_unavailable" }, { status: 503 });
    if (!member) return NextResponse.json({ error: "not_member" }, { status: 403 });

    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").slice(0, 50);

    // Gry: podpowiedzi z Twitcha (każda gra z kategorii Twitch, z okładką).
    if (url.searchParams.get("type") === "game") {
      const games = await searchTwitchGames(q).catch(() => null);
      if (games === null) return NextResponse.json({ error: "twitch_unavailable" }, { status: 503 });
      return NextResponse.json({
        members: games.map((g) => ({ id: g.id, name: g.name, username: "", avatar: g.boxArt })),
      });
    }
    const members = await searchGameZoneMembers(q);
    if (members === null) return NextResponse.json({ error: "discord_unavailable" }, { status: 503 });
    return NextResponse.json({ members });
  } catch (error) {
    console.error("Awards members GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
