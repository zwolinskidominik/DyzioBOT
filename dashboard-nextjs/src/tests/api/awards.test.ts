import { describe, it, expect, vi, beforeEach } from "vitest";

const AwardsVote = vi.hoisted(() => ({ findOne: vi.fn(), updateOne: vi.fn() }));
const member = vi.hoisted(() => ({ value: { nick: "Tester" } as { nick: string } | null | "error", open: true }));

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth.config", () => ({ authOptions: {} }));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
vi.mock("@/i18n/apiServer", () => ({ getApiMessages: vi.fn().mockResolvedValue({ t: { errors: { invalidData: "x" } } }) }));
vi.mock("@/models/AwardsVote", () => ({ default: AwardsVote }));
vi.mock("@/lib/awards", async (orig) => ({
  ...(await orig<object>()),
  getGameZoneMember: vi.fn(async () => member.value),
  awardsOpen: () => member.open,
}));

import { getServerSession } from "next-auth";
import { testSession } from "@/tests/helpers/session";
import { GET, PUT } from "@/app/api/awards/route";

const put = (body: unknown) => PUT(new Request("http://localhost", { method: "PUT", body: JSON.stringify(body) }));

describe("GameZone Awards API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    member.value = { nick: "Tester" };
    member.open = true;
    AwardsVote.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });
    AwardsVote.updateOne.mockResolvedValue({});
    vi.mocked(getServerSession).mockResolvedValue(testSession("555555555555555555"));
  });

  it("requires login and GameZone membership", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null as never);
    expect((await GET()).status).toBe(401);
    vi.mocked(getServerSession).mockResolvedValue(testSession("555555555555555555"));
    member.value = null;
    expect((await GET()).status).toBe(403);
    expect((await put({ nick: "x", answers: {}, quotes: [] })).status).toBe(403);
    expect(AwardsVote.updateOne).not.toHaveBeenCalled();
  });

  it("saves one vote per user with userId from the session and drops empty answers", async () => {
    const res = await put({ nick: "Tester", answers: { game: "CS2", mvp: "" }, quotes: [3, 1, 3] });
    expect(res.status).toBe(200);
    const [filter, update] = AwardsVote.updateOne.mock.calls[0];
    expect(filter).toEqual({ edition: "2026", userId: "555555555555555555" });
    expect(update.$set.answers).toEqual({ game: "CS2" });
    expect(update.$set.quotes).toEqual([1, 3]);
  });

  it("rejects unknown categories, bad quotes and votes after the deadline", async () => {
    expect((await put({ nick: "T", answers: { hacked: "x" }, quotes: [] })).status).toBe(400);
    expect((await put({ nick: "T", answers: {}, quotes: [999] })).status).toBe(400);
    member.open = false;
    expect((await put({ nick: "T", answers: {}, quotes: [] })).status).toBe(403);
  });
});
