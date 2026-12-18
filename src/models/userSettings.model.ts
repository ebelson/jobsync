import { AiProvider } from "./ai.model";
import type { GoalTargetsByMonth } from "./dailyGoals.model";

export interface AiSettings {
  provider: AiProvider;
  model: string | undefined;
}

export interface DisplaySettings {
  theme: "light" | "dark" | "system";
}

export interface RegionSettings {
  // ISO 3166-1 alpha-2 code of the country the user lives in (e.g. "FR").
  homeCountry?: string;
}

export interface GoalSettings {
  targets: GoalTargetsByMonth;
}

export interface CampaignSettings {
  // Master switch: off silences every alert and pauses automations.
  active: boolean;
  startedAt?: string; // ISO; new jobs are alerted from this date on
  stoppedAt?: string;
  followUpDays: number; // remind to follow up this many days after applying
  telegram?: {
    botUsername?: string;
    chatId?: string; // the only chat the bot answers
    linkCode?: string; // one-time code sent with /start to link the chat
  };
}

export const DEFAULT_FOLLOW_UP_DAYS = 7;

export interface UserSettingsData {
  ai: AiSettings;
  display: DisplaySettings;
  goals?: GoalSettings;
  region?: RegionSettings;
  campaign?: CampaignSettings;
}

export interface UserSettings {
  userId: string;
  settings: UserSettingsData;
}

export const defaultUserSettings: UserSettingsData = {
  ai: {
    provider: AiProvider.OLLAMA,
    model: undefined,
  },
  display: {
    theme: "system",
  },
};
