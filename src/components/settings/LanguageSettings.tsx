"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { setLocale } from "@/actions/locale.actions";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

function LanguageSettings() {
  const t = useTranslations("LanguageSettings");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = (value: string) =>
    startTransition(async () => {
      const result = await setLocale(value);
      if (result.success) router.refresh();
    });

  return (
    <div className="space-y-2 mt-8">
      <h3 className="text-lg font-medium">{t("title")}</h3>
      <p className="text-sm text-muted-foreground">{t("description")}</p>
      <Select value={locale} onValueChange={change} disabled={pending}>
        <SelectTrigger className="w-[220px]" aria-label={t("title")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LOCALES.map((l) => (
            <SelectItem key={l} value={l}>
              {LOCALE_NAMES[l]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default LanguageSettings;
