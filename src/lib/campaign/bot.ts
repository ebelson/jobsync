import "server-only";

import db from "@/lib/db";
import { log } from "@/lib/telemetry";
import { changeJobStatus } from "@/lib/jobs/timeline";
import { appUrl, followUpKeyboard } from "./alerts";
import { draftFollowUp } from "./followUpDraft";
import { getCampaign, listBotUsers, loadBotToken, saveCampaign } from "./store";
import {
  answerCallback,
  editKeyboard,
  esc,
  getUpdates,
  sendMessage,
  type InlineKeyboard,
  type TelegramUpdate,
} from "./telegram";

const DAY = 24 * 60 * 60 * 1000;
export const SNOOZE_DAYS = 3;

const HELP = [
  "<b>Commandes</b>",
  "/demarrer : démarrer la campagne (alertes et relances)",
  "/arreter : tout arrêter",
  "/etat : où en est la campagne",
].join("\n");

const openRow = (jobId: string): InlineKeyboard =>
  ((url) => (url ? [[{ text: "Voir l'offre", url }]] : []))(appUrl(`/dashboard/myjobs/${jobId}`));

export async function statusText(userId: string): Promise<string> {
  const campaign = await getCampaign(userId);
  const pending = await db.campaignAlert.count({
    where: { userId, kind: "follow_up", handledAt: null },
  });
  const since = campaign.startedAt
    ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: process.env.TZ }).format(
        new Date(campaign.startedAt),
      )
    : null;
  return campaign.active
    ? `▶️ Campagne en cours${since ? ` depuis le ${since}` : ""}.\nRelances en attente : ${pending}.\nRappel de relance à ${campaign.followUpDays} jours.`
    : "⏸️ Campagne arrêtée : aucune alerte n'est envoyée.\n/demarrer pour la relancer.";
}

export async function startCampaign(userId: string) {
  return saveCampaign(userId, { active: true, startedAt: new Date().toISOString(), stoppedAt: undefined });
}

export async function stopCampaign(userId: string) {
  return saveCampaign(userId, { active: false, stoppedAt: new Date().toISOString() });
}

async function handleCallback(
  userId: string,
  token: string,
  chatId: string,
  cb: NonNullable<TelegramUpdate["callback_query"]>,
) {
  const [, alertId, action] = (cb.data ?? "").split(":");
  const alert = alertId
    ? await db.campaignAlert.findFirst({ where: { id: alertId, userId } })
    : null;
  if (!alert) {
    await answerCallback(token, cb.id, "Alerte introuvable.");
    return;
  }
  const messageId = cb.message?.message_id;
  const now = new Date();
  const finish = async (note: string, keyboard: InlineKeyboard, data: Record<string, unknown>) => {
    await db.campaignAlert.update({ where: { id: alert.id }, data: { action, ...data } });
    if (messageId) await editKeyboard(token, chatId, messageId, keyboard).catch(() => undefined);
    await answerCallback(token, cb.id, note);
  };

  switch (action) {
    case "keep":
      return finish("Gardée.", openRow(alert.refId), { handledAt: now });
    case "dismiss": {
      const job = await db.job.findFirst({ where: { id: alert.refId, userId }, select: { discoveryStatus: true } });
      if (job?.discoveryStatus) {
        await db.job.update({ where: { id: alert.refId }, data: { discoveryStatus: "dismissed" } });
      } else if (job) {
        const archived = await db.jobStatus.findUnique({ where: { value: "archived" } });
        if (archived) await changeJobStatus({ jobId: alert.refId, userId, statusId: archived.id });
      }
      return finish("Écartée (archivée dans JobSync).", [], { handledAt: now });
    }
    case "done":
      await db.note.create({
        data: {
          jobId: alert.refId,
          userId,
          content: `<p>Relance envoyée le ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: process.env.TZ }).format(now)} (noté depuis Telegram).</p>`,
        },
      });
      return finish("Noté dans JobSync.", openRow(alert.refId), { handledAt: now });
    case "snooze":
      return finish(`Je vous le rappelle dans ${SNOOZE_DAYS} jours.`, openRow(alert.refId), {
        snoozedUntil: new Date(now.getTime() + SNOOZE_DAYS * DAY),
        handledAt: null,
      });
    case "drop":
      return finish("Plus de rappel pour cette offre.", openRow(alert.refId), { handledAt: now });
    case "draft": {
      await answerCallback(token, cb.id, "Rédaction en cours…");
      try {
        const draft = await draftFollowUp(userId, alert.refId);
        await sendMessage(
          token,
          chatId,
          `✍️ <b>Proposition de relance</b> (à relire, puis à envoyer vous-même)\n\n${esc(draft)}`,
          followUpKeyboard(alert.refId, alert.id).slice(0, 1),
        );
      } catch (error) {
        await sendMessage(
          token,
          chatId,
          `Impossible de rédiger la relance : ${esc(error instanceof Error ? error.message : String(error))}\nVérifiez le fournisseur IA dans Réglages.`,
        );
      }
      return;
    }
    default:
      await answerCallback(token, cb.id);
  }
}

