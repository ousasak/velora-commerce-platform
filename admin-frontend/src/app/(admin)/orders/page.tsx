import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersManager } from "@/modules/orders/orders-manager";

export const metadata: Metadata = {
  title: "Orders",
};

export default function Page() {
  return (
    <Suspense>
      <OrdersManager />
    </Suspense>
  );
}
