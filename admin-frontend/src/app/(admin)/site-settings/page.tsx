import type { Metadata } from "next";
import { SiteSettingsManager } from "@/modules/site-settings/site-settings-manager";

export const metadata: Metadata = {
  title: "Site Settings",
};

export default function Page() {
  return <SiteSettingsManager />;
}
