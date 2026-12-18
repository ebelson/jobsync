"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Star } from "lucide-react";
import { AppVersionInfo } from "@/models/version.model";
import packageJson from "../../package.json";
import { useTranslations } from "next-intl";

interface SupportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version?: AppVersionInfo | null;
}

export function SupportDialog({
  open,
  onOpenChange,
  version,
}: SupportDialogProps) {
  const t = useTranslations("SupportDialog");
  const appVersion = packageJson.version;
  const currentYear = new Date().getFullYear();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("support")}</DialogTitle>
          <DialogDescription className="space-y-1">
            <a
              href="https://github.com/Gsync/jobsync/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="block text-primary hover:underline"
            >
              {t("httpsGithubComGsyncJobsync")}
            </a>
            <a
              href="https://github.com/Gsync/jobsync/discussions"
              target="_blank"
              rel="noopener noreferrer"
              className="block text-primary hover:underline"
            >
              {t("httpsGithubComGsyncJobsync2")}
            </a>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <a
            href="https://github.com/Gsync/jobsync"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 transition-colors hover:bg-amber-500/20"
          >
            <Star className="h-5 w-5 shrink-0 fill-amber-400 text-amber-500 transition-transform group-hover:scale-110" />
            <span className="space-y-0.5">
              <span className="block text-sm font-semibold">
                {t("isJobsyncHelpingYourSearch")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t("itTakesOneClickAnd")}
              </span>
            </span>
          </a>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("version")}</h3>
            <p className="text-sm text-muted-foreground">v{appVersion}</p>
            {version?.updateAvailable && (
              <p className="text-sm">
                <a
                  href={version.releaseUrl ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {t("isAvailable", { latest: version.latest ?? "" })}</a>
              </p>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("copyright")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("jobsyncAllRightsReserved", { currentYear: currentYear })}</p>
            <a
              href="https://jobsync.ca/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline"
            >
              {t("httpsJobsyncCa")}
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
