export type ReportPeriod = "7d" | "30d" | "90d" | "365d" | "all" | "custom";

export type ReportSort =
  | "revenue"
  | "units"
  | "orders"
  | "stock"
  | "price"
  | "name"
  | "margin";

export type NamedRelation = {
  id: number;
  name: string;
};

export type ProductReportRow = {
  id: number;
  name: string;
  slug?: string;
  sku: string;
  category: NamedRelation | string | null;
  brand: NamedRelation | string | null;
  image_url?: string | null;
  price: number;
  cost_price: number | null;
  stock_quantity: number;
  track_inventory?: boolean;
  is_active: boolean;
  is_featured: boolean;
  units_sold: number;
  revenue: number;
  orders_count: number;
  margin: number | null;
  margin_percent?: number | null;
  share_of_revenue?: number;
};

export type ReportBreakdown = {
  id?: number | null;
  name: string;
  products: number;
  units: number;
  revenue: number;
};

export type ReportPagination = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type ProductReportData = {
  range: {
    period: string;
    from: string | null;
    to: string | null;
  };
  summary: {
    product_count: number;
    active_count: number;
    low_stock_count: number;
    out_of_stock_count: number;
    units_sold: number;
    revenue: number;
    orders_count: number;
    average_order_value: number;
    margin: number | null;
    costed_products?: number;
  };
  trend: Array<{
    date?: string;
    label: string;
    revenue: number;
    units: number;
  }>;
  categories?: ReportBreakdown[];
  brands?: ReportBreakdown[];
  items: ProductReportRow[];
  pagination?: ReportPagination;
  meta?: ReportPagination;
};
