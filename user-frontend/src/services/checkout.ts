import { api } from "@/lib/api";
import type {
  AbaCheckoutPayload,
  CheckoutItemInput,
  CheckoutOptionsPayload,
  CheckoutOrder,
  CheckoutPayment,
  CouponValidationPayload,
  OrderPaymentStatusPayload,
  PaymentVerificationPayload,
  SavedAddress,
  SubmitCheckoutPayload,
} from "@/modules/checkout/checkout.types";

export async function fetchCheckoutOptions() {
  return api<CheckoutOptionsPayload>("/checkout/options", {
    method: "GET",
  });
}

export async function fetchSavedAddresses() {
  return api<{ items: SavedAddress[] }>("/account/addresses", {
    method: "GET",
  });
}

export async function validateCheckoutCoupon(input: {
  code: string;
  customer_email?: string;
  items: CheckoutItemInput[];
}) {
  return api<CouponValidationPayload>("/coupons/validate", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitCheckoutOrder(payload: SubmitCheckoutPayload) {
  return api<{ order: CheckoutOrder; guest_access_token?: string }>(
    "/checkout",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchCheckoutOrder(orderNumber: string, token?: string) {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return api<{ order: CheckoutOrder }>(
    `/checkout/orders/${encodeURIComponent(orderNumber)}${query}`,
    {
      method: "GET",
    }
  );
}

export async function fetchOrderPayment(orderNumber: string, token?: string) {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return api<OrderPaymentStatusPayload>(
    `/orders/${encodeURIComponent(orderNumber)}/payment${query}`,
    {
      method: "GET",
    }
  );
}

export async function initializeOrderPayment(
  orderNumber: string,
  options?: { token?: string; return_url?: string; cancel_url?: string }
) {
  const query = options?.token
    ? `?token=${encodeURIComponent(options.token)}`
    : "";
  return api<{
    payment: CheckoutPayment;
    aba_checkout: AbaCheckoutPayload | null;
  }>(`/orders/${encodeURIComponent(orderNumber)}/payment/initialize${query}`, {
    method: "POST",
    body: JSON.stringify({
      return_url: options?.return_url,
      cancel_url: options?.cancel_url,
    }),
  });
}

export async function verifyOrderPayment(orderNumber: string, token?: string) {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return api<PaymentVerificationPayload>(
    `/orders/${encodeURIComponent(orderNumber)}/payment/verify${query}`,
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );
}

export async function uploadOrderPaymentProof(
  orderNumber: string,
  formData: FormData,
  token?: string
) {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return api<{ payment: CheckoutPayment }>(
    `/orders/${encodeURIComponent(orderNumber)}/payment-proof${query}`,
    {
      method: "POST",
      body: formData,
    }
  );
}
