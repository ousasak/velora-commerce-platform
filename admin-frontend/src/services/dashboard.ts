import { requestData } from "@/lib/api";
import type { DashboardOverviewData, DashboardPeriod } from "@/modules/dashboard/dashboard.types";

export async function loadDashboardOverview(
  period: DashboardPeriod
): Promise<DashboardOverviewData> {
  const params = new URLSearchParams({ period });
  return requestData<DashboardOverviewData>(
    `/admin/dashboard?${params.toString()}`,
    undefined,
    "Unable to load dashboard overview."
  );
}
