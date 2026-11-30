import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { PATCH, POST } from "@/app/api/guild/[guildId]/reaction-roles/route";
import { testSession } from "@/tests/helpers/session";

const mocks = vi.hoisted(() => ({
  findSettings: vi.fn(),
  createPanel: vi.fn(),
  findPanel: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth.config", () => ({ authOptions: {} }));
vi.mock("@/lib/requireGuildAccess", () => ({ requireGuildAccess: vi.fn() }));
vi.mock("@/lib/guildChannels", () => ({ requireChannelsInGuild: vi.fn() }));
vi.mock("@/models/GuildSettings", () => ({
  default: { findOne: mocks.findSettings },
}));
vi.mock("mongoose", () => ({
  default: {
    Schema: class {},
    models: {},
    model: () => ({ create: mocks.createPanel, findOne: mocks.findPanel }),
    connection: { readyState: 1 },
  },
}));

const guildId = "100000000000000001";
const channelId = "100000000000000002";
const messageId = "100000000000000003";
const newMessageId = "100000000000000004";
const roleId = "100000000000000005";
const reactions = [{ emoji: "✅", roleId, description: "Polski opis" }];
const params = { params: Promise.resolve({ guildId }) };

function request(method: "POST" | "PATCH", body: object) {
  return new NextRequest(`http://localhost/api/guild/${guildId}/reaction-roles`, {
    method,
    headers: { "Content-Type": "application/json", "Accept-Language": "pl" },
    body: JSON.stringify(body),
  });
}

function stubSettings(settings: { language: string } | null) {
  mocks.findSettings.mockReturnValue({
    select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(settings) }),
  });
}

function stubExistingPanel(title: string) {
  const panel = {
    channelId,
    messageId,
    title,
    reactions,
    embedColor: "#5865F2",
    save: vi.fn(),
    toObject: () => ({}),
  };
  mocks.findPanel.mockResolvedValue(panel);
  return panel;
}

const discordFetch = vi.fn<typeof fetch>();

function sentMessage() {
  const body = discordFetch.mock.calls.find(([, options]) => options?.method === "POST")?.[1]?.body;
  expect(typeof body).toBe("string");
  return JSON.parse(String(body));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.mocked(getServerSession).mockResolvedValue(testSession("u1"));
  mocks.createPanel.mockResolvedValue({ toObject: () => ({ messageId: newMessageId }) });
  discordFetch.mockImplementation(async (_url, options) => (
    options?.method === "POST" ? Response.json({ id: newMessageId }) : new Response(null, { status: 204 })
  ));
  vi.stubGlobal("fetch", discordFetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("reaction role panel language", () => {
  it("uses the English server setting for new embeds with a Polish dashboard", async () => {
    stubSettings({ language: "en" });

    const response = POST(request("POST", { channelId, reactions }), params);
    await vi.runAllTimersAsync();

    expect((await response).status).toBe(200);
    expect(mocks.findSettings).toHaveBeenCalledWith({ guildId });
    expect(sentMessage()).toEqual({
      embeds: [{
        title: "Choose your role",
        description: `✅ - <@&${roleId}> • Polski opis`,
        color: 0x5865F2,
        footer: { text: "Click a reaction to get a role!" },
      }],
      allowed_mentions: { parse: [] },
    });
  });

  it("uses Polish defaults when the server has no language setting", async () => {
    stubSettings(null);

    const response = POST(request("POST", { channelId, reactions }), params);
    await vi.runAllTimersAsync();

    expect((await response).status).toBe(200);
    expect(sentMessage().embeds[0]).toMatchObject({
      title: "Wybierz swoją rolę",
      footer: { text: "Kliknij reakcję, aby otrzymać rolę!" },
    });
  });

  it("keeps a saved title when resending and localizes the footer", async () => {
    stubSettings({ language: "en" });
    stubExistingPanel("Wybierz swoją rolę");

    const response = PATCH(request("PATCH", { messageId }), params);
    await vi.runAllTimersAsync();

    expect((await response).status).toBe(200);
    expect(sentMessage().embeds[0]).toMatchObject({
      title: "Wybierz swoją rolę",
      footer: { text: "Click a reaction to get a role!" },
    });
  });

  it("restores the localized default when the custom title is cleared", async () => {
    stubSettings({ language: "en" });
    const panel = stubExistingPanel("Mój tytuł");

    const response = PATCH(request("PATCH", { messageId, title: "" }), params);
    await vi.runAllTimersAsync();

    expect((await response).status).toBe(200);
    expect(sentMessage().embeds[0].title).toBe("Choose your role");
    expect(panel.title).toBeUndefined();
  });
});
