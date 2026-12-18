import { requestData } from "@/lib/api";
import type { AdminOrder, OrderPayment, OrdersListData } from "@/modules/orders/orders.types";

export async function loadOrders(
  params: URLSearchParams
): Promise<OrdersListData> {
  return requestData<OrdersListData>(
    `/admin/orders?${params.toString()}`,
    undefined,
    "Unable to load orders."
  );
}

export async function loadOrder(id: number): Promise<AdminOrder> {
  const result = await requestData<{ order: AdminOrder }>(
    `/admin/orders/${id}`,
    undefined,
    "Unable to load order details."
  );
  return result.order;
}

export async function loadOrderPayment(orderNumber: string): Promise<{
  order: AdminOrder;
  payment: OrderPayment;
}> {
  return requestData<{ order: AdminOrder; payment: OrderPayment }>(
    `/admin/orders/${encodeURIComponent(orderNumber)}/payment`,
    undefined,
    "Unable to load payment details."
  );
}

export async function verifyOrderPayment(
  orderNumber: string,
  body?: { transaction_id?: string; note?: string }
): Promise<{ order: AdminOrder; payment: OrderPayment }> {
  return requestData<{ order: AdminOrder; payment: OrderPayment }>(
    `/admin/orders/${encodeURIComponent(orderNumber)}/payment/verify`,
    {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    },
    "Unable to verify payment."
  );
}

export async function rejectOrderPaymentProof(
  orderNumber: string,
  reason: string
): Promise<{ order: AdminOrder; payment: OrderPayment }> {
  return requestData<{ order: AdminOrder; payment: OrderPayment }>(
    `/admin/orders/${encodeURIComponent(orderNumber)}/payment/reject`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
    "Unable to reject payment proof."
  );
}

export async function collectCodOrderPayment(
  orderNumber: string,
  note?: string
): Promise<{ order: AdminOrder; payment: OrderPayment }> {
  return requestData<{ order: AdminOrder; payment: OrderPayment }>(
    `/admin/orders/${encodeURIComponent(orderNumber)}/payment/collect`,
    {
      method: "POST",
      body: JSON.stringify(note ? { note } : {}),
    },
    "Unable to mark COD payment as collected."
  );
}

export async function fetchOrderReceiptBlob(
  orderNumber: string
): Promise<Blob> {
  const response = await fetch(
    `/api/proxy/v1/admin/orders/${encodeURIComponent(orderNumber)}/payment/receipt`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    }
  );
  if (!response.ok) {
    throw new Error("Unable to load receipt.");
  }
  return response.blob();
}

export async function updateOrder(
  id: number,
  body: {
    status: string;
    reason?: string | null;
    notes: string | null;
  }
): Promise<AdminOrder> {
  const result = await requestData<{ order: AdminOrder }>(
    `/admin/orders/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
    "Unable to update order."
  );
  return result.order;
}
