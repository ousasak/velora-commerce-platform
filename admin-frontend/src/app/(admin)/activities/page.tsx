import type { Metadata } from "next";
import { ActivitiesManager } from "@/modules/activities/activities-manager";

export const metadata: Metadata = {
  title: "Activities",
};

export default function Page() {
  return <ActivitiesManager />;
}
