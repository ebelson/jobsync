"use client";

import { useState } from "react";
import AiSettings from "@/components/settings/AiSettings";
import ApiKeySettings from "@/components/settings/ApiKeySettings";
import DataSettings from "@/components/settings/DataSettings";
import DisplaySettings from "@/components/settings/DisplaySettings";
import McpAccessSettings from "@/components/settings/McpAccessSettings";
import RegionSettings from "@/components/settings/RegionSettings";
import LanguageSettings from "@/components/settings/LanguageSettings";
import CampaignSettings from "@/components/settings/CampaignSettings";
import SettingsSidebar, { type SettingsSection } from "@/components/settings/SettingsSidebar";
import { useTranslations } from "next-intl";

function Settings() {
  const t = useTranslations("DashboardSettingsPage");
  const [activeSection, setActiveSection] = useState<SettingsSection>("ai-provider");

  return (
    <div className="flex flex-col col-span-3">
      <h3 className="text-2xl font-semibold leading-none tracking-tight mb-4">
        {t("settings")}
      </h3>
      <div className="flex gap-3 sm:gap-6">
        <SettingsSidebar
          activeSection={activeSection}
          onSectionChange={setActiveSection}
        />
        <div className="flex-1 min-w-0">
          {activeSection === "campaign" && <CampaignSettings />}
          {activeSection === "ai-provider" && <AiSettings />}
          {activeSection === "api-keys" && <ApiKeySettings />}
          {activeSection === "appearance" && (
            <>
              <DisplaySettings />
              <LanguageSettings />
            </>
          )}
          {activeSection === "region" && <RegionSettings />}
          {activeSection === "mcp-access" && <McpAccessSettings />}
          {activeSection === "data" && <DataSettings />}
        </div>
      </div>
    </div>
  );
}

export default Settings;
