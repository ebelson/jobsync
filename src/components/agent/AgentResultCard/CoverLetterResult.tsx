"use client";

import Link from "next/link";
import { AgentMarkdown } from "@/components/agent/AgentMarkdown";
import { JobResumeFooter } from "@/components/agent/AgentResultCard/JobResumeFooter";
import { NoResumesNotice } from "@/components/agent/AgentResultCard/NoResumesNotice";
import { ResumeSelectionPrompt } from "@/components/agent/AgentResultCard/ResumeSelectionPrompt";
import type { AgentCoverLetterResult } from "@/models/agent.model";
import { useTranslations } from "next-intl";

// The letter comes from the tool output, not from the streamed text: the
// stream is a progress indicator and the output is what was saved.
export function CoverLetterResult({ output }: { output: AgentCoverLetterResult }) {
  const t = useTranslations("CoverLetterResult");
  if (output.status === "no_job") {
    return (
      <p className="text-sm">
        {t("openTheJobYouWant")}
      </p>
    );
  }

  if (output.status === "no_description") {
    return (
      <p className="text-sm">
        <strong>{output.jobTitle}</strong> {t("hasNoRealDescriptionYet")}
      </p>
    );
  }

  if (output.status === "no_resumes") {
    return <NoResumesNotice />;
  }

  if (output.status === "needs_selection") {
    return (
      <ResumeSelectionPrompt
        toolName="generate_cover_letter"
        prompt="Which resume should the letter draw on?"
        resumes={output.resumes}
        messageFor={(title) =>
          `Write a cover letter for this job using my resume "${title}"`
        }
      />
    );
  }

  if (output.status === "unreadable") {
    return (
      <p className="text-sm">
        {t("couldnTRead")} <strong>{output.title}</strong> — {output.reason}
      </p>
    );
  }

  if (output.status === "generation_failed") {
    return (
      <p className="text-sm">
        {t("couldnTWriteALetter")} <strong>{output.jobTitle}</strong> —{" "}
        {output.reason}
      </p>
    );
  }

  return (
    <div className="text-sm">
      <AgentMarkdown text={output.body} />
      <JobResumeFooter output={output} relation="drawn from" />
      {output.saved ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("savedAs")}{output.coverLetterTitle}” —{" "}
          <Link href="/dashboard/profile" className="underline">
            {t("editItInProfileDocuments")}
          </Link>
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("letterNotSaved", { saveError: output.saveError ?? "" })}</p>
      )}
    </div>
  );
}
