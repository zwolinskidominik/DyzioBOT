import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn<typeof fetch>();
const token = { access_token: "test-token", expires_in: 3600 };
const user = {
  id: "123",
  login: "ostry_wojti",
  display_name: "ostry_wojti",
  profile_image_url: "https://example.com/avatar.png",
};

beforeEach(() => {
  vi.resetModules();
  request.mockReset();
  vi.stubGlobal("fetch", request);
  vi.stubEnv("TWITCH_CLIENT_ID", "test-client");
  vi.stubEnv("TWITCH_CLIENT_SECRET", "test-secret");
  vi.stubEnv("TWITCH_BOT_CLIENT_ID", undefined);
  vi.stubEnv("TWITCH_BOT_CLIENT_SECRET", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("validateTwitchUser", () => {
  it("reports unavailable validation when the client ID is missing", async () => {
    vi.stubEnv("TWITCH_CLIENT_ID", undefined);
    const { validateTwitchUser } = await import("@/lib/twitchApi");

    await expect(validateTwitchUser("ostry_wojti")).rejects.toThrow("Twitch client ID is missing");
    expect(request).not.toHaveBeenCalled();
  });

  it("returns null when Twitch successfully responds with an empty result", async () => {
    request.mockResolvedValueOnce(Response.json(token)).mockResolvedValueOnce(Response.json({ data: [] }));
    const { validateTwitchUser } = await import("@/lib/twitchApi");

    await expect(validateTwitchUser("ostry_wojti")).resolves.toBeNull();
  });

  it("uses the complete bot credential pair and batches distinct normalized logins", async () => {
    vi.stubEnv("TWITCH_CLIENT_SECRET", undefined);
    vi.stubEnv("TWITCH_BOT_CLIENT_ID", "bot-client");
    vi.stubEnv("TWITCH_BOT_CLIENT_SECRET", "bot-secret");
    request.mockResolvedValueOnce(Response.json(token)).mockResolvedValueOnce(Response.json({ data: [user] }));
    const { fetchTwitchUsers } = await import("@/lib/twitchApi");

    await expect(fetchTwitchUsers([" Ostry_Wojti ", "ostry_wojti", "another_login"])).resolves.toEqual([user]);
    expect(request.mock.calls[0]?.[1]?.body?.toString()).toContain("client_id=bot-client");
    expect(request).toHaveBeenLastCalledWith(
      "https://api.twitch.tv/helix/users?login=ostry_wojti&login=another_login",
      expect.objectContaining({ headers: expect.objectContaining({ "Client-Id": "bot-client" }) }),
    );
  });

  it("looks up the normalized login and returns the Twitch user", async () => {
    request.mockResolvedValueOnce(Response.json(token)).mockResolvedValueOnce(Response.json({ data: [user] }));
    const { validateTwitchUser } = await import("@/lib/twitchApi");

    await expect(validateTwitchUser(" Ostry_Wojti ")).resolves.toEqual(user);
    expect(request).toHaveBeenLastCalledWith(
      "https://api.twitch.tv/helix/users?login=ostry_wojti",
      expect.any(Object),
    );
  });

  it("stops after the refreshed token is also rejected", async () => {
    request
      .mockResolvedValueOnce(Response.json(token))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json(token))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    const { validateTwitchUser } = await import("@/lib/twitchApi");

    await expect(validateTwitchUser("ostry_wojti")).rejects.toThrow("Twitch API error: 401");
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("leaves a longer rate-limit reset to the caller's fallback", async () => {
    const reset = String(Math.ceil(Date.now() / 1000) + 60);
    request.mockResolvedValueOnce(Response.json(token)).mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Ratelimit-Reset": reset } }),
    );
    const { validateTwitchUser } = await import("@/lib/twitchApi");

    await expect(validateTwitchUser("ostry_wojti")).rejects.toThrow("Twitch API error: 429");
    expect(request).toHaveBeenCalledTimes(2);
  });
});
