export type DashboardPeriod = "7d" | "30d" | "90d" | "365d";

export type DashboardTrendPoint = {
  label: string;
  revenue: number;
  orders: number;
};

export type DashboardStatusBreakdown = {
  status: string;
  count: number;
  revenue: number;
};

export type DashboardPaymentMethodBreakdown = {
  method: string;
  count: number;
  revenue: number;
};

export type DashboardTopProduct = {
  id: number;
  name: string;
  sku: string;
  stock_quantity: number;
  price: number;
  units_sold: number;
  revenue: number;
};

export type DashboardLowStockAlert = {
  inventory_id: number;
  product_id: number;
  product_name: string;
  variant_name: string | null;
  sku: string;
  available_quantity: number;
  low_stock_threshold: number;
  stock_status: "out_of_stock" | "low_stock";
};

export type DashboardRecentOrder = {
  id: number;
  order_number: string;
  customer_name: string;
  status: string;
  payment_status: string;
  payment_method: string;
  grand_total: number;
  items_count: number;
  placed_at: string | null;
};

export type DashboardOverviewData = {
  range: {
    period: DashboardPeriod;
    from: string;
    to: string;
  };
  today: {
    revenue: number;
    orders_count: number;
    paid_revenue: number;
  };
  kpis: {
    revenue: number;
    previous_revenue: number;
    revenue_delta_percent: number | null;
    paid_revenue: number;
    orders_count: number;
    previous_orders_count: number;
    orders_delta_percent: number | null;
    average_order_value: number;
    estimated_profit: number | null;
    margin_percent: number | null;
    costed_revenue: number;
    cancelled_orders_count: number;
    total_customers: number;
    new_customers: number;
    repeat_customers: number;
    active_products: number;
  };
  attention: {
    pending_orders: number;
    pending_payment_proofs: number;
    low_stock_items: number;
    out_of_stock_items: number;
    pending_reviews: number;
  };
  trend: DashboardTrendPoint[];
  order_status_breakdown: DashboardStatusBreakdown[];
  payment_method_breakdown: DashboardPaymentMethodBreakdown[];
  top_products: DashboardTopProduct[];
  low_stock_alerts: DashboardLowStockAlert[];
  recent_orders: DashboardRecentOrder[];
};
