import "server-only";

import db from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import {
  ChatGptSignInError,
  refreshCredentials,
  type ChatGptCredentials,
} from "./oauth";

export const CHATGPT_PROVIDER = "chatgpt";
// Renew a little before expiry so a long generation does not outlive its token.
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

/** Parses the stored credential string (resolveApiKey returns it decrypted). */
export function parseCredentials(raw: string | undefined): ChatGptCredentials | null {
  if (!raw) return null;
  try {
    const creds = JSON.parse(raw) as ChatGptCredentials;
    return creds?.accessToken && creds?.refreshToken && creds?.clientId ? creds : null;
  } catch {
    return null;
  }
}

export async function loadCredentials(userId: string): Promise<ChatGptCredentials | null> {
  const row = await db.apiKey.findUnique({
    where: { userId_provider: { userId, provider: CHATGPT_PROVIDER } },
  });
  if (!row || !row.iv) return null;
  try {
    return parseCredentials(decrypt(row.encryptedKey, row.iv));
  } catch {
    return null;
  }
}

/** Saves the credentials encrypted, like any API key, in one write. */
export async function saveCredentials(
  userId: string,
  creds: ChatGptCredentials,
): Promise<void> {
  const { encrypted, iv } = encrypt(JSON.stringify(creds));
  // The key list shows last4: the account is more useful than token bytes.
  const last4 = creds.email ?? "ChatGPT";
  await db.apiKey.upsert({
    where: { userId_provider: { userId, provider: CHATGPT_PROVIDER } },
    create: {
      userId,
      provider: CHATGPT_PROVIDER,
      encryptedKey: encrypted,
      iv,
      last4,
      label: "Sign in with ChatGPT",
    },
    update: { encryptedKey: encrypted, iv, last4 },
  });
}

export function needsRefresh(creds: ChatGptCredentials, now = Date.now()): boolean {
  if (creds.expiresAt - now > REFRESH_MARGIN_MS) return false;
  // Before earliest_refresh_at the server refuses; the token is still valid then.
  if (creds.earliestRefreshAt && now < creds.earliestRefreshAt && creds.expiresAt > now) {
    return false;
  }
  return true;
}

// One refresh per user at a time: the refresh token rotates, so two parallel
// refreshes would leave one of them holding a dead token.
const inFlight = new Map<string, Promise<ChatGptCredentials>>();

/** A valid access token for this user, refreshed and saved when needed. */
export async function getValidAccessToken(userId: string): Promise<string> {
  const creds = await loadCredentials(userId);
  if (!creds) {
    throw new ChatGptSignInError("ChatGPT is not connected. Connect it in Settings > API Keys.");
  }
  if (!needsRefresh(creds)) return creds.accessToken;

  let pendingRefresh = inFlight.get(userId);
  if (!pendingRefresh) {
    pendingRefresh = (async () => {
      const renewed = await refreshCredentials(creds);
      await saveCredentials(userId, renewed);
      return renewed;
    })().finally(() => inFlight.delete(userId));
    inFlight.set(userId, pendingRefresh);
  }
  return (await pendingRefresh).accessToken;
}
