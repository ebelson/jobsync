"use client";

import { APP_CONSTANTS } from "@/lib/constants";
import type { CreateAutomationInput } from "@/models/automation.schema";
import type { AtsConfigValue } from "../AtsSearchStep";
import type { WizardResume } from "./wizardConfig";
import { useTranslations } from "next-intl";

export function StepReview({
  formValues,
  atsConfig,
  selectedResume,
}: {
  formValues: CreateAutomationInput;
  atsConfig: AtsConfigValue;
  selectedResume?: WizardResume;
}) {
  const t = useTranslations("StepReview");
  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex justify-between">
        <span className="text-muted-foreground">{t("name")}</span>
        <span className="font-medium">{formValues.name || "-"}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{t("jobBoard")}</span>
        <span className="font-medium capitalize">
          {formValues.jobBoard || "-"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{t("companies")}</span>
        <span className="font-medium text-right">
          {atsConfig.companies?.length
            ? atsConfig.companies.map((c) => c.name).join(", ")
            : "-"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{t("targetTitles")}</span>
        <span className="font-medium text-right">
          {atsConfig.targetTitles?.length
            ? atsConfig.targetTitles.join(", ")
            : t("any")}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{t("locations")}</span>
        <span className="font-medium text-right">
          {atsConfig.locations?.length
            ? `${atsConfig.locations.join(", ")}${
                atsConfig.strictLocation ? " (strict)" : ""
              }`
            : t("anyLocation")}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{t("jobsAnalyzedPerRun")}</span>
        <span className="font-medium text-right">
          {atsConfig.topK ?? APP_CONSTANTS.MAX_JOBS_PER_RUN}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{t("saveAdditionalListings")}</span>
        <span className="font-medium text-right">
          {atsConfig.saveUnanalyzed !== false ? t("yes") : t("no")}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{t("resume")}</span>
        <span className="font-medium">
          {selectedResume?.title || t("notSelected")}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{t("matchThreshold")}</span>
        <span className="font-medium">{formValues.matchThreshold ?? 80}%</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{t("schedule")}</span>
        <span className="font-medium">
          {t("dailyAt")}{" "}
          {(formValues.scheduleHour ?? 8).toString().padStart(2, "0")}:00
        </span>
      </div>
    </div>
  );
}
