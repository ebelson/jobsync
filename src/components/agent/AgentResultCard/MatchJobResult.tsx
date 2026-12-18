"use client";

import { AgentMatchContent } from "@/components/agent/AgentMatchContent";
import { JobResumeFooter } from "@/components/agent/AgentResultCard/JobResumeFooter";
import { NoResumesNotice } from "@/components/agent/AgentResultCard/NoResumesNotice";
import { ResumeSelectionPrompt } from "@/components/agent/AgentResultCard/ResumeSelectionPrompt";
import type { AgentMatchJobResult } from "@/models/agent.model";
import { useTranslations } from "next-intl";

// The score and body come from the tool output, not from parsed prose — the
// match is a server-side generation, so the card cannot disagree with what
// was saved.
export function MatchJobResult({ output }: { output: AgentMatchJobResult }) {
  const t = useTranslations("MatchJobResult");
  if (output.status === "no_job") {
    return (
      <p className="text-sm">
        {t("openTheJobYouWant")}
      </p>
    );
  }

  if (output.status === "no_resumes") {
    return <NoResumesNotice />;
  }

  if (output.status === "needs_selection") {
    return (
      <ResumeSelectionPrompt
        toolName="match_job"
        prompt="Which resume should I match against?"
        resumes={output.resumes}
        messageFor={(title) => `Match this job against my resume "${title}"`}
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
        {t("couldnTMatch")} <strong>{output.jobTitle}</strong> — {output.reason}
      </p>
    );
  }

  return (
    <div className="text-sm">
      <AgentMatchContent body={output.body} scores={output.scores} />
      <JobResumeFooter output={output} relation="matched against" />
      {!output.saved && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("matchNotSaved", { saveError: output.saveError ?? "" })}</p>
      )}
    </div>
  );
}
