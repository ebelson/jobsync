// Test stand-in for next-intl: English messages, no provider needed.
import { createFormatter, createTranslator } from "use-intl";
import type { ReactNode } from "react";
import en from "../../messages/en.json";

const cache = new Map<string, ReturnType<typeof createTranslator>>();

function translator(namespace?: string) {
  const key = namespace ?? "";
  let t = cache.get(key);
  if (!t) {
    t = createTranslator({
      locale: "en",
      messages: en,
      namespace: namespace as never,
      timeZone: "UTC",
    }) as ReturnType<typeof createTranslator>;
    cache.set(key, t);
  }
  return t;
}

const formatter = createFormatter({ locale: "en", timeZone: "UTC" });

export const useTranslations = (namespace?: string) => translator(namespace);
export const useLocale = () => "en";
export const useFormatter = () => formatter;
export const useTimeZone = () => "UTC";
export const useMessages = () => en;
export const NextIntlClientProvider = ({ children }: { children: ReactNode }) => children;

export const getTranslations = async (
  arg?: string | { namespace?: string },
) => translator(typeof arg === "string" ? arg : arg?.namespace);
export const getLocale = async () => "en";
export const getMessages = async () => en;
export const getTimeZone = async () => "UTC";
export const getFormatter = async () => formatter;
