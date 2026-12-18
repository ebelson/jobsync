"use client";
import { useTranslations } from "next-intl";

export function NoResumesNotice() {
  const t = useTranslations("NoResumesNotice");
  return (
    <p className="text-sm">
      {t("youDonTHaveAny")}
    </p>
  );
}
