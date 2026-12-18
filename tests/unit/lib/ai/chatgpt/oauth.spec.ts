vi.mock("jose", () => ({
  createRemoteJWKSet: vi.fn(() => "jwks"),
  jwtVerify: vi.fn(),
}));

import { jwtVerify } from "jose";
import {
  _pendingFor,
  beginSignIn,
  CHATGPT_REDIRECT_URI,
  completeSignIn,
  DYNAMIC_CLIENT_ID,
  refreshCredentials,
  type ChatGptCredentials,
} from "@/lib/ai/chatgpt/oauth";
import { needsRefresh, parseCredentials } from "@/lib/ai/chatgpt/credentials";

vi.mock("@/lib/db", () => ({ default: {} }));

const tokenResponse = (body: object, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("beginSignIn", () => {
  it("builds a first registration with PKCE, a host ID and the plan scope", () => {
    const url = new URL(beginSignIn("u1"));
    const q = url.searchParams;
    expect(url.origin + url.pathname).toBe("https://auth.openai.com/api/accounts/authorize");
    expect(q.get("client_id")).toBe(DYNAMIC_CLIENT_ID);
    expect(q.get("agent_name_hint")).toBe("JobSync");
    expect(q.get("ext_agent_host_id")).toMatch(/^urn:uuid:[0-9a-f-]{36}$/);
    expect(q.get("redirect_uri")).toBe(CHATGPT_REDIRECT_URI);
    expect(q.get("scope")).toContain("chatgpt.tokens.use.direct");
    expect(q.get("resource")).toBe("https://api.openai.com/v1");
    expect(q.get("code_challenge_method")).toBe("S256");
    expect(q.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(q.get("state")).toBe(_pendingFor("u1")!.state);
  });

  it("reuses the issued client ID and host ID on reconnect", () => {
    const q = new URL(
      beginSignIn("u2", { clientId: "oaiapp_1", hostId: "urn:uuid:keep", idToken: "idt", email: "a@b.c" }),
    ).searchParams;
    expect(q.get("client_id")).toBe("oaiapp_1");
    expect(q.get("ext_agent_host_id")).toBe("urn:uuid:keep");
    expect(q.get("id_token_hint")).toBe("idt");
    expect(q.get("login_hint")).toBe("a@b.c");
    expect(q.has("agent_name_hint")).toBe(false);
  });
});

describe("completeSignIn", () => {
  const callback = (userId: string, extra: Record<string, string>) => {
    const { state } = _pendingFor(userId)!;
    return `${CHATGPT_REDIRECT_URI}?${new URLSearchParams({ state, ...extra })}`;
  };

  it("exchanges the code and returns verified credentials", async () => {
    beginSignIn("u3");
    const { nonce, verifier } = _pendingFor("u3")!;
    vi.mocked(jwtVerify).mockResolvedValueOnce({
      payload: { sub: "user-sub", email: "me@example.test", nonce },
    } as any);
    const fetchImpl = vi.fn(async () =>
      tokenResponse({
        access_token: "at",
        refresh_token: "rt",
        id_token: "idt",
        expires_in: 3600,
        scope: "openid offline_access chatgpt.tokens.use.direct",
      }),
    );
    const creds = await completeSignIn(
      "u3",
      callback("u3", { code: "c1", client_id: "oaiapp_9" }),
      fetchImpl as any,
    );
    const body = (fetchImpl.mock.calls[0] as any[])[1].body as URLSearchParams;
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("client_id")).toBe("oaiapp_9");
    expect(body.get("code_verifier")).toBe(verifier);
    expect(body.get("redirect_uri")).toBe(CHATGPT_REDIRECT_URI);
    expect(vi.mocked(jwtVerify).mock.calls.at(-1)![2]).toEqual({
      issuer: "https://auth.openai.com",
      audience: "oaiapp_9",
    });
    expect(creds).toMatchObject({
      clientId: "oaiapp_9",
      subject: "user-sub",
      email: "me@example.test",
      accessToken: "at",
      refreshToken: "rt",
    });
    expect(_pendingFor("u3")).toBeUndefined();
  });

  it("rejects a callback from another attempt", async () => {
    beginSignIn("u4");
    await expect(
      completeSignIn("u4", `${CHATGPT_REDIRECT_URI}?state=wrong&code=c`, vi.fn() as any),
    ).rejects.toThrow(/another sign-in attempt/);
  });

  it("rejects a first registration without an issued client ID", async () => {
    beginSignIn("u5");
    await expect(completeSignIn("u5", callback("u5", { code: "c" }), vi.fn() as any)).rejects.toThrow(
      /no client ID/,
    );
  });

  it("rejects a token without the plan scope", async () => {
    beginSignIn("u6");
    const { nonce } = _pendingFor("u6")!;
    vi.mocked(jwtVerify).mockResolvedValueOnce({ payload: { sub: "s", nonce } } as any);
    const fetchImpl = vi.fn(async () =>
      tokenResponse({ access_token: "at", refresh_token: "rt", id_token: "i", scope: "openid" }),
    );
    await expect(
      completeSignIn("u6", callback("u6", { code: "c", client_id: "oaiapp_x" }), fetchImpl as any),
    ).rejects.toThrow(/ChatGPT plan was not granted/);
  });

  it("rejects an ID token with another nonce", async () => {
    beginSignIn("u7");
    vi.mocked(jwtVerify).mockResolvedValueOnce({ payload: { sub: "s", nonce: "other" } } as any);
    const fetchImpl = vi.fn(async () =>
      tokenResponse({ access_token: "at", refresh_token: "rt", id_token: "i", scope: "chatgpt.tokens.use.direct" }),
    );
    await expect(
      completeSignIn("u7", callback("u7", { code: "c", client_id: "oaiapp_x" }), fetchImpl as any),
    ).rejects.toThrow(/does not match/);
  });

  it("stops on access_denied without exchanging", async () => {
    beginSignIn("u8");
    const fetchImpl = vi.fn();
    await expect(
      completeSignIn("u8", callback("u8", { error: "access_denied" }), fetchImpl as any),
    ).rejects.toThrow(/declined/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("refresh", () => {
  const creds: ChatGptCredentials = {
    clientId: "oaiapp_1",
    hostId: "urn:uuid:h",
    subject: "s",
    idToken: "i",
    accessToken: "old",
    refreshToken: "rt-old",
    tokenType: "Bearer",
    expiresAt: 0,
    scope: "chatgpt.tokens.use.direct",
    savedAt: 0,
  };

  it("keeps the rotated refresh token", async () => {
    const fetchImpl = vi.fn(async () =>
      tokenResponse({ access_token: "new", refresh_token: "rt-new", expires_in: 3600 }),
    );
    const out = await refreshCredentials(creds, fetchImpl as any);
    const body = (fetchImpl.mock.calls[0] as any[])[1].body as URLSearchParams;
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("rt-old");
    expect(out.accessToken).toBe("new");
    expect(out.refreshToken).toBe("rt-new");
    expect(out.expiresAt).toBeGreaterThan(Date.now());
  });

  it("refreshes near expiry but not before earliest_refresh_at", () => {
    const now = 1_000_000_000_000;
    expect(needsRefresh({ ...creds, expiresAt: now + 3600_000 }, now)).toBe(false);
    expect(needsRefresh({ ...creds, expiresAt: now + 60_000 }, now)).toBe(true);
    expect(
      needsRefresh({ ...creds, expiresAt: now + 60_000, earliestRefreshAt: now + 30_000 }, now),
    ).toBe(false);
  });

  it("parses only complete stored credentials", () => {
    expect(parseCredentials(JSON.stringify(creds))).toEqual(creds);
    expect(parseCredentials("{}")).toBeNull();
    expect(parseCredentials("not json")).toBeNull();
  });
});
