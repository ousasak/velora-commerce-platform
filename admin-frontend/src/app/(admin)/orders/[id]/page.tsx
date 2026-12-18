import type { Metadata } from "next";
import { OrderDetailView } from "@/modules/orders/order-detail-view";

export const metadata: Metadata = {
  title: "Order Details",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailView orderIdParam={id} />;
}
