"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Briefcase } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CircularScore } from "@/components/CircularScore";
import { StatusBadge } from "@/components/StatusBadge";
import { JobTabEmptyState } from "@/components/myjobs/job-details/JobTabEmptyState";
import { getJobStatusBadgeColor } from "@/lib/badge-colors";
import type { CompanyJobRow } from "@/models/companyDetails.model";
import { useTranslations } from "next-intl";
import { TL } from "@/components/TL";

type CompanyJobsTabProps = {
  jobs: CompanyJobRow[];
};

// Read-only on purpose: every job action already lives on the job's own page
export function CompanyJobsTab({ jobs }: CompanyJobsTabProps) {
  const t = useTranslations("CompanyJobsTab");
  if (jobs.length === 0) {
    return (
      <JobTabEmptyState
        icon={Briefcase}
        title={t("noJobsAtThisCompany")}
        description={t("jobsYouAddOrAccept")}
      />
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("title")}</TableHead>
          <TableHead>{t("status")}</TableHead>
          <TableHead className="hidden md:table-cell">{t("location")}</TableHead>
          <TableHead className="hidden md:table-cell">{t("applied")}</TableHead>
          <TableHead>{t("match")}</TableHead>
          <TableHead className="hidden md:table-cell">{t("source")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => (
          <TableRow key={job.id}>
            <TableCell className="font-medium">
              <Link
                href={`/dashboard/myjobs/${job.id}`}
                className="hover:underline underline-offset-4"
              >
                <TL>{job.JobTitle.label}</TL>
              </Link>
            </TableCell>
            <TableCell>
              <StatusBadge
                label={job.Status.label}
                color={getJobStatusBadgeColor(job.Status.value)}
              />
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {job.Location?.label ?? "—"}
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {job.appliedDate
                ? format(new Date(job.appliedDate), "PP")
                : job.applied
                  ? t("applied")
                  : t("notApplied")}
            </TableCell>
            <TableCell>
              {job.matchScore != null ? (
                <CircularScore score={job.matchScore} size="sm" />
              ) : (
                "—"
              )}
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {job.JobSource?.label ?? "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
