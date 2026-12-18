"use server";

import db from "@/lib/db";
import { requireUser } from "./shared";
import { handleError } from "@/lib/utils";
import {
  beginSignIn,
  ChatGptSignInError,
  completeSignIn,
  revokeRefreshToken,
} from "@/lib/ai/chatgpt/oauth";
import {
  CHATGPT_PROVIDER,
  loadCredentials,
  saveCredentials,
} from "@/lib/ai/chatgpt/credentials";

export interface ChatGptStatus {
  connected: boolean;
  email?: string;
  connectedAt?: string;
}

export async function getChatGptStatus(): Promise<{
  success: boolean;
  data?: ChatGptStatus;
  message?: string;
}> {
  try {
    const user = await requireUser();
    const creds = await loadCredentials(user.id);
    return {
      success: true,
      data: creds
        ? { connected: true, email: creds.email, connectedAt: new Date(creds.savedAt).toISOString() }
        : { connected: false },
    };
  } catch (error) {
    return handleError(error, "Failed to read the ChatGPT connection") as {
      success: boolean;
      message: string;
    };
  }
}

/** Returns the OpenAI sign-in URL. Reuses the issued client ID on reconnect. */
export async function startChatGptSignIn(): Promise<{
  success: boolean;
  data?: { authorizeUrl: string };
  message?: string;
}> {
  try {
    const user = await requireUser();
    const existing = await loadCredentials(user.id);
    return { success: true, data: { authorizeUrl: beginSignIn(user.id, existing ?? undefined) } };
  } catch (error) {
    return handleError(error, "Failed to start the ChatGPT sign-in") as {
      success: boolean;
      message: string;
    };
  }
}

/** Finishes the sign-in from the 127.0.0.1 address the browser landed on. */
export async function finishChatGptSignIn(callbackUrl: string): Promise<{
  success: boolean;
  data?: ChatGptStatus;
  message?: string;
}> {
  try {
    const user = await requireUser();
    const existing = await loadCredentials(user.id);
    const creds = await completeSignIn(user.id, callbackUrl);
    // A reconnect must land on the same ChatGPT account.
    if (existing && existing.clientId === creds.clientId && existing.subject !== creds.subject) {
      throw new ChatGptSignInError(
        "This is a different ChatGPT account. Disconnect first to switch accounts.",
      );
    }
    await saveCredentials(user.id, creds);
    return {
      success: true,
      data: { connected: true, email: creds.email, connectedAt: new Date(creds.savedAt).toISOString() },
    };
  } catch (error) {
    if (error instanceof ChatGptSignInError) {
      return { success: false, message: error.message };
    }
    return handleError(error, "Failed to finish the ChatGPT sign-in") as {
      success: boolean;
      message: string;
    };
  }
}

export async function disconnectChatGpt(): Promise<{ success: boolean; message?: string }> {
  try {
    const user = await requireUser();
    const creds = await loadCredentials(user.id);
    if (creds) await revokeRefreshToken(creds);
    await db.apiKey.deleteMany({ where: { userId: user.id, provider: CHATGPT_PROVIDER } });
    return { success: true };
  } catch (error) {
    return handleError(error, "Failed to disconnect ChatGPT") as {
      success: boolean;
      message: string;
    };
  }
}
