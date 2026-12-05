import { describe, it, expect, vi, beforeEach } from "vitest";

const FeedbackThread = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  countDocuments: vi.fn(),
  create: vi.fn(),
  updateOne: vi.fn(),
}));
const BotBlacklist = vi.hoisted(() => ({ updateOne: vi.fn(), deleteOne: vi.fn(), find: vi.fn() }));
const discord = vi.hoisted(() => ({
  sendChannelMessage: vi.fn(),
  notifyStaff: vi.fn(),
  leaveGuild: vi.fn(),
  staffNotification: vi.fn(() => ({})),
}));

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth.config", () => ({ authOptions: {} }));
vi.mock("@/lib/owner", () => ({ OWNER_IDS: ["111111111111111111"] }));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
vi.mock("@/i18n/server", () => ({ getLang: vi.fn().mockResolvedValue("pl") }));
vi.mock("@/i18n/apiServer", () => ({ getApiMessages: vi.fn().mockResolvedValue({ t: { errors: { invalidData: "x" } } }) }));
vi.mock("@/lib/hqDiscord", () => discord);
vi.mock("@/models/FeedbackThread", async (orig) => ({ ...(await orig<object>()), default: FeedbackThread }));
vi.mock("@/models/BotControl", async (orig) => ({ ...(await orig<object>()), BotBlacklist }));
vi.mock("@/models/BotGuild", () => ({ default: { find: vi.fn() } }));

import { getServerSession } from "next-auth";
import { testSession } from "@/tests/helpers/session";
import { GET as feedbackGet, POST as feedbackPost } from "@/app/api/feedback/route";
import { POST as feedbackReply } from "@/app/api/feedback/[id]/route";
import { POST as announce } from "@/app/api/owner/announcements/route";
import { POST as blacklistAdd } from "@/app/api/owner/blacklist/route";
import { GET as inboxGet } from "@/app/api/owner/inbox/route";
import { GET as notificationsGet } from "@/app/api/notifications/route";

const OWNER = "111111111111111111";
const THREAD_ID = "64b7f0c2a1e4d3b2c1a09f87";
const json = (body: unknown) => new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });
const asUser = (id: string | null) => vi.mocked(getServerSession).mockResolvedValue((id ? testSession(id) : null) as never);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("Deezy HQ owner APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    discord.sendChannelMessage.mockResolvedValue({ ok: true, id: "m1" });
    discord.notifyStaff.mockResolvedValue({ ok: true, id: "m2" });
    discord.leaveGuild.mockResolvedValue(true);
    BotBlacklist.updateOne.mockResolvedValue({});
    FeedbackThread.find.mockReturnValue({ sort: () => ({ limit: () => ({ lean: () => Promise.resolve([]) }) }) });
  });

  it("refuses non-owners and anonymous users", async () => {
    asUser("222222222222222222");
    expect((await inboxGet(new Request("http://localhost/api/owner/inbox"))).status).toBe(403);
    expect((await announce(json({ target: "changelog", content: "hi", embed: false }))).status).toBe(403);
    expect((await blacklistAdd(json({ type: "user", targetId: "333333333333333333" }))).status).toBe(403);
    asUser(null);
    expect((await inboxGet(new Request("http://localhost/api/owner/inbox"))).status).toBe(401);
    expect(discord.sendChannelMessage).not.toHaveBeenCalled();
  });

  it("sends announcements only to whitelisted channels", async () => {
    asUser(OWNER);
    expect((await announce(json({ target: "1563365697784913933", content: "hi", embed: false }))).status).toBe(400);
    expect((await announce(json({ target: "changelog", content: "x".repeat(2001), embed: false }))).status).toBe(400);
    const res = await announce(json({ target: "changelog", content: "Hello `@everyone`", embed: false }));
    expect(res.status).toBe(200);
    expect(discord.sendChannelMessage).toHaveBeenCalledWith("1563365697357221995", { content: "Hello `@everyone`" });
  });

  it("blacklists a guild, leaves it and protects the owner", async () => {
    asUser(OWNER);
    expect((await blacklistAdd(json({ type: "user", targetId: OWNER }))).status).toBe(400);
    expect((await blacklistAdd(json({ type: "guild", targetId: "1563365696153329766" }))).status).toBe(400);
    const res = await blacklistAdd(json({ type: "guild", targetId: "444444444444444444", reason: "spam" }));
    expect(res.status).toBe(200);
    expect(discord.leaveGuild).toHaveBeenCalledWith("444444444444444444");
    expect(await res.json()).toEqual({ success: true, left: true });
  });
});

