export type AdminInventoryItem = {
  id: number;
  product_id: number;
  product_variant_id: number | null;
  product: {
    id: number;
    name: string;
    slug: string;
    sku: string;
    is_active: boolean;
  } | null;
  variant: {
    id: number;
    sku: string;
    name: string;
    is_active: boolean;
  } | null;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  low_stock_threshold: number;
  stock_status: "in_stock" | "low_stock" | "out_of_stock" | string;
  warehouse: string | null;
  updated_at: string | null;
};

export type AdminStockMovement = {
  id: number;
  inventory_id: number;
  product_id: number;
  product_variant_id: number | null;
  order_id: number | null;
  type: string;
  quantity_before: number;
  quantity_delta: number;
  quantity_after: number;
  reason: string | null;
  product: { id: number; name: string; sku: string } | null;
  variant: { id: number; name: string; sku: string } | null;
  actor: { id: number; name: string; email: string } | null;
  created_at: string | null;
};

export type InventoryListData = {
  items: AdminInventoryItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

export type StockMovementsListData = {
  items: AdminStockMovement[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};
