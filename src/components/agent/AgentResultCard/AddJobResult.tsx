"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { AgentAddJobResult } from "@/models/agent.model";
import { useTranslations } from "next-intl";

// Composed from the tool result's STRUCTURED fields, never from
// createJobFromNames' message string — that prose is MCP-facing protocol text
// naming update_job and allowDuplicate, tools this surface does not expose.
export function AddJobResult({
  output,
  input,
}: {
  output: AgentAddJobResult;
  input: Record<string, unknown>;
}) {
  const t = useTranslations("AddJobResult");
  if (output.validationError) {
    return (
      <p className="text-sm">
        {t("couldNotAddTheJob")} {output.displayError ?? output.validationError}
      </p>
    );
  }

  if (output.duplicateOf) {
    return (
      <div className="text-sm">
        <p>
          {t("alreadyTracked")} <strong>{output.duplicateOf.title}</strong> {t("at")}{" "}
          <strong>{output.duplicateOf.company}</strong>{t("noSecondJobWasCreated")}
        </p>
        <Link
          className="text-xs underline"
          href={`/dashboard/myjobs/${output.duplicateOf.id}`}
        >
          {t("openTheExistingJob")}
        </Link>
      </div>
    );
  }

  const newEntities = output.resolutions
    .filter((r) => r.created)
    .map((r) => r.label);
  const jobTitle = typeof input.jobTitle === "string" ? input.jobTitle : "job";
  const company = typeof input.company === "string" ? input.company : undefined;

  return (
    <div className="text-sm">
      <p>
        {t("added")} <strong>{jobTitle}</strong>
        {company ? ` at ${company}` : ""}.
      </p>
      {output.jobId && (
        <Link
          className="text-xs underline"
          href={`/dashboard/myjobs/${output.jobId}`}
        >
          {t("openTheJob")}
        </Link>
      )}
      {newEntities.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("new")} {newEntities.join(", ")}
        </p>
      )}
      {output.descriptionChars !== undefined && (
        <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            {t("description")}{" "}
            {output.descriptionSource === "pasted"
              ? "pasted verbatim"
              : "model-supplied"}{" "}
            · {output.descriptionChars} {t("chars")}
          </span>
          {output.descriptionCompleteness && (
            <Badge variant="outline">{output.descriptionCompleteness}</Badge>
          )}
        </p>
      )}
    </div>
  );
}
