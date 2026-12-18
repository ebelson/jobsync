import "server-only";

import db from "@/lib/db";
import { log } from "@/lib/telemetry";
import type { CampaignSettings } from "@/models/userSettings.model";
import { esc, sendMessage, type InlineKeyboard } from "./telegram";
import { listCampaigns, loadBotToken } from "./store";

export const ALERT_KINDS = ["new_job", "follow_up", "interview"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

// Alerts go out between these hours (server time zone, TZ=Europe/Paris).
export const QUIET_BEFORE = 8;
export const QUIET_FROM = 21;
// More new jobs than this in one pass become a single summary message.
export const NEW_JOB_BATCH = 5;
// Applications older than this are not followed up any more.
export const FOLLOW_UP_WINDOW_DAYS = 60;

const DAY = 24 * 60 * 60 * 1000;

export function appUrl(path: string): string | undefined {
  const base = process.env.NEXTAUTH_URL || process.env.AUTH_URL;
  if (!base || !/^https?:\/\//.test(base) || /localhost|127\.0\.0\.1/.test(base)) return undefined;
  return new URL(path, base).toString();
}

export function isQuietHour(now: Date, timeZone = process.env.TZ || "Europe/Paris"): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(now),
  );
  return hour < QUIET_BEFORE || hour >= QUIET_FROM;
}

const fmtDate = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: process.env.TZ }).format(d);
const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: process.env.TZ }).format(d);

const WORKPLACE: Record<string, string> = { REMOTE: "télétravail", HYBRID: "hybride", ONSITE: "sur site" };

export type JobSummary = {
  id: string;
  title: string;
  company: string;
  location?: string | null;
  workplaceType?: string | null;
  matchScore?: number | null;
  source?: string | null;
};

const openButton = (label: string, path: string): InlineKeyboard[number] => {
  const url = appUrl(path);
  return url ? [{ text: label, url }] : [];
};

export function newJobMessage(job: JobSummary, alertId: string): { text: string; keyboard: InlineKeyboard } {
  const where = [job.location, job.workplaceType && WORKPLACE[job.workplaceType]].filter(Boolean).join(" · ");
  const lines = [
    `🆕 <b>${esc(job.title)}</b> chez <b>${esc(job.company)}</b>`,
    where && esc(where),
    job.matchScore != null && `Correspondance : ${job.matchScore} %`,
    job.source && `Source : ${esc(job.source)}`,
  ].filter(Boolean);
  const keyboard: InlineKeyboard = [
    openButton("Voir l'offre", `/dashboard/myjobs/${job.id}`),
    [
      { text: "Garder", callback_data: `a:${alertId}:keep` },
      { text: "Écarter", callback_data: `a:${alertId}:dismiss` },
    ],
  ].filter((row) => row.length);
  return { text: lines.join("\n"), keyboard };
}

export function newJobsSummary(jobs: JobSummary[]): { text: string; keyboard: InlineKeyboard } {
  const shown = jobs.slice(0, 10);
  const lines = [
    `🆕 <b>${jobs.length} nouvelles offres</b>`,
    ...shown.map((j) => `• ${esc(j.title)}, ${esc(j.company)}${j.location ? ` (${esc(j.location)})` : ""}`),
    jobs.length > shown.length && `… et ${jobs.length - shown.length} autres`,
  ].filter(Boolean);
  return { text: lines.join("\n"), keyboard: [openButton("Voir les offres", "/dashboard/myjobs")].filter((r) => r.length) };
}

export function followUpMessage(
  job: JobSummary & { appliedDate: Date; contacts: string[] },
  alertId: string,
  now: Date,
): { text: string; keyboard: InlineKeyboard } {
  const days = Math.floor((now.getTime() - job.appliedDate.getTime()) / DAY);
  const lines = [
    `⏰ <b>Relance à faire</b> : ${esc(job.title)} chez <b>${esc(job.company)}</b>`,
    `Candidature envoyée le ${fmtDate(job.appliedDate)}, il y a ${days} jours, sans réponse.`,
    job.contacts.length > 0 && `Contact : ${esc(job.contacts.join(", "))}`,
  ].filter(Boolean);
  return {
    text: lines.join("\n"),
    keyboard: followUpKeyboard(job.id, alertId),
  };
}

