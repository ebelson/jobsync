"use client";
import { useTranslations } from "next-intl";

/**
 * Translates a fixed English label (status, stage, menu entry, job type…)
 * through the "Labels" dictionary. Unknown labels, such as names the user
 * typed, are shown as they are.
 */
export function useLabel() {
  const t = useTranslations("Labels");
  return (label: string | null | undefined): string => {
    if (!label) return label ?? "";
    const key = label.replace(/\./g, "");
    return t.has(key as never) ? t(key as never) : label;
  };
}

export function TL({ children }: { children?: string | null }) {
  const label = useLabel();
  return <>{label(children)}</>;
}
