import { describe, it, expect, vi, beforeEach } from "vitest";

const BotGuild = vi.hoisted(() => ({ find: vi.fn() }));
const GuildSettings = vi.hoisted(() => ({ find: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth.config", () => ({ authOptions: {} }));
vi.mock("@/lib/owner", () => ({ OWNER_IDS: ["owner"] }));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
vi.mock("@/models/BotGuild", () => ({ default: BotGuild }));
vi.mock("@/models/GuildSettings", () => ({ default: GuildSettings }));

import { getServerSession } from "next-auth";
import { testSession } from "@/tests/helpers/session";
import { GET } from "@/app/api/owner/bot-guilds/route";

describe("GET /api/owner/bot-guilds", () => {
  beforeEach(() => {
    BotGuild.find.mockReset().mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: () =>
            Promise.resolve([
              { guildId: "1", name: "GameZone", memberCount: 1177, present: true, updatedAt: new Date("2026-12-03T10:00:00Z") },
              { guildId: "2", name: "Old", memberCount: 3, present: false, leftAt: new Date("2026-12-01T00:00:00Z") },
            ]),
        }),
      }),
    });
    GuildSettings.find.mockReset().mockReturnValue({ lean: () => Promise.resolve([{ guildId: "2", language: "en" }]) });
  });

  it("returns every server with its language for the bot owner", async () => {
    vi.mocked(getServerSession).mockResolvedValue(testSession("owner"));
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.guilds).toHaveLength(2);
    expect(json.guilds[0]).toMatchObject({ id: "1", name: "GameZone", memberCount: 1177, present: true, language: "pl" });
    expect(json.guilds[1]).toMatchObject({ id: "2", present: false, language: "en" });
    expect(json.syncedAt).toBe("2026-12-03T10:00:00.000Z");
  });

  it("refuses everyone else and anonymous users", async () => {
    vi.mocked(getServerSession).mockResolvedValue(testSession("someone"));
    expect((await GET()).status).toBe(403);
    vi.mocked(getServerSession).mockResolvedValue(null as never);
    expect((await GET()).status).toBe(401);
    expect(BotGuild.find).not.toHaveBeenCalled();
  });
});
