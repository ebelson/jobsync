"use client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { Pencil, StickyNote, Trash } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { format } from "date-fns";
import { useState } from "react";
import {
  JobResponse,
  JobSortField,
  JobStatus,
  getJobTypeLabel,
  getWorkplaceTypeLabel,
} from "@/models/job.model";
import type { SortState } from "@/models/sort.model";
import { SortableTableHead } from "../SortableTableHead";
import Link from "next/link";
import { DeleteAlertDialog } from "../DeleteAlertDialog";
import { CircularScore } from "@/components/CircularScore";
import { JobStatusBadgeMenu } from "./JobStatusBadgeMenu";
import { TooltipProvider } from "../ui/tooltip";
import { JobActionsMenu } from "./JobActionsMenu";
import { MatchJobButton } from "./MatchJobButton";
import { CompanyLogo } from "./CompanyLogo";
import { useTranslations } from "next-intl";
import { TL } from "@/components/TL";

type MyJobsTableProps = {
  jobs: JobResponse[];
  jobStatuses: JobStatus[];
  deleteJob: (id: string) => void;
  editJob: (id: string) => void;
  onChangeJobStatus: (id: string, status: JobStatus) => void;
  onAddNote: (jobId: string) => void;
  sort: SortState<JobSortField> | null;
  onSort: (field: JobSortField) => void;
};

function MyJobsTable({
  jobs,
  jobStatuses,
  deleteJob,
  editJob,
  onChangeJobStatus,
  onAddNote,
  sort,
  onSort,
}: MyJobsTableProps) {
  const t = useTranslations("MyJobsTable");
  const [alertOpen, setAlertOpen] = useState(false);
  const [jobIdToDelete, setJobIdToDelete] = useState("");

  const onDeleteJob = (jobId: string) => {
    setAlertOpen(true);
    setJobIdToDelete(jobId);
  };

  return (
    <TooltipProvider delayDuration={300}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="hidden w-[100px] sm:table-cell">
              <span className="sr-only">{t("companyLogo")}</span>
            </TableHead>
            <SortableTableHead
              field="appliedDate"
              sort={sort}
              onSort={onSort}
              className="hidden md:table-cell"
            >
              {t("applied")}
            </SortableTableHead>
            <SortableTableHead field="title" sort={sort} onSort={onSort}>
              {t("title")}
            </SortableTableHead>
            <SortableTableHead field="company" sort={sort} onSort={onSort}>
              {t("company")}
            </SortableTableHead>
            <SortableTableHead
              field="location"
              sort={sort}
              onSort={onSort}
              className="hidden md:table-cell"
            >
              {t("location")}
            </SortableTableHead>
            <TableHead>{t("status")}</TableHead>
            <SortableTableHead
              field="matchScore"
              sort={sort}
              onSort={onSort}
              className="hidden md:table-cell text-center"
            >
              {t("match")}
            </SortableTableHead>
            <SortableTableHead
              field="source"
              sort={sort}
              onSort={onSort}
              className="hidden md:table-cell"
            >
              {t("source")}
            </SortableTableHead>
            <TableHead>
              <span className="sr-only">{t("actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job: JobResponse) => {
            return (
              <TableRow key={job.id}>
                <TableCell className="hidden sm:table-cell">
                  <CompanyLogo
                    logoUrl={job.Company?.logoUrl}
                    className="h-8 w-8 min-w-8"
                  />
                </TableCell>
                <TableCell className="hidden md:table-cell w-[120px] whitespace-nowrap">
                  {job.appliedDate
                    ? format(job.appliedDate, "PP")
                    : t("notApplied")}
                  {job.createdAt && (
                    <span className="block text-xs text-muted-foreground">
                      {t("added")} {format(job.createdAt, "PP")}
                    </span>
                  )}
                </TableCell>
                <TableCell className="font-medium cursor-pointer max-w-[120px] md:max-w-[220px]">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/dashboard/myjobs/${job?.id}`}
                      className="block truncate text-primary underline-offset-4 hover:underline"
                    >
                      <TL>{job.JobTitle?.label}</TL>
                    </Link>
                    {(job._count?.Notes ?? 0) > 0 && (
                      <Badge
                        variant="secondary"
                        className="text-xs px-1.5 py-0 h-5 shrink-0"
                      >
                        <StickyNote className="h-3 w-3 mr-0.5" />
                        {job._count!.Notes}
                      </Badge>
                    )}
                  </div>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {[
                      getJobTypeLabel(job.jobType),
                      job.workplaceType
                        ? getWorkplaceTypeLabel(job.workplaceType)
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </TableCell>
                <TableCell className="font-medium max-w-[100px] md:max-w-[160px]">
                  {job.Company?.id ? (
                    <Link
                      href={`/dashboard/admin/companies/${job.Company.id}`}
                      className="block truncate text-teal-600 underline-offset-4 hover:underline"
                    >
                      <TL>{job.Company.label}</TL>
                    </Link>
                  ) : (
                    <span className="block truncate"><TL>{job.Company?.label}</TL></span>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell whitespace-nowrap max-w-[120px]">
                  <span className="block truncate"><TL>{job.Location?.label}</TL></span>
                </TableCell>
                <TableCell>
                  <JobStatusBadgeMenu
                    job={job}
                    jobStatuses={jobStatuses}
                    onChangeJobStatus={onChangeJobStatus}
                    className="w-[110px] whitespace-nowrap justify-center"
                  />
                </TableCell>
                <TableCell className="hidden md:table-cell text-center">
                  {job.matchScore != null ? (
                    <CircularScore
                      score={job.matchScore}
                      size="sm"
                      animate={false}
                      className="mx-auto"
                    />
                  ) : (
                    <MatchJobButton jobId={job.id} />
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <TL>{job.JobSource?.label}</TL>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title={t("editJob")}
                      aria-label={t("editJob")}
                      onClick={() => editJob(job.id)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={t("deleteJob")}
                      aria-label={t("deleteJob")}
                      className="text-destructive hover:text-destructive"
                      onClick={() => onDeleteJob(job.id)}
                    >
                      <Trash className="h-4 w-4" />
                    </Button>
                    <JobActionsMenu
                      job={job}
                      jobStatuses={jobStatuses}
                      onChangeJobStatus={onChangeJobStatus}
                      onAddNote={onAddNote}
                    />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <DeleteAlertDialog
        pageTitle="job"
        open={alertOpen}
        onOpenChange={setAlertOpen}
        onDelete={() => deleteJob(jobIdToDelete)}
      />
    </TooltipProvider>
  );
}

export default MyJobsTable;
