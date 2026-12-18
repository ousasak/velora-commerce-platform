import type { Metadata } from "next";
import { InventoryManager } from "@/modules/inventory/inventory-manager";

export const metadata: Metadata = {
  title: "Inventory",
};

export default function Page() {
  return <InventoryManager />;
}
