"use client";
import ActivityTypesContainer from "@/components/admin/ActivityTypesContainer";
import CompaniesContainer from "@/components/admin/CompaniesContainer";
import ContactRolesContainer from "@/components/admin/ContactRolesContainer";
import ContactsContainer from "@/components/admin/ContactsContainer";
import JobLocationsContainer from "@/components/admin/JobLocationsContainer";
import JobSourcesContainer from "@/components/admin/JobSourcesContainer";
import JobStagesContainer from "@/components/admin/JobStagesContainer";
import JobTitlesContainer from "@/components/admin/JobTitlesContainer";
import TagsContainer from "@/components/admin/TagsContainer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { useTranslations } from "next-intl";

function AdminTabsContainer() {
  const t = useTranslations("AdminTabsContainer");
  const router = useRouter();
  const pathname = usePathname();
  const queryParams = useSearchParams();

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(queryParams.toString());
      params.set(name, value);

      return params.toString();
    },
    [queryParams],
  );

  const onTabChange = (tab: string) => {
    router.push(pathname + "?" + createQueryString("tab", tab));
  };
  return (
    <Tabs
      defaultValue={queryParams.get("tab") || "companies"}
      onValueChange={(e) => onTabChange(e)}
    >
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="companies">{t("companies")}</TabsTrigger>
        <TabsTrigger value="job-titles">{t("jobTitles")}</TabsTrigger>
        <TabsTrigger value="locations">{t("locations")}</TabsTrigger>
        <TabsTrigger value="sources">{t("sources")}</TabsTrigger>
        <TabsTrigger value="skills">{t("skills")}</TabsTrigger>
        <TabsTrigger value="activity-types">{t("activityTypes")}</TabsTrigger>
        <TabsTrigger value="contacts">{t("contacts")}</TabsTrigger>
        <TabsTrigger value="roles">{t("roles")}</TabsTrigger>
        <TabsTrigger value="stages">{t("stages")}</TabsTrigger>
      </TabsList>
      <TabsContent value="companies">
        <CompaniesContainer />
      </TabsContent>
      <TabsContent value="job-titles">
        <JobTitlesContainer />
      </TabsContent>
      <TabsContent value="locations">
        <JobLocationsContainer />
      </TabsContent>
      <TabsContent value="sources">
        <JobSourcesContainer />
      </TabsContent>
      <TabsContent value="skills">
        <TagsContainer />
      </TabsContent>
      <TabsContent value="activity-types">
        <ActivityTypesContainer />
      </TabsContent>
      <TabsContent value="contacts">
        <ContactsContainer />
      </TabsContent>
      <TabsContent value="roles">
        <ContactRolesContainer />
      </TabsContent>
      <TabsContent value="stages">
        <JobStagesContainer />
      </TabsContent>
    </Tabs>
  );
}

export default AdminTabsContainer;
