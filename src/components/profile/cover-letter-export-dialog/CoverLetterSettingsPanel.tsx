"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DisclosureGroup,
  ROW,
  SelectRow,
  StepperRow,
} from "@/components/pdf-export/settings-rows";
import {
  formatSettingValue,
  PDF_FONT_LABELS,
} from "@/models/pdfExport.model";
import type {
  CoverLetterExportSettings,
  CoverLetterNumericSetting,
} from "@/models/coverLetterExport.model";
import { useTranslations } from "next-intl";

type CoverLetterSettingsPanelProps = {
  settings: CoverLetterExportSettings;
  onChange: (settings: CoverLetterExportSettings) => void;
  onReset?: () => void;
  isDefault?: boolean;
  /** False once the lookup has resolved and found no contact info. */
  hasLetterhead: boolean;
  headline: string;
  onHeadlineChange: (headline: string) => void;
};

const ID_PREFIX = "cover-letter-export";

export function CoverLetterSettingsPanel({
  settings,
  onChange,
  onReset,
  isDefault,
  hasLetterhead,
  headline,
  onHeadlineChange,
}: CoverLetterSettingsPanelProps) {
  const t = useTranslations("CoverLetterSettingsPanel");
  const setNumber = (field: CoverLetterNumericSetting) => (value: number) =>
    onChange({ ...settings, [field]: value });

  const typographySummary = [
    PDF_FONT_LABELS[settings.font],
    formatSettingValue("fontSize", settings.fontSize),
    `${formatSettingValue("lineHeight", settings.lineHeight)} line`,
  ].join(" • ");

  const layoutSummary = [
    `${settings.marginVertical} × ${settings.marginHorizontal} pt margins`,
    `${settings.paragraphSpacing} pt paragraphs`,
  ].join(" • ");

  return (
    <div className="flex flex-col gap-4">
      {hasLetterhead && (
        <DisclosureGroup
          title={t("letterhead")}
          summary={headline.trim() || "No headline"}
        >
          <div className={ROW}>
            <Label
              htmlFor={`${ID_PREFIX}-headline`}
              className="cursor-pointer font-normal"
            >
              {t("headline")}
            </Label>
            <Input
              id={`${ID_PREFIX}-headline`}
              value={headline}
              onChange={(event) => onHeadlineChange(event.target.value)}
              placeholder={t("leaveBlankToOmit")}
              className="h-8 w-full text-sm"
            />
          </div>
        </DisclosureGroup>
      )}

      {/* No Template row: a cover letter has exactly one style. */}
      <DisclosureGroup title={t("typography")} summary={typographySummary}>
        <SelectRow
          id={`${ID_PREFIX}-font`}
          label={t("font")}
          value={settings.font}
          labels={PDF_FONT_LABELS}
          onSelect={(font) => onChange({ ...settings, font })}
        />
        <StepperRow
          idPrefix={ID_PREFIX}
          field="fontSize"
          value={settings.fontSize}
          onCommit={setNumber("fontSize")}
        />
        <StepperRow
          idPrefix={ID_PREFIX}
          field="lineHeight"
          value={settings.lineHeight}
          onCommit={setNumber("lineHeight")}
        />
      </DisclosureGroup>

      <DisclosureGroup title={t("layout")} summary={layoutSummary}>
        <StepperRow
          idPrefix={ID_PREFIX}
          field="marginVertical"
          value={settings.marginVertical}
          onCommit={setNumber("marginVertical")}
        />
        <StepperRow
          idPrefix={ID_PREFIX}
          field="marginHorizontal"
          value={settings.marginHorizontal}
          onCommit={setNumber("marginHorizontal")}
        />
        <StepperRow
          idPrefix={ID_PREFIX}
          field="paragraphSpacing"
          value={settings.paragraphSpacing}
          onCommit={setNumber("paragraphSpacing")}
        />
      </DisclosureGroup>

      {/* A page with no name on it otherwise reads as a bug, and the fix is
          not discoverable from this dialog. */}
      {!hasLetterhead && (
        <p className="text-xs text-muted-foreground">
          {t("noLetterheadSetADefault")}
        </p>
      )}

      {onReset && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            disabled={isDefault}
          >
            {t("resetToDefaults")}
          </Button>
        </div>
      )}
    </div>
  );
}
