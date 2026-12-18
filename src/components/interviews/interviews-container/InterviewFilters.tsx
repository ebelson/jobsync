"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InterviewFilterOption } from "@/models/interview.model";
import { useTranslations } from "next-intl";
import { TL } from "@/components/TL";

// Select cannot hold an empty-string value, so all-of-them gets a sentinel
const ALL = "all";

type Props = {
  rounds: InterviewFilterOption[];
  companies: InterviewFilterOption[];
  stageTypeId?: string;
  companyId?: string;
  onRoundChange: (id?: string) => void;
  onCompanyChange: (id?: string) => void;
};

export function InterviewFilters({
  rounds,
  companies,
  stageTypeId,
  companyId,
  onRoundChange,
  onCompanyChange,
}: Props) {
  const t = useTranslations("InterviewFilters");
  return (
    <>
      <Select
        value={stageTypeId ?? ALL}
        onValueChange={(v) => onRoundChange(v === ALL ? undefined : v)}
      >
        <SelectTrigger aria-label={t("filterByRound")} className="h-8 w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("allRounds")}</SelectItem>
          {rounds.map((round) => (
            <SelectItem key={round.id} value={round.id}>
              <TL>{round.label}</TL>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={companyId ?? ALL}
        onValueChange={(v) => onCompanyChange(v === ALL ? undefined : v)}
      >
        <SelectTrigger aria-label={t("filterByCompany")} className="h-8 w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("allCompanies")}</SelectItem>
          {companies.map((company) => (
            <SelectItem key={company.id} value={company.id}>
              <TL>{company.label}</TL>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
