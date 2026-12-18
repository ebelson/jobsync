import {
  adaptResponsesBody,
  chatGptFetch,
  readCompletedResponse,
  TOOL_NAMESPACE,
} from "@/lib/ai/chatgpt/responsesFetch";

const sse = (events: object[]) =>
  new Response(
    events.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join(""),
    { status: 200, headers: { "Content-Type": "text/event-stream" } },
  );

describe("adaptResponsesBody", () => {
  it("forces store false and stream true, and drops refused fields", () => {
    const out = adaptResponsesBody({
      model: "m",
      input: [],
      stream: false,
      store: true,
      temperature: 0.2,
      top_p: 1,
      metadata: {},
      user: "u",
      truncation: "auto",
      previous_response_id: "r",
      max_output_tokens: 100,
    });
    expect(out).toEqual({ model: "m", input: [], stream: true, store: false, max_output_tokens: 100 });
  });

  it("turns system input items into developer messages", () => {
    const out = adaptResponsesBody({
      input: [
        { role: "system", content: "rules" },
        { role: "user", content: [{ type: "input_text", text: "hi" }] },
      ],
    });
    expect(out.input[0]).toEqual({ role: "developer", content: "rules" });
    expect(out.input[1].role).toBe("user");
  });

  it("groups function tools in one namespace and keeps the others", () => {
    const fn = { type: "function", name: "add_job", parameters: {} };
    const web = { type: "web_search" };
    const out = adaptResponsesBody({ tools: [fn, web] });
    expect(out.tools).toEqual([
      { type: "namespace", name: TOOL_NAMESPACE, description: "JobSync tools", tools: [fn] },
      web,
    ]);
  });
});

describe("readCompletedResponse", () => {
  it("returns the completed response object", async () => {
    const res = sse([
      { type: "response.created", response: { id: "r1" } },
      { type: "response.output_text.delta", delta: "Hel" },
      { type: "response.completed", response: { id: "r1", status: "completed" } },
    ]);
    expect(await readCompletedResponse(res.body!)).toEqual({
      ok: true,
      response: { id: "r1", status: "completed" },
    });
  });

  it("reports a failed response with its error code", async () => {
    const res = sse([
      {
        type: "response.failed",
        response: { error: { code: "subscription_sharing_usage_limit_exceeded", message: "limit" } },
      },
    ]);
    expect(await readCompletedResponse(res.body!)).toEqual({
      ok: false,
      error: { code: "subscription_sharing_usage_limit_exceeded", message: "limit" },
    });
  });

  it("treats a stream that ends early as a failure", async () => {
    const res = sse([{ type: "response.output_text.delta", delta: "x" }]);
    const out = await readCompletedResponse(res.body!);
    expect(out.ok).toBe(false);
  });
});

describe("chatGptFetch", () => {
  const url = "https://api.openai.com/v1/responses";

  it("signs with the OAuth token and answers a non-streaming call with JSON", async () => {
    const base = vi.fn(async () =>
      sse([{ type: "response.completed", response: { id: "r2", output: [] } }]),
    );
    const f = chatGptFetch(async () => "tok", base as any);
    const res = await f(url, {
      method: "POST",
      headers: { Authorization: "Bearer placeholder" },
      body: JSON.stringify({ model: "m", input: [], temperature: 0 }),
    });
    const [, init] = base.mock.calls[0] as any[];
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual({ model: "m", input: [], store: false, stream: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "r2", output: [] });
  });

  it("passes a streaming call through untouched", async () => {
    const stream = sse([{ type: "response.completed", response: {} }]);
    const base = vi.fn(async () => stream);
    const f = chatGptFetch(async () => "tok", base as any);
    const res = await f(url, { method: "POST", body: JSON.stringify({ stream: true }) });
    expect(res).toBe(stream);
  });

  it("turns a failed stream into an OpenAI-shaped error", async () => {
    const base = vi.fn(async () =>
      sse([{ type: "response.failed", response: { error: { code: "c", message: "m" } } }]),
    );
    const f = chatGptFetch(async () => "tok", base as any);
    const res = await f(url, { method: "POST", body: JSON.stringify({}) });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: { message: "m", type: "chatgpt_plan_error", code: "c" },
    });
  });

  it("only adds the token on other endpoints", async () => {
    const base = vi.fn(async () => new Response("{}"));
    const f = chatGptFetch(async () => "tok", base as any);
    await f("https://api.openai.com/v1/models", { method: "GET" });
    const [, init] = base.mock.calls[0] as any[];
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
    expect(init.body).toBeUndefined();
  });
});
