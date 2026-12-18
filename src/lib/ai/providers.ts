import { resolveApiKey } from "@/lib/api-key-resolver";
import { PROVIDER_REGISTRY } from "@/lib/ai/provider-registry";
import { PROVIDER_FACTORIES } from "@/lib/ai/provider-registry.server";
import { MissingCredentialError } from "@/lib/ai/tools/errors";
import { createChatGptModel } from "@/lib/ai/chatgpt/model";

export type ProviderType = "openai" | "chatgpt" | "anthropic" | "ollama" | "deepseek" | "openrouter" | "gemini" | "openai-compatible";

export async function getModel(
  provider: ProviderType,
  modelName: string,
  userId?: string,
) {
  const entry = PROVIDER_REGISTRY[provider];
  if (!entry) throw new Error(`Unknown AI provider: ${provider}`);

  const factory = PROVIDER_FACTORIES[provider];
  if (!factory) throw new Error(`No factory for provider: ${provider}`);

  const credential = await resolveApiKey(userId, provider);
  if (!credential)
    throw new MissingCredentialError(entry.displayName);

  // Tokens expire hourly and rotate, so the model refreshes them per request.
  if (provider === "chatgpt") {
    if (!userId) throw new MissingCredentialError(entry.displayName);
    return createChatGptModel(userId, modelName);
  }

  return factory(credential, modelName);
}
