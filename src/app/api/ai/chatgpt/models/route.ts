import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { getValidAccessToken } from "@/lib/ai/chatgpt/credentials";
import { log } from "@/lib/telemetry";

// The plan's models: GET /v1/models with the OAuth token answers
// { models: [{ slug, display_name, visibility }] }.
export async function GET() {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = await getValidAccessToken(userId);
    const response = await fetch("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch ChatGPT models" },
        { status: response.status },
      );
    }
    return NextResponse.json(await response.json());
  } catch (error) {
    log.error("Error fetching models", { provider: "chatgpt", error: String(error) });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch ChatGPT models" },
      { status: 500 },
    );
  }
}
