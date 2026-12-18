// Adapts AI SDK Responses API requests to what ChatGPT plan usage accepts
// (https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations):
// - store: false and stream: true on every request;
// - no temperature, top_p, metadata, user, truncation or previous_response_id;
// - no system-role input items (developer messages instead);
// - function and custom tools grouped in a namespace.
// A non-streaming SDK call is streamed anyway and answered with the
// response object from `response.completed`, the only success signal.

const UNSUPPORTED_FIELDS = [
  "temperature",
  "top_p",
  "metadata",
  "user",
  "truncation",
  "previous_response_id",
] as const;

export const TOOL_NAMESPACE = "jobsync";

export function adaptResponsesBody(body: Record<string, any>): Record<string, any> {
  const next: Record<string, any> = { ...body, store: false, stream: true };
  for (const field of UNSUPPORTED_FIELDS) delete next[field];

  if (Array.isArray(next.input)) {
    next.input = next.input.map((item: any) =>
      item && item.role === "system" ? { ...item, role: "developer" } : item,
    );
  }

  if (Array.isArray(next.tools) && next.tools.length) {
    const grouped = next.tools.filter(
      (t: any) => t?.type === "function" || t?.type === "custom",
    );
    if (grouped.length) {
      const others = next.tools.filter((t: any) => !grouped.includes(t));
      next.tools = [
        {
          type: "namespace",
          name: TOOL_NAMESPACE,
          description: "JobSync tools",
          tools: grouped,
        },
        ...others,
      ];
    }
  }
  return next;
}

/** Reads an SSE stream to the response.completed event's response object. */
export async function readCompletedResponse(
  body: ReadableStream<Uint8Array>,
): Promise<{ ok: true; response: any } | { ok: false; error: any }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return null;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return null;
    let event: any;
    try {
      event = JSON.parse(data);
    } catch {
      return null;
    }
    switch (event.type) {
      case "response.completed":
      case "response.incomplete":
        // An incomplete response is a valid answer the SDK knows how to report.
        return { ok: true as const, response: event.response };
      case "response.failed":
        return { ok: false as const, error: event.response?.error ?? event };
      case "error":
        return { ok: false as const, error: event.error ?? event };
      default:
        return null;
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);
      const result = handle(line);
      if (result) {
        reader.cancel().catch(() => {});
        return result;
      }
    }
    if (done) {
      const result = handle(buffer.trim());
      if (result) return result;
      return {
        ok: false,
        error: { code: "stream_ended", message: "The response ended before it completed." },
      };
    }
  }
}

const urlOf = (input: RequestInfo | URL) =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

/** A fetch for createOpenAI that signs requests with the ChatGPT token. */
export function chatGptFetch(
  getAccessToken: () => Promise<string>,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${await getAccessToken()}`);

    const isResponses = /\/responses$/.test(new URL(urlOf(input)).pathname);
    if (!isResponses || typeof init?.body !== "string") {
      return baseFetch(input, { ...init, headers });
    }

    const original = JSON.parse(init.body);
    const wantsStream = original.stream === true;
    const res = await baseFetch(input, {
      ...init,
      headers,
      body: JSON.stringify(adaptResponsesBody(original)),
    });
    if (wantsStream || !res.ok || !res.body) return res;

    const outcome = await readCompletedResponse(res.body);
    if (outcome.ok) {
      return new Response(JSON.stringify(outcome.response), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    // Shaped like an OpenAI error so the SDK reports the code and message.
    return new Response(
      JSON.stringify({
        error: {
          message: outcome.error?.message ?? "ChatGPT request failed",
          type: "chatgpt_plan_error",
          code: outcome.error?.code ?? null,
        },
      }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  };
}
