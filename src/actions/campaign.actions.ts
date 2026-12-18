"use server";

import { randomBytes } from "node:crypto";
import { requireUser } from "./shared";
import { getTranslations } from "next-intl/server";
import { handleError } from "@/lib/utils";
import { getMe, sendMessage, TelegramError } from "@/lib/campaign/telegram";
import {
  deleteBotToken,
  getCampaign,
  loadBotToken,
  saveBotToken,
  saveCampaign,
} from "@/lib/campaign/store";
import { startCampaign, stopCampaign, stopTelegramBot, statusText } from "@/lib/campaign/bot";
import { syncTelegramBots } from "@/lib/campaign/bot";

export interface CampaignStatus {
  active: boolean;
  startedAt?: string;
  stoppedAt?: string;
  followUpDays: number;
  botUsername?: string;
  linked: boolean;
  linkUrl?: string; // shown until the chat is linked
}

async function status(userId: string): Promise<CampaignStatus> {
  const campaign = await getCampaign(userId);
  const hasToken = (await loadBotToken(userId)) !== null;
  const tg = hasToken ? campaign.telegram : undefined;
  return {
    active: campaign.active,
    startedAt: campaign.startedAt,
    stoppedAt: campaign.stoppedAt,
    followUpDays: campaign.followUpDays,
    botUsername: tg?.botUsername,
    linked: !!tg?.chatId,
    linkUrl:
      tg?.botUsername && tg.linkCode && !tg.chatId
        ? `https://t.me/${tg.botUsername}?start=${tg.linkCode}`
        : undefined,
  };
}

export async function getCampaignStatus() {
  try {
    const user = await requireUser();
    return { success: true, data: await status(user.id) };
  } catch (error) {
    return handleError(error, "Failed to load the campaign.");
  }
}

/** Checks the bot token with Telegram, stores it encrypted and starts listening. */
export async function connectTelegramBot(token: string) {
  try {
    const user = await requireUser();
    const trimmed = token.trim();
    if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(trimmed)) {
      return { success: false, message: (await getTranslations("CampaignErrors"))("badToken") };
    }
    let bot;
    try {
      bot = await getMe(trimmed);
    } catch (error) {
      const t = await getTranslations("CampaignErrors");
      const reason = error instanceof TelegramError ? error.message : t("noAnswer");
      return { success: false, message: t("refused", { reason }) };
    }
    stopTelegramBot(user.id);
    await saveBotToken(user.id, trimmed, bot.username ?? "bot");
    const campaign = await getCampaign(user.id);
    await saveCampaign(user.id, {
      telegram: {
        botUsername: bot.username,
        chatId: undefined,
        linkCode: randomBytes(12).toString("hex"),
      },
      followUpDays: campaign.followUpDays,
    });
    await syncTelegramBots();
    return { success: true, data: await status(user.id) };
  } catch (error) {
    return handleError(error, "Failed to connect Telegram.");
  }
}

export async function disconnectTelegram() {
  try {
    const user = await requireUser();
    stopTelegramBot(user.id);
    await deleteBotToken(user.id);
    await saveCampaign(user.id, { telegram: undefined });
    return { success: true, data: await status(user.id) };
  } catch (error) {
    return handleError(error, "Failed to disconnect Telegram.");
  }
}

export async function setCampaignActive(active: boolean) {
  try {
    const user = await requireUser();
    if (active) await startCampaign(user.id);
    else await stopCampaign(user.id);
    // Tell the phone too, so both sides agree.
    const campaign = await getCampaign(user.id);
    const token = await loadBotToken(user.id);
    if (token && campaign.telegram?.chatId) {
      await sendMessage(token, campaign.telegram.chatId, await statusText(user.id)).catch(() => undefined);
    }
    return { success: true, data: await status(user.id) };
  } catch (error) {
    return handleError(error, "Failed to change the campaign.");
  }
}

export async function setFollowUpDays(days: number) {
  try {
    const user = await requireUser();
    const n = Math.round(days);
    if (!Number.isFinite(n) || n < 2 || n > 30) {
      return { success: false, message: (await getTranslations("CampaignErrors"))("days") };
    }
    await saveCampaign(user.id, { followUpDays: n });
    return { success: true, data: await status(user.id) };
  } catch (error) {
    return handleError(error, "Failed to save the follow-up delay.");
  }
}

export async function sendTelegramTest() {
  try {
    const user = await requireUser();
    const campaign = await getCampaign(user.id);
    const token = await loadBotToken(user.id);
    if (!token || !campaign.telegram?.chatId) {
      return { success: false, message: (await getTranslations("CampaignErrors"))("notLinked") };
    }
    await sendMessage(token, campaign.telegram.chatId, "👋 Message d'essai de JobSync. Tout fonctionne.");
    return { success: true };
  } catch (error) {
    return handleError(error, "Failed to send the test message.");
  }
}
