import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

// Sign in with ChatGPT for open-source, self-hosted apps:
// https://developers.openai.com/siwc/token-sharing-open-source
// The user's ChatGPT plan pays for Responses API calls; no API key involved.

export const CHATGPT_ISSUER = "https://auth.openai.com";
export const CHATGPT_AUTHORIZE_URL = `${CHATGPT_ISSUER}/api/accounts/authorize`;
export const CHATGPT_TOKEN_URL = `${CHATGPT_ISSUER}/api/accounts/oauth/token`;
export const CHATGPT_REVOKE_URL = `${CHATGPT_ISSUER}/api/accounts/oauth/revoke`;
export const CHATGPT_JWKS_URL = `${CHATGPT_ISSUER}/.well-known/jwks.json`;
export const CHATGPT_RESOURCE = "https://api.openai.com/v1";
export const CHATGPT_SCOPES =
  "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
export const CHATGPT_PLAN_SCOPE = "chatgpt.tokens.use.direct";
// First sign-in asks OpenAI to issue a client_id for this user and workspace.
export const DYNAMIC_CLIENT_ID = "dynamic_agent_client";
export const AGENT_NAME = "JobSync";
// The callback must be a 127.0.0.1 loopback URI. It reaches the computer
// running the browser, not the JobSync server, so the user pastes the address
// the browser lands on back into JobSync (see completeChatGptSignIn).
export const CHATGPT_REDIRECT_URI = "http://127.0.0.1:1455/auth/callback";

const PENDING_TTL_MS = 10 * 60 * 1000;

export interface ChatGptCredentials {
  clientId: string;
  hostId: string;
  email?: string;
  subject: string;
  idToken: string;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresAt: number;
  earliestRefreshAt?: number;
  scope: string;
  savedAt: number;
}

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  earliest_refresh_at?: number | string;
}

interface PendingSignIn {
  state: string;
  nonce: string;
  verifier: string;
  hostId: string;
  clientId: string;
  createdAt: number;
}

// One attempt per user, in memory: a restart only means signing in again.
const pending = new Map<string, PendingSignIn>();

const base64url = (buf: Buffer) => buf.toString("base64url");

export function newHostId(): string {
  return `urn:uuid:${randomUUID()}`;
}

/** Starts a sign-in and returns the URL to open in the browser. */
export function beginSignIn(
  userId: string,
  existing?: Pick<ChatGptCredentials, "clientId" | "hostId" | "idToken" | "email">,
): string {
  const verifier = base64url(randomBytes(48));
  const attempt: PendingSignIn = {
    state: base64url(randomBytes(24)),
    nonce: base64url(randomBytes(24)),
    verifier,
    hostId: existing?.hostId ?? newHostId(),
    clientId: existing?.clientId ?? DYNAMIC_CLIENT_ID,
    createdAt: Date.now(),
  };
  pending.set(userId, attempt);

  const params = new URLSearchParams({
    client_id: attempt.clientId,
    ext_agent_host_id: attempt.hostId,
    response_type: "code",
    redirect_uri: CHATGPT_REDIRECT_URI,
    scope: CHATGPT_SCOPES,
    resource: CHATGPT_RESOURCE,
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge_method: "S256",
    code_challenge: base64url(createHash("sha256").update(verifier).digest()),
  });
  if (attempt.clientId === DYNAMIC_CLIENT_ID) {
    params.set("agent_name_hint", AGENT_NAME);
  } else {
    if (existing?.idToken) params.set("id_token_hint", existing.idToken);
    if (existing?.email) params.set("login_hint", existing.email);
  }
  return `${CHATGPT_AUTHORIZE_URL}?${params}`;
}

export class ChatGptSignInError extends Error {}

/**
 * Finishes a sign-in from the callback address the user pasted. Checks the
 * state, exchanges the code with PKCE, validates the ID token and the plan
 * scope, and returns the credentials to store.
 */
