import { requestData } from "@/lib/api";
import type { SettingsData } from "@/modules/settings/settings.types";

export async function loadSettings(): Promise<SettingsData> {
  return requestData<SettingsData>(
    "/admin/settings",
    undefined,
    "Unable to load settings."
  );
}

export async function saveSettings(
  settings: Array<{ key: string; value: string | number | boolean | null }>
): Promise<SettingsData> {
  return requestData<SettingsData>(
    "/admin/settings",
    {
      method: "PUT",
      body: JSON.stringify({ settings }),
    },
    "Unable to save settings."
  );
}
