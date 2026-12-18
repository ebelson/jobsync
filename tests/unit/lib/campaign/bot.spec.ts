import prisma from "@/lib/db";
import { handleUpdate } from "@/lib/campaign/bot";
import { getCampaign, saveCampaign } from "@/lib/campaign/store";
import { answerCallback, sendMessage } from "@/lib/campaign/telegram";
import { draftFollowUp } from "@/lib/campaign/followUpDraft";
import { changeJobStatus } from "@/lib/jobs/timeline";

vi.mock("@/lib/db", () => ({
  default: {
    campaignAlert: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
    job: { findFirst: vi.fn(), update: vi.fn() },
    jobStatus: { findUnique: vi.fn() },
    note: { create: vi.fn() },
  },
}));
vi.mock("@/lib/campaign/store", () => ({
  getCampaign: vi.fn(),
  saveCampaign: vi.fn(),
  listBotUsers: vi.fn(),
  loadBotToken: vi.fn(),
}));
vi.mock("@/lib/campaign/telegram", () => ({
  answerCallback: vi.fn(),
  editKeyboard: vi.fn().mockResolvedValue(undefined),
  sendMessage: vi.fn(),
  getUpdates: vi.fn(),
  esc: (s: string) => s,
}));
vi.mock("@/lib/campaign/followUpDraft", () => ({ draftFollowUp: vi.fn() }));
vi.mock("@/lib/jobs/timeline", () => ({ changeJobStatus: vi.fn() }));

const db = prisma as any;
const base = { active: false, followUpDays: 7 };
const msg = (text: string, chatId = 42, type = "private") => ({
  update_id: 1,
  message: { message_id: 1, chat: { id: chatId, type }, text },
});
const cb = (data: string, chatId = 42) => ({
  update_id: 2,
  callback_query: { id: "cb1", from: { id: 1 }, data, message: { message_id: 9, chat: { id: chatId, type: "private" } } },
});

describe("linking", () => {
  beforeEach(() => vi.clearAllMocks());

  it("links the chat that sends the right code", async () => {
    vi.mocked(getCampaign).mockResolvedValue({ ...base, telegram: { botUsername: "b", linkCode: "abc" } });
    await handleUpdate("u1", "tok", msg("/start abc"));
    expect(saveCampaign).toHaveBeenCalledWith("u1", { telegram: { botUsername: "b", chatId: "42", linkCode: undefined } });
  });

  it("refuses a wrong code or a group chat", async () => {
    vi.mocked(getCampaign).mockResolvedValue({ ...base, telegram: { linkCode: "abc" } });
    await handleUpdate("u1", "tok", msg("/start nope"));
    await handleUpdate("u1", "tok", msg("/start abc", -5, "group"));
    expect(saveCampaign).not.toHaveBeenCalled();
  });

  it("ignores messages and buttons from any other chat", async () => {
    vi.mocked(getCampaign).mockResolvedValue({ ...base, telegram: { chatId: "42" } });
    await handleUpdate("u1", "tok", msg("/arreter", 99));
    await handleUpdate("u1", "tok", cb("a:al1:done", 99));
    expect(sendMessage).not.toHaveBeenCalled();
    expect(saveCampaign).not.toHaveBeenCalled();
    expect(db.campaignAlert.findFirst).not.toHaveBeenCalled();
  });
});

describe("commands and buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCampaign).mockResolvedValue({ ...base, active: true, telegram: { chatId: "42" } });
    db.campaignAlert.findFirst.mockResolvedValue({ id: "al1", userId: "u1", refId: "j1", kind: "follow_up" });
  });

  it("stops the campaign on /arreter", async () => {
    await handleUpdate("u1", "tok", msg("/arreter"));
    expect(saveCampaign).toHaveBeenCalledWith("u1", expect.objectContaining({ active: false }));
  });

  it("looks the alert up for this user only", async () => {
    await handleUpdate("u1", "tok", cb("a:al1:drop"));
    expect(db.campaignAlert.findFirst).toHaveBeenCalledWith({ where: { id: "al1", userId: "u1" } });
    expect(db.campaignAlert.update).toHaveBeenCalledWith({
      where: { id: "al1" },
      data: expect.objectContaining({ action: "drop", handledAt: expect.any(Date) }),
    });
  });

  it("notes a follow-up on the job", async () => {
    await handleUpdate("u1", "tok", cb("a:al1:done"));
    expect(db.note.create).toHaveBeenCalledWith({ data: expect.objectContaining({ jobId: "j1", userId: "u1" }) });
  });

  it("snoozes for three days", async () => {
    await handleUpdate("u1", "tok", cb("a:al1:snooze"));
    const data = db.campaignAlert.update.mock.calls[0][0].data;
    expect(data.handledAt).toBeNull();
    expect(data.snoozedUntil.getTime() - Date.now()).toBeGreaterThan(2.9 * 86400000);
  });

  it("archives a dismissed job that was not discovered", async () => {
    db.job.findFirst.mockResolvedValue({ discoveryStatus: null });
    db.jobStatus.findUnique.mockResolvedValue({ id: "st-archived" });
    await handleUpdate("u1", "tok", cb("a:al1:dismiss"));
    expect(changeJobStatus).toHaveBeenCalledWith({ jobId: "j1", userId: "u1", statusId: "st-archived" });
  });

  it("sends the AI draft as a new message", async () => {
    vi.mocked(draftFollowUp).mockResolvedValue("Objet : Relance");
    await handleUpdate("u1", "tok", cb("a:al1:draft"));
    expect(answerCallback).toHaveBeenCalled();
    expect(vi.mocked(sendMessage).mock.calls[0][2]).toContain("Objet : Relance");
  });
});
