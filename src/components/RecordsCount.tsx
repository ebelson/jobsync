"use client";
import { useTranslations } from "next-intl";

type RecordsCountProps = {
  count: number;
  total?: number;
  label?: string;
};

export function RecordsCount({
  count,
  total,
  label = "records",
}: RecordsCountProps) {
  const t = useTranslations("RecordsCount");
  return (
    <div className="text-xs text-muted-foreground whitespace-nowrap">
      {t("showing")} <strong>{t("n1To", { count: count })}</strong>
      {total !== undefined && (
        <>
          {" "}
          {t("of")}<strong> {total}</strong>
        </>
      )}{" "}
      {label}
    </div>
  );
}
