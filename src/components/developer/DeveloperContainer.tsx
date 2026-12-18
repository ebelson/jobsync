"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  generateMockActivitiesAction,
  clearMockActivitiesAction,
  generateMockProfileDataAction,
  clearMockProfileDataAction,
  generateMockJobsAction,
  clearMockJobsAction,
} from "@/actions/mock.actions";
import { useTranslations } from "next-intl";

type StatusMessage = { type: "success" | "error"; text: string };

function StatusBanner({ message }: { message: StatusMessage }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border p-4 ${
        message.type === "error"
          ? "border-red-200 bg-red-50 text-red-900"
          : "border-green-200 bg-green-50 text-green-900"
      }`}
    >
      {message.type === "error" ? (
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
      ) : (
        <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
      )}
      <div className="flex-1">
        <p className="font-semibold">
          {message.type === "error" ? "Error" : "Success"}
        </p>
        <p className="text-sm">{message.text}</p>
      </div>
    </div>
  );
}

export function MockActivitiesCard() {
  const t = useTranslations("DeveloperContainer");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setMessage(null);
    const result = await generateMockActivitiesAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock activities generated successfully"
          : "Failed to generate mock activities"),
    });
    setIsGenerating(false);
  };

  const handleClear = async () => {
    if (
      !confirm(
        "Are you sure you want to delete all mock activities? This action cannot be undone.",
      )
    )
      return;

    setIsClearing(true);
    setMessage(null);
    const result = await clearMockActivitiesAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock activities cleared successfully"
          : "Failed to clear mock activities"),
    });
    setIsClearing(false);
  };

  return (
    <div className="space-y-4">
      {message && <StatusBanner message={message} />}
      <Card>
        <CardHeader>
          <CardTitle>{t("mockDataManagement")}</CardTitle>
          <CardDescription>
            {t("generateOrClearMockActivities")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-semibold mb-2">{t("generateMockActivities")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("creates25MockActivitiesFor")}
            </p>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || isClearing}
              className="w-full"
            >
              {isGenerating && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {isGenerating ? "Generating..." : "Generate Mock Activities"}
            </Button>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-2">{t("clearMockActivities")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("deletesOnlyMockActivitiesMarked")}
            </p>
            <Button
              onClick={handleClear}
              disabled={isClearing || isGenerating}
              variant="destructive"
              className="w-full"
            >
              {isClearing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isClearing ? "Clearing..." : "Clear Mock Activities"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function MockProfileCard() {
  const t = useTranslations("DeveloperContainer");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setMessage(null);
    const result = await generateMockProfileDataAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock profile data generated successfully"
          : "Failed to generate mock profile data"),
    });
    setIsGenerating(false);
  };

  const handleClear = async () => {
    if (
      !confirm(
        "Are you sure you want to delete all mock profile data (resumes, companies, locations, job titles)? This cannot be undone.",
      )
    )
      return;

    setIsClearing(true);
    setMessage(null);
    const result = await clearMockProfileDataAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock profile data cleared successfully"
          : "Failed to clear mock profile data"),
    });
    setIsClearing(false);
  };

  return (
    <div className="space-y-4">
      {message && <StatusBanner message={message} />}
      <Card>
        <CardHeader>
          <CardTitle>{t("mockProfileData")}</CardTitle>
          <CardDescription>
            {t("generateOrClearMockCompanies")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-semibold mb-2">{t("generateMockProfileData")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("creates12FaangCompanies12")} <code>[MOCK_DATA]</code> {t("prefixToTagRecords")}
            </p>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || isClearing}
              className="w-full"
            >
              {isGenerating && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {isGenerating ? "Generating..." : "Generate Mock Profile Data"}
            </Button>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-2">{t("clearMockProfileData")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("deletesAllMockResumesTitled")} <code>[MOCK_DATA]</code>{t("andTheirAssociatedSectionsThen")}
            </p>
            <Button
              onClick={handleClear}
              disabled={isClearing || isGenerating}
              variant="destructive"
              className="w-full"
            >
              {isClearing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isClearing ? "Clearing..." : "Clear Mock Profile Data"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function MockJobsCard() {
  const t = useTranslations("DeveloperContainer");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setMessage(null);
    const result = await generateMockJobsAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock jobs generated successfully"
          : "Failed to generate mock jobs"),
    });
    setIsGenerating(false);
  };

  const handleClear = async () => {
    if (
      !confirm(
        "Are you sure you want to delete all mock jobs? This action cannot be undone.",
      )
    )
      return;

    setIsClearing(true);
    setMessage(null);
    const result = await clearMockJobsAction();
    setMessage({
      type: result.success ? "success" : "error",
      text:
        result.message ||
        (result.success
          ? "Mock jobs cleared successfully"
          : "Failed to clear mock jobs"),
    });
    setIsClearing(false);
  };

  return (
    <div className="space-y-4">
      {message && <StatusBanner message={message} />}
      <Card>
        <CardHeader>
          <CardTitle>{t("mockJobsData")}</CardTitle>
          <CardDescription>
            {t("generateOrClearMockJobs")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-semibold mb-2">{t("generateMockJobs")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("creates3040MockJobs")}
            </p>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || isClearing}
              className="w-full"
            >
              {isGenerating && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {isGenerating ? "Generating..." : "Generate Mock Jobs"}
            </Button>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-2">{t("clearMockJobs")}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t("deletesOnlyMockJobsMarked")}
            </p>
            <Button
              onClick={handleClear}
              disabled={isClearing || isGenerating}
              variant="destructive"
              className="w-full"
            >
              {isClearing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isClearing ? "Clearing..." : "Clear Mock Jobs"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
