export type CambodiaProvince = {
  code: string;
  name_en: string;
  name_km: string;
  zone: string;
};

export type CheckoutShippingConfig = {
  phnom_penh_rate: number;
  province_rate: number;
  express_surcharge: number;
  free_shipping_threshold: number;
  tax_rate: number;
  guest_checkout: boolean;
};

export type PaymentMethodCode = "cash_on_delivery" | "khqr" | "aba_payway";

export type PaymentMethodOption = {
  method: PaymentMethodCode;
  label: string;
  enabled: boolean;
  provider_ready: boolean;
  available: boolean;
};

export type CheckoutOptionsPayload = {
  provinces: CambodiaProvince[];
  shipping: CheckoutShippingConfig;
  shipping_methods: string[];
  payment_methods?: PaymentMethodOption[];
};

export type CheckoutPaymentTransaction = {
  id: number;
  type: string;
  status: string;
  amount: number;
  provider_reference: string | null;
  payload: Record<string, unknown> | null;
  created_at: string | null;
};

export type CheckoutPayment = {
  id: number;
  order_id: number;
  provider: string;
  method: PaymentMethodCode | string;
  payment_reference: string | null;
  status: string;
  amount: number;
  currency: string;
  transaction_id: string | null;
  qr_payload: string | null;
  qr_image_url: string | null;
  checkout_url: string | null;
  has_receipt: boolean;
  receipt_uploaded_at: string | null;
  proof_status: string | null;
  rejection_reason: string | null;
  failure_reason: string | null;
  expires_at: string | null;
  paid_at: string | null;
  verified_at: string | null;
  verified_by?: { id: number; name: string } | null;
  transactions?: CheckoutPaymentTransaction[];
};

export type AbaCheckoutPayload = {
  endpoint: string;
  fields: Record<string, string>;
};

export type OrderPaymentStatusPayload = {
  order_number: string;
  order_status: string;
  payment_status: string;
  payment: CheckoutPayment;
  aba_checkout: AbaCheckoutPayload | null;
};

export type PaymentVerificationPayload = {
  verified: boolean;
  status: string;
  message: string;
  payment: CheckoutPayment;
  order: CheckoutOrder;
};

export type CouponValidationPayload = {
  valid: boolean;
  coupon: {
    code: string;
    name: string;
    type: string;
    value: number;
  };
  discount: {
    amount_usd: number;
  };
  subtotal_usd: number;
};

export type SavedAddress = {
  id: number;
  label: string | null;
  full_name: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postal_code: string | null;
  country: string;
  is_default: boolean;
};

export type CheckoutOrderItem = {
  id: number;
  product_id: number | null;
  product_variant_id: number | null;
  product_name: string;
  variant_name: string | null;
  sku: string | null;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  total_price: number;
};

export type CheckoutOrder = {
  id: number;
  order_number: string;
  user_id: number | null;
  customer_name: string | null;
  status: string;
  payment_status: string;
  payment_method?: PaymentMethodCode | string | null;
  currency: string;
  subtotal: number;
  discount_total: number;
  shipping_total: number;
  shipping_method: string;
  tax_total: number;
  grand_total: number;
  customer_email: string | null;
  customer_phone: string | null;
  shipping_address: {
    full_name?: string;
    phone?: string;
    province_code?: string;
    province_name?: string;
    province_name_km?: string;
    district?: string;
    commune?: string | null;
    village?: string | null;
    address_line?: string;
    delivery_note?: string | null;
    country?: string;
  } | null;
  notes: string | null;
  placed_at: string | null;
  coupon?: {
    code: string;
    name: string;
    type: string;
    value: number;
  } | null;
  items: CheckoutOrderItem[];
  payments?: CheckoutPayment[];
};

export type CheckoutItemInput = {
  product_id: number;
  variant_id: number | null;
  quantity: number;
};

export type SubmitCheckoutPayload = {
  idempotency_key: string;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  shipping_address: {
    province_code: string;
    province_name: string;
    district: string;
    commune?: string;
    village?: string;
    address_line: string;
    delivery_note?: string;
  };
  shipping_method: "standard" | "express";
  payment_method?: PaymentMethodCode;
  coupon_code?: string;
  items: CheckoutItemInput[];
};
