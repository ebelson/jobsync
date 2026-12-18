"use client";

import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import type { CreateAutomationInput } from "@/models/automation.schema";
import { useTranslations } from "next-intl";

export function StepBasics({
  form,
}: {
  form: UseFormReturn<CreateAutomationInput>;
}) {
  const t = useTranslations("StepBasics");
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("automationName")}</FormLabel>
            <FormControl>
              <Input placeholder={t("eGFullStackJobs")} {...field} />
            </FormControl>
            <FormDescription>
              {t("aDescriptiveNameToIdentify")}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="jobBoard"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("jobBoard")}</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder={t("selectAJobBoard")} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="greenhouse">
                  {t("greenhouseCompanyBoards")}
                </SelectItem>
                <SelectItem value="lever">{t("leverCompanyBoards")}</SelectItem>
                <SelectItem value="ashby">{t("ashbyCompanyBoards")}</SelectItem>
              </SelectContent>
            </Select>
            <FormDescription>
              {t("trackSpecificCompaniesJobBoards")}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