/** Handles one update from the user's bot. Exported for tests. */
export async function handleUpdate(userId: string, token: string, update: TelegramUpdate) {
  const campaign = await getCampaign(userId);
  const linkedChat = campaign.telegram?.chatId;

  if (update.callback_query) {
    const chatId = String(update.callback_query.message?.chat.id ?? "");
    if (!linkedChat || chatId !== linkedChat) return; // only the linked chat
    return handleCallback(userId, token, linkedChat, update.callback_query);
  }

  const msg = update.message;
  if (!msg?.text) return;
  const chatId = String(msg.chat.id);
  const [command, arg] = msg.text.trim().split(/\s+/);
  const cmd = command.replace(/@.*$/, "").toLowerCase();

  if (cmd === "/start" && !linkedChat) {
    if (!arg || arg !== campaign.telegram?.linkCode || msg.chat.type !== "private") {
      await sendMessage(token, chatId, "Ouvrez le lien affiché dans JobSync (Réglages > Campagne) pour relier ce compte.");
      return;
    }
    await saveCampaign(userId, {
      telegram: { ...campaign.telegram, chatId, linkCode: undefined },
    });
    await sendMessage(token, chatId, `✅ Telegram est relié à JobSync.\n\n${HELP}`);
    return;
  }
  if (chatId !== linkedChat) return; // ignore strangers

  switch (cmd) {
    case "/demarrer":
      await startCampaign(userId);
      await sendMessage(token, chatId, "▶️ Campagne démarrée. Les nouvelles offres, relances et entretiens arriveront ici, de 8 h à 21 h.");
      return;
    case "/arreter":
      await stopCampaign(userId);
      await sendMessage(token, chatId, "⏸️ Campagne arrêtée. Plus aucune alerte, et les automatisations JobSync sont en pause. Rien n'est supprimé.");
      return;
    case "/etat":
      await sendMessage(token, chatId, await statusText(userId));
      return;
    default:
      await sendMessage(token, chatId, HELP);
  }
}

// ---- Long polling: one loop per user with a bot token. ----

const loops = new Map<string, AbortController>();

async function pollLoop(userId: string, signal: AbortSignal) {
  let offset = 0;
  while (!signal.aborted) {
    const token = await loadBotToken(userId);
    if (!token) break;
    try {
      const updates = await getUpdates(token, offset, signal);
      for (const update of updates) {
        offset = update.update_id + 1;
        await handleUpdate(userId, token, update).catch((error) =>
          log.error("[Campaign] Telegram update failed", { error: String(error) }),
        );
      }
    } catch (error) {
      if (signal.aborted) break;
      log.warn("[Campaign] Telegram polling error", { error: String(error) });
      await new Promise((r) => setTimeout(r, 15_000));
    }
  }
  loops.delete(userId);
}

/** Starts or stops polling loops to match the stored bot tokens. */
export async function syncTelegramBots() {
  const users = new Set(await listBotUsers());
  for (const [userId, ctrl] of loops) {
    if (!users.has(userId)) {
      ctrl.abort();
      loops.delete(userId);
    }
  }
  for (const userId of users) {
    if (loops.has(userId)) continue;
    const ctrl = new AbortController();
    loops.set(userId, ctrl);
    void pollLoop(userId, ctrl.signal);
  }
}

export function stopTelegramBot(userId: string) {
  loops.get(userId)?.abort();
  loops.delete(userId);
}
