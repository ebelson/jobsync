import { Metadata } from "next";
import {
  MockActivitiesCard,
  MockProfileCard,
  MockJobsCard,
} from "@/components/developer/DeveloperContainer";
import { ClearAllDataButton } from "@/components/developer/ClearAllDataButton";
import { GenerateMockDataButton } from "@/components/developer/GenerateMockDataButton";
import { useTranslations } from "next-intl";

export const metadata: Metadata = {
  title: "Developer Options | JobSync",
  description: "Developer tools and utilities for development mode",
};

export default function DeveloperPage() {
  const t = useTranslations("DashboardDeveloperPage");
  return (
    <>
      <div className="col-span-3 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("developerOptions")}
          </h1>
          <p className="text-muted-foreground mt-2">
            {t("toolsForDevelopmentAndTesting")}
          </p>
        </div>
        <div className="flex gap-2">
          <GenerateMockDataButton />
          <ClearAllDataButton />
        </div>
      </div>
      <div className="col-start-1 self-start">
        <MockActivitiesCard />
      </div>
      <div className="col-start-2 self-start">
        <MockProfileCard />
      </div>
      <div className="col-start-3 self-start">
        <MockJobsCard />
      </div>
    </>
  );
}
