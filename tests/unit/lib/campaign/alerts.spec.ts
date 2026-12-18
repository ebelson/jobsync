import prisma from "@/lib/db";
import {
  followUpMessage,
  isQuietHour,
  newJobMessage,
  newJobsSummary,
  runCampaignForUser,
} from "@/lib/campaign/alerts";

vi.mock("@/lib/db", () => ({
  default: {
    campaignAlert: { findMany: vi.fn(), create: vi.fn(), update: vi.fn(), createMany: vi.fn() },
    job: { findMany: vi.fn() },
    jobStage: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/campaign/store", () => ({ listCampaigns: vi.fn(), loadBotToken: vi.fn() }));

const db = prisma as any;
const NOW = new Date("2026-12-18T10:00:00Z");
const job = (id: string, extra: object = {}) => ({
  id,
  workplaceType: "REMOTE",
  matchScore: 82,
  JobTitle: { label: "Chef de projet <web>" },
  Company: { label: "Acme" },
  Location: { label: "Lyon" },
  JobSource: { label: "HelloWork" },
  ...extra,
});
const campaign = { active: true, startedAt: "2026-12-01T00:00:00Z", followUpDays: 7, telegram: { chatId: "42" } };

describe("messages", () => {
  it("escapes HTML and offers keep and dismiss", () => {
    const { text, keyboard } = newJobMessage(
      { id: "j1", title: "Dev <b>", company: "A&B", location: "Lyon", workplaceType: "REMOTE", matchScore: 80 },
      "al1",
    );
    expect(text).toContain("Dev &lt;b&gt;");
    expect(text).toContain("A&amp;B");
    expect(text).toContain("télétravail");
    expect(keyboard.flat().map((b) => b.callback_data)).toEqual(expect.arrayContaining(["a:al1:keep", "a:al1:dismiss"]));
  });

  it("keeps callback data under Telegram's 64 bytes", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    const { keyboard } = followUpMessage(
      { id, title: "t", company: "c", appliedDate: new Date("2026-12-01"), contacts: [] },
      id,
      NOW,
    );
    for (const b of keyboard.flat()) if (b.callback_data) expect(b.callback_data.length).toBeLessThanOrEqual(64);
  });

  it("summarises long batches", () => {
    const jobs = Array.from({ length: 12 }, (_, i) => ({ id: `j${i}`, title: `T${i}`, company: "C" }));
    expect(newJobsSummary(jobs).text).toContain("12 nouvelles offres");
    expect(newJobsSummary(jobs).text).toContain("… et 2 autres");
  });
});

describe("isQuietHour", () => {
  it.each([
    ["2026-12-18T06:30:00Z", true], // 07:30 in Paris
    ["2026-12-18T07:00:00Z", false], // 08:00
    ["2026-12-18T19:59:00Z", false], // 20:59
    ["2026-12-18T20:00:00Z", true], // 21:00
  ])("%s → %s", (iso, quiet) => {
    expect(isQuietHour(new Date(iso), "Europe/Paris")).toBe(quiet);
  });
});

describe("runCampaignForUser", () => {
  const send = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue({ message_id: 7 });
    db.campaignAlert.findMany.mockResolvedValue([]);
    db.campaignAlert.create.mockImplementation(async ({ data }: any) => ({ id: `al-${data.refId}`, ...data }));
    db.campaignAlert.update.mockImplementation(async ({ where, data }: any) => ({ id: where.id, ...data }));
    db.job.findMany.mockResolvedValue([]);
    db.jobStage.findMany.mockResolvedValue([]);
  });

  it("sends nothing when the campaign is stopped or Telegram is not linked", async () => {
    expect(await runCampaignForUser("u1", { ...campaign, active: false }, send, NOW)).toBe(0);
    expect(await runCampaignForUser("u1", { ...campaign, telegram: {} }, send, NOW)).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect(db.job.findMany).not.toHaveBeenCalled();
  });

  it("alerts each new job once, scoped to the user and the campaign start", async () => {
    db.job.findMany.mockResolvedValueOnce([job("j1"), job("j2")]).mockResolvedValueOnce([]);
    db.campaignAlert.findMany.mockResolvedValueOnce([{ refId: "j1" }]);
    expect(await runCampaignForUser("u1", campaign, send, NOW)).toBe(1);
    const where = db.job.findMany.mock.calls[0][0].where;
    expect(where.userId).toBe("u1");
    expect(where.createdAt.gte).toEqual(new Date(campaign.startedAt));
    expect(db.campaignAlert.create).toHaveBeenCalledWith({ data: { userId: "u1", kind: "new_job", refId: "j2" } });
    expect(db.campaignAlert.update).toHaveBeenCalledWith({ where: { id: "al-j2" }, data: { messageId: 7 } });
  });

  it("follows up after the delay, and again only once a snooze has passed", async () => {
    const applied = { ...job("j3"), appliedDate: new Date("2026-12-05"), contactLinks: [{ Contact: { name: "Claire" } }] };
    const snoozed = { ...job("j4"), appliedDate: new Date("2026-12-05"), contactLinks: [] };
    const handled = { ...job("j5"), appliedDate: new Date("2026-12-05"), contactLinks: [] };
    db.job.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([applied, snoozed, handled]);
    db.campaignAlert.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: "s4", refId: "j4", snoozedUntil: new Date("2026-12-19"), handledAt: null },
        { id: "s5", refId: "j5", snoozedUntil: null, handledAt: new Date() },
      ]);
    expect(await runCampaignForUser("u1", campaign, send, NOW)).toBe(1);
    const where = db.job.findMany.mock.calls[1][0].where;
    expect(where.appliedDate.lte).toEqual(new Date(NOW.getTime() - 7 * 86400000));
    expect(send.mock.calls[0][0]).toContain("Claire");
  });

  it("sends one summary for a large batch", async () => {
    db.job.findMany.mockResolvedValueOnce(Array.from({ length: 8 }, (_, i) => job(`n${i}`))).mockResolvedValueOnce([]);
    expect(await runCampaignForUser("u1", campaign, send, NOW)).toBe(1);
    expect(db.campaignAlert.createMany.mock.calls[0][0].data).toHaveLength(8);
  });
});
