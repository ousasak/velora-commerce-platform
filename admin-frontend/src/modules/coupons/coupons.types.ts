export type AdminCoupon = {
  id: number;
  code: string;
  name: string;
  type: "percent" | "fixed" | string;
  value: number;
  min_order_amount: number | null;
  max_discount_amount: number | null;
  usage_limit: number | null;
  usage_count: number;
  per_user_limit: number | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  status_label: "active" | "inactive" | "expired" | "upcoming" | string;
  usages_count?: number;
  orders_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
};

export type CouponsListData = {
  items: AdminCoupon[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};
