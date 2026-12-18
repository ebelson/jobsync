import "server-only";

// Minimal Telegram Bot API client (https://core.telegram.org/bots/api).
const API = "https://api.telegram.org";

export type InlineButton = { text: string; callback_data?: string; url?: string };
export type InlineKeyboard = InlineButton[][];

export class TelegramError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TelegramError";
  }
}

type Fetch = typeof fetch;

export async function callTelegram<T>(
  token: string,
  method: string,
  body: Record<string, unknown> = {},
  opts: { fetchImpl?: Fetch; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await (opts.fetchImpl ?? fetch)(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
  if (!res.ok || !data.ok) {
    // Never echo the token: the URL is not part of the message.
    throw new TelegramError(data.description || `Telegram ${method} failed (${res.status})`, res.status);
  }
  return data.result as T;
}

export interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}

export interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  text?: string;
  from?: TelegramUser;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: {
    id: string;
    from: TelegramUser;
    message?: TelegramMessage;
    data?: string;
  };
}

export const getMe = (token: string, fetchImpl?: Fetch) =>
  callTelegram<TelegramUser>(token, "getMe", {}, { fetchImpl });

export function sendMessage(
  token: string,
  chatId: string,
  text: string,
  keyboard?: InlineKeyboard,
  fetchImpl?: Fetch,
) {
  return callTelegram<TelegramMessage>(
    token,
    "sendMessage",
    {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(keyboard && { reply_markup: { inline_keyboard: keyboard } }),
    },
    { fetchImpl },
  );
}

export function editKeyboard(
  token: string,
  chatId: string,
  messageId: number,
  keyboard: InlineKeyboard,
  fetchImpl?: Fetch,
) {
  return callTelegram(token, "editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: { inline_keyboard: keyboard },
  }, { fetchImpl });
}

export function answerCallback(token: string, callbackId: string, text?: string, fetchImpl?: Fetch) {
  return callTelegram(token, "answerCallbackQuery", {
    callback_query_id: callbackId,
    ...(text && { text }),
  }, { fetchImpl });
}

export function getUpdates(token: string, offset: number, signal?: AbortSignal) {
  return callTelegram<TelegramUpdate[]>(token, "getUpdates", {
    offset,
    timeout: 25,
    allowed_updates: ["message", "callback_query"],
  }, { signal });
}

/** Escapes text for Telegram's HTML parse mode. */
export const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
