import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { GET } from "@/app/api/guild/[guildId]/streamers/route";
import { testSession } from "@/tests/helpers/session";

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  bulkWrite: vi.fn(),
  fetchTwitchUsers: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth.config", () => ({ authOptions: {} }));
vi.mock("@/lib/requireGuildAccess", () => ({ requireGuildAccess: vi.fn() }));
vi.mock("@/lib/twitchApi", () => ({
  MAX_TWITCH_USER_LOGINS: 100,
  fetchTwitchUsers: mocks.fetchTwitchUsers,
  validateTwitchUser: vi.fn(),
}));
vi.mock("mongoose", () => ({
  default: {
    Schema: class {},
    models: {},
    model: () => ({ find: mocks.find, bulkWrite: mocks.bulkWrite }),
    connection: { readyState: 1 },
  },
}));

const guildId = "100000000000000001";
const avatarUrl = "https://static-cdn.jtvnw.net/jtv_user_pictures/channel.png";

function getStreamers() {
  const request = new NextRequest(`http://localhost/api/guild/${guildId}/streamers`);
  return GET(request, { params: Promise.resolve({ guildId }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getServerSession).mockResolvedValue(testSession("u1"));
});

describe("Twitch avatars for saved streamers", () => {
  it("returns and caches the avatar for an existing offline streamer", async () => {
    mocks.find.mockReturnValue({
      lean: async () => [{ _id: "row1", twitchChannel: "ostry_wojti", isLive: false }],
    });
    mocks.fetchTwitchUsers.mockResolvedValue([{ login: "ostry_wojti", profile_image_url: avatarUrl }]);

    const response = await getStreamers();

    expect(await response.json()).toEqual([{
      _id: "row1", twitchChannel: "ostry_wojti", isLive: false, avatarUrl,
    }]);
    expect(mocks.find).toHaveBeenCalledWith({ guildId, active: true });
    expect(mocks.fetchTwitchUsers).toHaveBeenCalledWith(["ostry_wojti"]);
    expect(mocks.bulkWrite).toHaveBeenCalledWith([{
      updateOne: {
        filter: { guildId, _id: "row1", twitchChannel: "ostry_wojti", avatarUrl: null },
        update: { $set: { avatarUrl } },
      },
    }]);
  });

  it("skips Twitch lookups for cached avatars", async () => {
    mocks.find.mockReturnValue({ lean: async () => [{ twitchChannel: "ostry_wojti", avatarUrl }] });

    expect((await getStreamers()).status).toBe(200);
    expect(mocks.fetchTwitchUsers).not.toHaveBeenCalled();
  });
});