export function followUpKeyboard(jobId: string, alertId: string): InlineKeyboard {
  return [
    [
      { text: "✍️ Rédiger la relance", callback_data: `a:${alertId}:draft` },
      { text: "✅ J'ai relancé", callback_data: `a:${alertId}:done` },
    ],
    [
      { text: "Dans 3 jours", callback_data: `a:${alertId}:snooze` },
      { text: "Sans suite", callback_data: `a:${alertId}:drop` },
    ],
    openButton("Voir l'offre", `/dashboard/myjobs/${jobId}`),
  ].filter((row) => row.length);
}

export function interviewMessage(i: {
  jobId: string;
  title: string;
  company: string;
  stage: string;
  at: Date;
  format?: string | null;
  location?: string | null;
  interviewers: string[];
}): { text: string; keyboard: InlineKeyboard } {
  const lines = [
    `📅 <b>${esc(i.stage)}</b> demain à ${fmtTime(i.at)}`,
    `${esc(i.title)} chez <b>${esc(i.company)}</b>`,
    [i.format, i.location].filter(Boolean).map((x) => esc(x)).join(" · "),
    i.interviewers.length > 0 && `Avec : ${esc(i.interviewers.join(", "))}`,
  ].filter(Boolean);
  return { text: lines.join("\n"), keyboard: [openButton("Préparer", `/dashboard/myjobs/${i.jobId}`)].filter((r) => r.length) };
}

const jobSummary = (j: {
  id: string;
  workplaceType: string | null;
  matchScore: number | null;
  JobTitle: { label: string };
  Company: { label: string };
  Location: { label: string } | null;
  JobSource: { label: string } | null;
}): JobSummary => ({
  id: j.id,
  title: j.JobTitle.label,
  company: j.Company.label,
  location: j.Location?.label,
  workplaceType: j.workplaceType,
  matchScore: j.matchScore,
  source: j.JobSource?.label,
});

const JOB_SELECT = {
  id: true,
  workplaceType: true,
  matchScore: true,
  JobTitle: { select: { label: true } },
  Company: { select: { label: true } },
  Location: { select: { label: true } },
  JobSource: { select: { label: true } },
} as const;

type Sender = (text: string, keyboard?: InlineKeyboard) => Promise<{ message_id: number }>;

