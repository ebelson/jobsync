import "server-only";

import db from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import {
  DEFAULT_FOLLOW_UP_DAYS,
  type CampaignSettings,
  type UserSettingsData,
} from "@/models/userSettings.model";

export const TELEGRAM_PROVIDER = "telegram";

export const DEFAULT_CAMPAIGN: CampaignSettings = {
  active: false,
  followUpDays: DEFAULT_FOLLOW_UP_DAYS,
};

async function readSettings(userId: string): Promise<Partial<UserSettingsData>> {
  const row = await db.userSettings.findUnique({ where: { userId } });
  if (!row) return {};
  try {
    return JSON.parse(row.settings);
  } catch {
    return {};
  }
}

export async function getCampaign(userId: string): Promise<CampaignSettings> {
  const settings = await readSettings(userId);
  return { ...DEFAULT_CAMPAIGN, ...settings.campaign };
}

export async function saveCampaign(
  userId: string,
  patch: Partial<CampaignSettings>,
): Promise<CampaignSettings> {
  const settings = await readSettings(userId);
  const campaign = { ...DEFAULT_CAMPAIGN, ...settings.campaign, ...patch };
  const json = JSON.stringify({ ...settings, campaign });
  await db.userSettings.upsert({
    where: { userId },
    create: { userId, settings: json },
    update: { settings: json },
  });
  return campaign;
}

/** Users whose campaign settings exist, with their parsed campaign. */
export async function listCampaigns(): Promise<{ userId: string; campaign: CampaignSettings }[]> {
  const rows = await db.userSettings.findMany({
    where: { settings: { contains: '"campaign"' } },
    select: { userId: true, settings: true },
  });
  return rows.flatMap((row) => {
    try {
      const parsed = JSON.parse(row.settings) as Partial<UserSettingsData>;
      return parsed.campaign
        ? [{ userId: row.userId, campaign: { ...DEFAULT_CAMPAIGN, ...parsed.campaign } }]
        : [];
    } catch {
      return [];
    }
  });
}

/**
 * Automations keep running for users who never set up a campaign; once a
 * campaign exists, stopping it pauses them too.
 */
export async function automationsPausedFor(userId: string): Promise<boolean> {
  const settings = await readSettings(userId);
  return settings.campaign !== undefined && settings.campaign.active === false;
}

export async function saveBotToken(userId: string, token: string, botUsername: string) {
  const { encrypted, iv } = encrypt(token);
  await db.apiKey.upsert({
    where: { userId_provider: { userId, provider: TELEGRAM_PROVIDER } },
    create: {
      userId,
      provider: TELEGRAM_PROVIDER,
      encryptedKey: encrypted,
      iv,
      last4: `@${botUsername}`.slice(0, 64),
      label: "Telegram bot",
    },
    update: { encryptedKey: encrypted, iv, last4: `@${botUsername}`.slice(0, 64) },
  });
}

export async function loadBotToken(userId: string): Promise<string | null> {
  const row = await db.apiKey.findUnique({
    where: { userId_provider: { userId, provider: TELEGRAM_PROVIDER } },
  });
  if (!row) return null;
  try {
    return decrypt(row.encryptedKey, row.iv);
  } catch {
    return null;
  }
}

export async function deleteBotToken(userId: string) {
  await db.apiKey.deleteMany({ where: { userId, provider: TELEGRAM_PROVIDER } });
}

/** Users with a bot token stored, for the polling loop. */
export async function listBotUsers(): Promise<string[]> {
  const rows = await db.apiKey.findMany({
    where: { provider: TELEGRAM_PROVIDER },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}
