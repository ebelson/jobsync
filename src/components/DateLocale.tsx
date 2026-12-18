"use client";
import { useLocale } from "next-intl";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import { applyDateLocale } from "@/i18n/dateLocale";

// Rendered before the page so date-fns already uses the right language.
export function DateLocale() {
  const locale = useLocale();
  applyDateLocale(isLocale(locale) ? locale : DEFAULT_LOCALE);
  return null;
}
