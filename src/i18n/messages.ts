import type { Locale } from "./config";
import en from "../../messages/en.json";

type Messages = { [key: string]: string | Messages };

/** Deep-merges `override` onto `base`, so untranslated keys fall back to English. */
export function withFallback(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    out[key] =
      typeof value === "object" && typeof current === "object"
        ? withFallback(current, value)
        : value;
  }
  return out;
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === "en") return en;
  const translated = (await import(`../../messages/${locale}.json`)).default as Messages;
  return withFallback(en, translated);
}
