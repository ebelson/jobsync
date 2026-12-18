import "server-only";

import { createOpenAI } from "@ai-sdk/openai";
import { getValidAccessToken } from "./credentials";
import { chatGptFetch } from "./responsesFetch";

/** A Responses API model billed to the user's ChatGPT plan. */
export function createChatGptModel(userId: string, modelName: string) {
  const provider = createOpenAI({
    // Replaced per request by chatGptFetch with the OAuth access token.
    apiKey: "chatgpt-oauth",
    fetch: chatGptFetch(() => getValidAccessToken(userId)),
  });
  return provider.responses(modelName);
}
