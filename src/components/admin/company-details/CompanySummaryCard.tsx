"use client";

import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { BoardCell } from "@/components/admin/BoardCell";
import { formatUrl } from "@/lib/utils";
import type { Company } from "@/models/job.model";
import { hostnameOf } from "./hostname";
import { useTranslations } from "next-intl";

type CompanySummaryCardProps = {
  company: Company;
  jobsCount: number;
  appliedCount: number;
  contactsCount: number;
};

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-medium">{children}</div>
    </div>
  );
}

function HostLink({ url }: { url?: string | null }) {
  const host = hostnameOf(url);
  if (!url || !host) return <>—</>;
  return (
    <a
      href={formatUrl(url)}
      target="_blank"
      rel="noopener noreferrer"
      className="hover:underline underline-offset-4"
    >
      {host}
    </a>
  );
}

export function CompanySummaryCard({
  company,
  jobsCount,
  appliedCount,
  contactsCount,
}: CompanySummaryCardProps) {
  const t = useTranslations("CompanySummaryCard");
  return (
    <Card data-testid="company-summary">
      <CardContent className="pt-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Fact label={t("watchlist")}>
            {company.watched ? (
              <>
                {t("watched")}
                {company.watchedAt && (
                  <span className="block text-sm font-normal text-muted-foreground">
                    {formatDistanceToNow(new Date(company.watchedAt), {
                      addSuffix: true,
                    })}
                  </span>
                )}
              </>
            ) : (
              t("notWatched")
            )}
          </Fact>
          <Fact label={t("board")}>
            <BoardCell company={company} />
          </Fact>
          <Fact label={t("industry")}>{company.industry || "—"}</Fact>
          <Fact label={t("size")}>{company.size || "—"}</Fact>
          <Fact label={t("website")}>
            <HostLink url={company.websiteUrl} />
          </Fact>
          <Fact label={t("careersPage")}>
            <HostLink url={company.careersUrl} />
          </Fact>
          <Fact label={t("linkedin")}>
            <HostLink url={company.linkedinUrl} />
          </Fact>
          <Fact label={t("jobs")}>{jobsCount}</Fact>
          <Fact label={t("applied")}>{appliedCount}</Fact>
          <Fact label={t("contacts")}>{contactsCount}</Fact>
        </div>
        {company.notes && (
          <div className="mt-4 border-t pt-4" data-testid="company-notes">
            <p className="text-sm text-muted-foreground">{t("notes")}</p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{company.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
