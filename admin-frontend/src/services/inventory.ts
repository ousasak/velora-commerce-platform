import { requestData } from "@/lib/api";
import type {
  AdminInventoryItem,
  AdminStockMovement,
  InventoryListData,
  StockMovementsListData,
} from "@/modules/inventory/inventory.types";

export async function loadInventory(
  params: URLSearchParams
): Promise<InventoryListData> {
  return requestData<InventoryListData>(
    `/admin/inventory?${params.toString()}`,
    undefined,
    "Unable to load inventory."
  );
}

export async function loadStockMovements(
  params: URLSearchParams
): Promise<StockMovementsListData> {
  return requestData<StockMovementsListData>(
    `/admin/inventory/movements?${params.toString()}`,
    undefined,
    "Unable to load stock movements."
  );
}

export async function adjustInventory(
  inventoryId: number,
  body: {
    type: "stock_in" | "stock_out" | "adjustment";
    quantity: number;
    low_stock_threshold?: number | null;
    reason: string;
  }
): Promise<{ inventory: AdminInventoryItem; movement: AdminStockMovement }> {
  return requestData<{
    inventory: AdminInventoryItem;
    movement: AdminStockMovement;
  }>(
    `/admin/inventory/${inventoryId}/adjust`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    "Unable to adjust inventory."
  );
}