export async function completeSignIn(
  userId: string,
  callbackUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ChatGptCredentials> {
  const attempt = pending.get(userId);
  if (!attempt || Date.now() - attempt.createdAt > PENDING_TTL_MS) {
    pending.delete(userId);
    throw new ChatGptSignInError("This sign-in expired. Start again.");
  }

  let url: URL;
  try {
    url = new URL(callbackUrl.trim());
  } catch {
    throw new ChatGptSignInError(
      "Paste the full address shown by your browser, starting with http://127.0.0.1:1455/auth/callback.",
    );
  }
  const q = url.searchParams;
  if (q.get("state") !== attempt.state) {
    throw new ChatGptSignInError("This address belongs to another sign-in attempt. Start again.");
  }
  pending.delete(userId);

  if (q.get("error")) {
    throw new ChatGptSignInError(
      q.get("error") === "access_denied"
        ? "Access was declined in ChatGPT."
        : `ChatGPT returned an error: ${q.get("error_description") ?? q.get("error")}`,
    );
  }
  const code = q.get("code");
  if (!code) throw new ChatGptSignInError("The address has no authorization code.");

  // A new registration must come back with its issued client_id; a
  // reauthorization may omit it but must never change it.
  const returnedClientId = q.get("client_id");
  let clientId = attempt.clientId;
  if (attempt.clientId === DYNAMIC_CLIENT_ID) {
    if (!returnedClientId || returnedClientId === DYNAMIC_CLIENT_ID) {
      throw new ChatGptSignInError("Registration did not complete: no client ID came back.");
    }
    clientId = returnedClientId;
  } else if (returnedClientId && returnedClientId !== attempt.clientId) {
    throw new ChatGptSignInError("ChatGPT returned a different client ID. Disconnect and sign in again.");
  }

  const tokens = await postToken(
    {
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      code_verifier: attempt.verifier,
      redirect_uri: CHATGPT_REDIRECT_URI,
      resource: CHATGPT_RESOURCE,
    },
    fetchImpl,
  );
  if (!tokens.id_token || !tokens.refresh_token) {
    throw new ChatGptSignInError("ChatGPT did not return the expected tokens.");
  }
  const identity = await verifyIdToken(tokens.id_token, clientId, attempt.nonce);
  const scope = tokens.scope ?? "";
  if (!scope.split(" ").includes(CHATGPT_PLAN_SCOPE)) {
    throw new ChatGptSignInError("Using your ChatGPT plan was not granted. Sign in again and allow it.");
  }

  return {
    clientId,
    hostId: attempt.hostId,
    email: identity.email,
    subject: identity.subject,
    idToken: tokens.id_token,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    tokenType: tokens.token_type ?? "Bearer",
    expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    earliestRefreshAt: toMillis(tokens.earliest_refresh_at),
    scope,
    savedAt: Date.now(),
  };
}

/** Renews the access token; the refresh token rotates on every use. */
export async function refreshCredentials(
  creds: ChatGptCredentials,
  fetchImpl: typeof fetch = fetch,
): Promise<ChatGptCredentials> {
  const tokens = await postToken(
    {
      grant_type: "refresh_token",
      client_id: creds.clientId,
      refresh_token: creds.refreshToken,
    },
    fetchImpl,
  );
  return {
    ...creds,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? creds.refreshToken,
    idToken: tokens.id_token ?? creds.idToken,
    tokenType: tokens.token_type ?? creds.tokenType,
    expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    earliestRefreshAt: toMillis(tokens.earliest_refresh_at),
    scope: tokens.scope ?? creds.scope,
    savedAt: Date.now(),
  };
}

/** Best effort: the stored credentials are deleted either way. */
export async function revokeRefreshToken(
  creds: ChatGptCredentials,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    await fetchImpl(CHATGPT_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        token: creds.refreshToken,
        token_type_hint: "refresh_token",
        client_id: creds.clientId,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Nothing to do: the token expires on its own.
  }
}

async function postToken(
  form: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<TokenResponse> {
  const res = await fetchImpl(CHATGPT_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data?.error_description ?? data?.error ?? `HTTP ${res.status}`;
    throw new ChatGptSignInError(
      data?.error === "invalid_grant"
        ? "ChatGPT refused the sign-in (expired or reused). Connect again."
        : `ChatGPT token request failed: ${reason}`,
    );
  }
  if (!data?.access_token) throw new ChatGptSignInError("ChatGPT returned no access token.");
  return data as TokenResponse;
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

export async function verifyIdToken(
  idToken: string,
  clientId: string,
  nonce: string,
): Promise<{ subject: string; email?: string }> {
  jwks ??= createRemoteJWKSet(new URL(CHATGPT_JWKS_URL));
  let payload;
  try {
    ({ payload } = await jwtVerify(idToken, jwks, {
      issuer: CHATGPT_ISSUER,
      audience: clientId,
    }));
  } catch (error) {
    throw new ChatGptSignInError(`The ChatGPT ID token is not valid: ${String(error)}`);
  }
  if (payload.nonce !== nonce) {
    throw new ChatGptSignInError("The ChatGPT ID token does not match this sign-in.");
  }
  if (!payload.sub) throw new ChatGptSignInError("The ChatGPT ID token has no subject.");
  return {
    subject: payload.sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
  };
}

function toMillis(value: number | string | undefined): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

// For tests only.
export function _pendingFor(userId: string) {
  return pending.get(userId);
}
