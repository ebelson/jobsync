"use client";

import Link from "next/link";
import { format } from "date-fns";
import { AlertTriangle, Clock, FileText, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { AutomationWithResume } from "@/models/automation.model";
import { AutomationSearchConfig } from "./AutomationSearchConfig";
import { useTranslations } from "next-intl";

interface AutomationSummaryCardProps {
  automation: AutomationWithResume;
  retired: boolean;
  resumeMissing: boolean;
  isRunning: boolean;
  totalJobs: number;
  newJobsCount: number;
}

export function AutomationSummaryCard({
  automation,
  retired,
  resumeMissing,
  isRunning,
  totalJobs,
  newJobsCount,
}: AutomationSummaryCardProps) {
  const t = useTranslations("AutomationSummaryCard");
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{t("status")}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  automation.status === "active" ? "default" : "secondary"
                }
              >
                {automation.status}
              </Badge>
              {isRunning && (
                <Badge variant="default" className="gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {t("running")}
                </Badge>
              )}
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("jobBoard")}</p>
            <p className="text-sm font-medium capitalize">{automation.jobBoard}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("matchThreshold")}</p>
            <p className="text-sm font-medium">{automation.matchThreshold}%</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("schedule")}</p>
            <p className="text-sm font-medium flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {automation.scheduleHour.toString().padStart(2, "0")}{t("n00Daily")}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("resume")}</p>
            {resumeMissing ? (
              <p className="text-amber-600 flex items-center gap-1 text-sm">
                <AlertTriangle className="h-4 w-4" />
                {t("missing")}
              </p>
            ) : (
              <Link
                href={`/dashboard/profile/resume/${automation.resume.id}`}
                className="text-sm font-medium flex items-center gap-1 hover:underline"
              >
                <FileText className="h-4 w-4" />
                {automation.resume.title}
              </Link>
            )}
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("nextRun")}</p>
            <p className="text-sm font-medium">
              {automation.nextRunAt && automation.status === "active"
                ? format(new Date(automation.nextRunAt), "MMM d, h:mm a")
                : "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("lastRun")}</p>
            <p className="text-sm font-medium">
              {automation.lastRunAt
                ? format(new Date(automation.lastRunAt), "MMM d, h:mm a")
                : t("never")}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("discoveredJobs")}</p>
            <p className="text-sm font-medium">
              {totalJobs} {t("total")}
              {newJobsCount > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {t("new", { newJobsCount: newJobsCount })}</Badge>
              )}
            </p>
          </div>
        </div>

        <AutomationSearchConfig
          sourceConfig={automation.sourceConfig}
          jobBoard={automation.jobBoard}
          retired={retired}
        />
      </CardContent>
    </Card>
  );
}
