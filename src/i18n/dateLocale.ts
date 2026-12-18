import { setDefaultOptions } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import type { Locale } from "./config";

const DATE_LOCALES = { en: enUS, fr } as const;

/** Makes date-fns format dates (months, weekdays) in the interface language. */
export function applyDateLocale(locale: Locale) {
  setDefaultOptions({ locale: DATE_LOCALES[locale] });
}