/** Sends every alert that is due for one user. Returns how many messages went out. */
export async function runCampaignForUser(
  userId: string,
  campaign: CampaignSettings,
  send: Sender,
  now = new Date(),
): Promise<number> {
  if (!campaign.active || !campaign.telegram?.chatId) return 0;
  let sent = 0;
  const since = campaign.startedAt ? new Date(campaign.startedAt) : now;

  // 1. New jobs added since the campaign started.
  const alerted = await db.campaignAlert.findMany({
    where: { userId, kind: "new_job" },
    select: { refId: true },
  });
  const alertedIds = new Set(alerted.map((a) => a.refId));
  const fresh = (
    await db.job.findMany({
      where: {
        userId,
        createdAt: { gte: since },
        OR: [{ discoveryStatus: null }, { discoveryStatus: { notIn: ["dismissed"] } }],
      },
      select: JOB_SELECT,
      orderBy: { createdAt: "asc" },
      take: 200,
    })
  ).filter((j) => !alertedIds.has(j.id));

  if (fresh.length > NEW_JOB_BATCH) {
    const { text, keyboard } = newJobsSummary(fresh.map(jobSummary));
    await send(text, keyboard);
    await db.campaignAlert.createMany({
      data: fresh.map((j) => ({ userId, kind: "new_job", refId: j.id, handledAt: now, action: "summary" })),
      skipDuplicates: true,
    });
    sent++;
  } else {
    for (const j of fresh) {
      const alert = await db.campaignAlert.create({ data: { userId, kind: "new_job", refId: j.id } });
      const { text, keyboard } = newJobMessage(jobSummary(j), alert.id);
      const msg = await send(text, keyboard);
      await db.campaignAlert.update({ where: { id: alert.id }, data: { messageId: msg.message_id } });
      sent++;
    }
  }

  // 2. Applications waiting for a follow-up.
  const dueBefore = new Date(now.getTime() - campaign.followUpDays * DAY);
  const windowStart = new Date(now.getTime() - FOLLOW_UP_WINDOW_DAYS * DAY);
  const applied = await db.job.findMany({
    where: {
      userId,
      Status: { value: "applied" },
      appliedDate: { lte: dueBefore, gte: windowStart },
    },
    select: {
      ...JOB_SELECT,
      appliedDate: true,
      contactLinks: { select: { Contact: { select: { name: true } } } },
    },
  });
  if (applied.length) {
    const existing = await db.campaignAlert.findMany({
      where: { userId, kind: "follow_up", refId: { in: applied.map((j) => j.id) } },
    });
    const byJob = new Map(existing.map((a) => [a.refId, a]));
    for (const j of applied) {
      const prior = byJob.get(j.id);
      if (prior && (prior.handledAt || !prior.snoozedUntil || prior.snoozedUntil > now)) continue;
      const alert = prior
        ? await db.campaignAlert.update({ where: { id: prior.id }, data: { sentAt: now, snoozedUntil: null } })
        : await db.campaignAlert.create({ data: { userId, kind: "follow_up", refId: j.id } });
      const { text, keyboard } = followUpMessage(
        {
          ...jobSummary(j),
          appliedDate: j.appliedDate!,
          contacts: j.contactLinks.map((l) => l.Contact.name).filter(Boolean),
        },
        alert.id,
        now,
      );
      const msg = await send(text, keyboard);
      await db.campaignAlert.update({ where: { id: alert.id }, data: { messageId: msg.message_id } });
      sent++;
    }
  }

  // 3. Interviews in the next 24 hours.
  const stages = await db.jobStage.findMany({
    where: {
      Job: { userId },
      occurredAt: { gt: now, lte: new Date(now.getTime() + DAY) },
      StageType: { Status: { value: "interview" } },
    },
    select: {
      id: true,
      occurredAt: true,
      format: true,
      location: true,
      StageType: { select: { label: true } },
      interviewers: { select: { Contact: { select: { name: true } } } },
      Job: { select: JOB_SELECT },
    },
  });
  if (stages.length) {
    const done = new Set(
      (
        await db.campaignAlert.findMany({
          where: { userId, kind: "interview", refId: { in: stages.map((s) => s.id) } },
          select: { refId: true },
        })
      ).map((a) => a.refId),
    );
    for (const s of stages.filter((s) => !done.has(s.id))) {
      const job = jobSummary(s.Job);
      const { text, keyboard } = interviewMessage({
        jobId: job.id,
        title: job.title,
        company: job.company,
        stage: s.StageType.label,
        at: s.occurredAt!,
        format: s.format,
        location: s.location,
        interviewers: s.interviewers.map((i) => i.Contact.name).filter(Boolean),
      });
      const msg = await send(text, keyboard);
      await db.campaignAlert.create({
        data: { userId, kind: "interview", refId: s.id, messageId: msg.message_id, handledAt: now },
      });
      sent++;
    }
  }
  return sent;
}

/** Scheduler entry: one pass over every active campaign. */
export async function runCampaignTick(now = new Date()) {
  if (isQuietHour(now)) return;
  for (const { userId, campaign } of await listCampaigns()) {
    if (!campaign.active || !campaign.telegram?.chatId) continue;
    const token = await loadBotToken(userId);
    if (!token) continue;
    const chatId = campaign.telegram.chatId;
    try {
      const sent = await runCampaignForUser(
        userId,
        campaign,
        (text, keyboard) => sendMessage(token, chatId, text, keyboard),
        now,
      );
      if (sent) log.info("[Campaign] Alerts sent", { "campaign.sent": sent });
    } catch (error) {
      log.error("[Campaign] Tick failed", { error: String(error) });
    }
  }
}
