import { requestData } from "@/lib/api";
import type { AdminCoupon, CouponsListData } from "@/modules/coupons/coupons.types";

export async function loadCoupons(
  params: URLSearchParams
): Promise<CouponsListData> {
  return requestData<CouponsListData>(
    `/admin/coupons?${params.toString()}`,
    undefined,
    "Unable to load coupons."
  );
}

export async function saveCoupon(
  id: number | null,
  body: {
    code: string;
    name: string;
    type: "percent" | "fixed";
    value: number;
    min_order_amount: number | null;
    max_discount_amount: number | null;
    usage_limit: number | null;
    per_user_limit: number | null;
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
  }
): Promise<AdminCoupon> {
  const result = await requestData<{ coupon: AdminCoupon }>(
    id ? `/admin/coupons/${id}` : "/admin/coupons",
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    },
    "Unable to save coupon."
  );
  return result.coupon;
}

export async function deleteCoupon(id: number): Promise<void> {
  await requestData<null>(
    `/admin/coupons/${id}`,
    { method: "DELETE" },
    "Unable to delete coupon."
  );
}
