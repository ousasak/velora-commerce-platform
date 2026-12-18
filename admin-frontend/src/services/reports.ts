import { requestData } from "@/lib/api";
import type { ProductReportData } from "@/modules/reports/reports.types";

export async function loadProductReport(
  params: URLSearchParams
): Promise<ProductReportData> {
  return requestData<ProductReportData>(
    `/admin/reports/products?${params.toString()}`,
    undefined,
    "Unable to load product reports."
  );
}