describe("Help widget API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    discord.notifyStaff.mockResolvedValue({ ok: true, id: "m2" });
    FeedbackThread.countDocuments.mockResolvedValue(0);
    FeedbackThread.create.mockResolvedValue({ _id: THREAD_ID });
    FeedbackThread.updateOne.mockResolvedValue({});
    FeedbackThread.find.mockReturnValue({ sort: () => ({ limit: () => ({ lean: () => Promise.resolve([]) }) }) });
  });

  it("requires login", async () => {
    asUser(null);
    expect((await feedbackGet()).status).toBe(401);
    expect((await feedbackPost(json({ category: "bug", text: "Coś nie działa w logach" }))).status).toBe(401);
  });

  it("lists only my threads", async () => {
    asUser("555555555555555555");
    await feedbackGet();
    expect(FeedbackThread.find).toHaveBeenCalledWith({ userId: "555555555555555555" });
  });

  it("creates a thread with userId from the session and notifies the team", async () => {
    asUser("555555555555555555");
    const res = await feedbackPost(json({ category: "bug", text: "Coś nie działa w logach", userId: "666666666666666666" }));
    expect(res.status).toBe(200);
    const doc = FeedbackThread.create.mock.calls[0][0];
    expect(doc.userId).toBe("555555555555555555");
    expect(doc.source).toBe("web");
    expect(discord.notifyStaff).toHaveBeenCalled();
  });

  it("enforces the daily limit and minimum length", async () => {
    asUser("555555555555555555");
    expect((await feedbackPost(json({ category: "bug", text: "krótko" }))).status).toBe(400);
    FeedbackThread.countDocuments.mockResolvedValue(5);
    expect((await feedbackPost(json({ category: "bug", text: "Coś nie działa w logach" }))).status).toBe(429);
    expect(FeedbackThread.create).not.toHaveBeenCalled();
  });

  it("does not let users reply in someone else's thread", async () => {
    asUser("555555555555555555");
    FeedbackThread.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });
    const res = await feedbackReply(json({ text: "hej" }), params(THREAD_ID));
    expect(res.status).toBe(404);
    expect(FeedbackThread.findOne).toHaveBeenCalledWith({ _id: THREAD_ID, userId: "555555555555555555" });
    expect(FeedbackThread.updateOne).not.toHaveBeenCalled();
    expect((await feedbackReply(json({ text: "hej" }), params("not-an-id"))).status).toBe(404);
  });

  it("limits replies per hour", async () => {
    asUser("555555555555555555");
    const now = new Date();
    FeedbackThread.findOne.mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: THREAD_ID,
          userId: "555555555555555555",
          status: "open",
          category: "bug",
          messages: Array.from({ length: 10 }, () => ({ author: "user", text: "x", at: now })),
        }),
    });
    expect((await feedbackReply(json({ text: "jeszcze raz" }), params(THREAD_ID))).status).toBe(429);
  });
});

describe("Notification bell API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    FeedbackThread.countDocuments.mockResolvedValue(2);
  });

  it("requires login", async () => {
    asUser(null);
    expect((await notificationsGet()).status).toBe(401);
  });

  it("counts only my replies for regular users and never the owner inbox", async () => {
    asUser("555555555555555555");
    const json = await (await notificationsGet()).json();
    expect(json).toEqual({ replies: 2, inbox: 0, isOwner: false });
    expect(FeedbackThread.countDocuments).toHaveBeenCalledTimes(1);
    expect(FeedbackThread.countDocuments).toHaveBeenCalledWith({ userId: "555555555555555555", unreadForUser: true });
  });

  it("adds unread inbox threads for the bot owner", async () => {
    asUser(OWNER);
    const json = await (await notificationsGet()).json();
    expect(json).toEqual({ replies: 2, inbox: 2, isOwner: true });
    expect(FeedbackThread.countDocuments).toHaveBeenCalledWith({ unreadForOwner: true });
  });
});
