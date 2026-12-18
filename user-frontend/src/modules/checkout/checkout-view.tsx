"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  QrCode,
  ShoppingBag,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { useLocaleText } from "@/components/shared/locale-text";
import { ProductImage } from "@/components/shared/product-image";
import { useFormatMoney } from "@/hooks/use-format-money";
import {
  fetchCheckoutOptions,
  fetchSavedAddresses,
  submitCheckoutOrder,
  validateCheckoutCoupon,
} from "@/services/checkout";
import type {
  CambodiaProvince,
  CheckoutItemInput,
  CheckoutOptionsPayload,
  CouponValidationPayload,
  PaymentMethodCode,
  PaymentMethodOption,
  SavedAddress,
} from "@/modules/checkout/checkout.types";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { useRegionLanguage } from "@/stores/region-store";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function matchProvinceCode(
  address: SavedAddress,
  provinces: CambodiaProvince[]
): string {
  const candidates = [address.state, address.city]
    .filter((value): value is string => typeof value === "string" && value.trim() !== "")
    .map((value) => value.trim().toLowerCase());

  for (const province of provinces) {
    if (
      candidates.includes(province.code.toLowerCase()) ||
      candidates.includes(province.name_en.toLowerCase()) ||
      candidates.includes(province.name_km.toLowerCase())
    ) {
      return province.code;
    }
  }

  return provinces[0]?.code ?? "PP";
}

export function CheckoutView() {
  const router = useRouter();
  const t = useLocaleText();
  const isKhmer = useRegionLanguage() === "KM";
  const formatMoney = useFormatMoney();

  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const user = useAuthStore((state) => state.user);
  const hydrateAuth = useAuthStore((state) => state.hydrate);

  const [cartHydrated, setCartHydrated] = useState(false);
  const [options, setOptions] = useState<CheckoutOptionsPayload | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [provinceCode, setProvinceCode] = useState("PP");
  const [district, setDistrict] = useState("");
  const [commune, setCommune] = useState("");
  const [village, setVillage] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [shippingMethod, setShippingMethod] = useState<"standard" | "express">(
    "standard"
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodCode>("cash_on_delivery");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] =
    useState<CouponValidationPayload | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const prefilledUserRef = useRef(false);

  const applyOptionsResponse = useCallback(
    (response: Awaited<ReturnType<typeof fetchCheckoutOptions>>) => {
      if (!response.ok || !response.payload.success || !response.payload.data) {
        setOptionsError(
          response.payload.message ||
            t("Unable to load checkout options.", "មិនអាចផ្ទុកព័ត៌មានទូទាត់បានទេ។")
        );
        setOptionsLoading(false);
        return;
      }

      setOptions(response.payload.data);
      const paymentOptions = response.payload.data.payment_methods;
      if (Array.isArray(paymentOptions) && paymentOptions.length > 0) {
        const firstAvailable = paymentOptions.find((entry) => entry.available);
        if (firstAvailable) {
          setPaymentMethod((prev) =>
            paymentOptions.some((entry) => entry.method === prev && entry.available)
              ? prev
              : firstAvailable.method
          );
        }
      }
      setOptionsLoading(false);
    },
    [t]
  );

  const retryCheckoutData = useCallback(async () => {
    setOptionsLoading(true);
    setOptionsError(null);
    const response = await fetchCheckoutOptions();
    applyOptionsResponse(response);
  }, [applyOptionsResponse]);

  useEffect(() => {
    let active = true;
    void Promise.resolve(useCartStore.persist.rehydrate()).finally(() => {
      if (active) setCartHydrated(true);
    });
    void hydrateAuth();
    void fetchCheckoutOptions().then((response) => {
      if (!active) return;
      applyOptionsResponse(response);
    });
    return () => {
      active = false;
    };
  }, [hydrateAuth, applyOptionsResponse]);

  useEffect(() => {
    if (!user || prefilledUserRef.current) return;
    prefilledUserRef.current = true;

    let active = true;
    void fetchSavedAddresses().then((response) => {
      if (!active) return;
      setCustomerName((prev) => prev || user.name || "");
      setCustomerEmail((prev) => prev || user.email || "");
      setCustomerPhone((prev) => prev || user.phone || "");

      if (!response.ok || !response.payload.success) return;
      const list = response.payload.data.items ?? [];
      setSavedAddresses(list);
      const preferred = list.find((entry) => entry.is_default) ?? list[0];
      if (preferred && options?.provinces) {
        setSelectedAddressId(String(preferred.id));
        setCustomerName((prev) => prev || preferred.full_name);
        setCustomerPhone((prev) => prev || preferred.phone || "");
        setProvinceCode(matchProvinceCode(preferred, options.provinces));
        setDistrict((prev) => prev || preferred.city || "");
        setAddressLine((prev) => prev || preferred.line1 || "");
      }
    });

    return () => {
      active = false;
    };
  }, [user, options]);

  const checkoutItems: CheckoutItemInput[] = useMemo(
    () =>
      items.map((item) => ({
        product_id: Number(item.productId),
        variant_id: item.variantId ? Number(item.variantId) : null,
        quantity: item.quantity,
      })),
    [items]
  );

  useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  }, [
    checkoutItems,
    provinceCode,
    shippingMethod,
    paymentMethod,
    appliedCoupon?.coupon.code,
  ]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const discountUsd = useMemo(() => {
    if (!appliedCoupon) return 0;
    return Math.min(subtotal, Math.max(0, appliedCoupon.discount.amount_usd));
  }, [appliedCoupon, subtotal]);

  const discountedSubtotal = Math.max(0, subtotal - discountUsd);

  const selectedProvince = useMemo(() => {
    if (!options?.provinces) return null;
    return (
      options.provinces.find((province) => province.code === provinceCode) ??
      options.provinces[0] ??
      null
    );
  }, [options, provinceCode]);

  const shippingPreview = useMemo(() => {
    if (!options?.shipping) {
      return { fee: 0, freeShipping: false, threshold: 50 };
    }
    const cfg = options.shipping;
    const baseFee =
      provinceCode === "PP" ? cfg.phnom_penh_rate : cfg.province_rate;
    const freeStandard =
      cfg.free_shipping_threshold > 0 &&
      discountedSubtotal >= cfg.free_shipping_threshold;

    if (shippingMethod === "express") {
      return {
        fee: Math.round((baseFee + cfg.express_surcharge) * 100) / 100,
        freeShipping: false,
        threshold: cfg.free_shipping_threshold,
      };
    }

    return {
      fee: freeStandard ? 0 : baseFee,
      freeShipping: freeStandard,
      threshold: cfg.free_shipping_threshold,
    };
  }, [options, provinceCode, shippingMethod, discountedSubtotal]);

  const taxPreview = useMemo(() => {
    const rate = options?.shipping?.tax_rate ?? 0;
    return rate > 0 ? Math.round(discountedSubtotal * (rate / 100) * 100) / 100 : 0;
  }, [options, discountedSubtotal]);

  const estimatedTotal = Math.max(
    0,
    Math.round((discountedSubtotal + shippingPreview.fee + taxPreview) * 100) / 100
  );

  const handleSelectSavedAddress = (addressId: string) => {
    setSelectedAddressId(addressId);
    const chosen = savedAddresses.find((entry) => String(entry.id) === addressId);
    if (!chosen) return;
    setCustomerName(chosen.full_name || customerName);
    setCustomerPhone(chosen.phone || customerPhone);
    if (options?.provinces) {
      setProvinceCode(matchProvinceCode(chosen, options.provinces));
    }
    setDistrict(chosen.city || "");
    setAddressLine(chosen.line1 || "");
    setCommune("");
    setVillage("");
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError(t("Please enter a coupon code.", "សូមបញ្ចូលកូដបញ្ចុះតម្លៃ។"));
      return;
    }

    setCouponLoading(true);
    setCouponError(null);

    const response = await validateCheckoutCoupon({
      code,
      customer_email: customerEmail.trim() || undefined,
      items: checkoutItems,
    });

    setCouponLoading(false);

    if (!response.ok || !response.payload.success || !response.payload.data) {
      const errorPayload = !response.payload.success ? response.payload : null;
      const firstError = errorPayload?.errors
        ? Object.values(errorPayload.errors).flat()[0]
        : null;
      setAppliedCoupon(null);
      setCouponError(
        firstError ||
          response.payload.message ||
          t("Coupon could not be applied.", "មិនអាចប្រើកូដបញ្ចុះតម្លៃនេះបានទេ។")
      );
      return;
    }

    setAppliedCoupon(response.payload.data);
    setCouponInput(response.payload.data.coupon.code);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
    setCouponInput("");
  };

  const getFieldError = (field: string): string | null => {
    const list = fieldErrors[field];
    return Array.isArray(list) && list.length > 0 ? list[0] : null;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || items.length === 0) return;

    const clientErrors: Record<string, string[]> = {};
    if (!customerName.trim()) {
      clientErrors["customer.name"] = [
        t("Full name is required.", "សូមបញ្ចូលឈ្មោះពេញ។"),
      ];
    }
    if (!customerEmail.trim()) {
      clientErrors["customer.email"] = [
        t("Email address is required.", "សូមបញ្ចូលអ៊ីមែល។"),
      ];
    }
    if (!customerPhone.trim()) {
      clientErrors["customer.phone"] = [
        t("Phone number is required.", "សូមបញ្ចូលលេខទូរស័ព្ទ។"),
      ];
    }
    if (!district.trim()) {
      clientErrors["shipping_address.district"] = [
        t("District / Khan is required.", "សូមបញ្ចូលស្រុក / ខណ្ឌ។"),
      ];
    }
    if (!addressLine.trim()) {
      clientErrors["shipping_address.address_line"] = [
        t("Street / house details are required.", "សូមបញ្ចូលអាសយដ្ឋានលម្អិត។"),
      ];
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmitError(
        t(
          "Please fill in all required checkout fields.",
          "សូមបំពេញព័ត៌មានចាំបាច់ទាំងអស់ជាមុនសិន។"
        )
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    const response = await submitCheckoutOrder({
      idempotency_key: idempotencyKeyRef.current,
      customer: {
        name: customerName.trim(),
        email: customerEmail.trim(),
        phone: customerPhone.trim(),
      },
      shipping_address: {
        province_code: provinceCode,
        province_name: selectedProvince?.name_en ?? provinceCode,
        district: district.trim(),
        commune: commune.trim() || undefined,
        village: village.trim() || undefined,
        address_line: addressLine.trim(),
        delivery_note: deliveryNote.trim() || undefined,
      },
      shipping_method: shippingMethod,
      payment_method: paymentMethod,
      coupon_code: appliedCoupon?.coupon.code || undefined,
      items: checkoutItems,
    });

    setSubmitting(false);

    if (!response.ok || !response.payload.success || !response.payload.data?.order) {
      const errorPayload = !response.payload.success ? response.payload : null;
      if (errorPayload?.errors) {
        setFieldErrors(errorPayload.errors);
      }
      const firstItemError = errorPayload?.errors
        ? Object.values(errorPayload.errors).flat()[0]
        : null;
      setSubmitError(
        firstItemError ||
          response.payload.message ||
          t("Could not place order. Please review your details.", "មិនអាចបញ្ជាទិញបានទេ។ សូមពិនិត្យព័ត៌មានឡើងវិញ។")
      );
      return;
    }

    const { order, guest_access_token: guestToken } = response.payload.data;
    clearCart();
    const successUrl = guestToken
      ? `/checkout/success/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(guestToken)}`
      : `/checkout/success/${encodeURIComponent(order.order_number)}`;
    router.push(successUrl);
  };

  if (!cartHydrated || optionsLoading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)]">
          <div className="space-y-4">
            <div className="h-64 animate-pulse rounded-2xl bg-muted" />
            <div className="h-72 animate-pulse rounded-2xl bg-muted" />
          </div>
          <div className="h-96 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  if (optionsError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-14 text-center sm:px-6">
        <AlertCircle className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-3 text-2xl font-semibold text-navy">
          {t("Checkout Unavailable", "មិនអាចផ្ទុកទំព័រទូទាត់បានទេ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{optionsError}</p>
        <button
          type="button"
          onClick={() => void retryCheckoutData()}
          className="mt-6 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          {t("Try again", "ព្យាយាមម្តងទៀត")}
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
        <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-semibold text-navy">
          {t("Your cart is empty", "កន្ត្រករបស់អ្នកមិនទាន់មានទំនិញទេ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Add skincare, cosmetics, or perfume items to your cart before checking out.",
            "សូមបន្ថែមផលិតផលថែរក្សាស្បែក គ្រឿងសម្អាង ឬទឹកអប់ទៅកន្ត្រកជាមុនសិន។"
          )}
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
        >
          {t("Browse beauty products", "មើលផលិតផលសម្រស់")}
        </Link>
      </div>
    );
  }

  const guestBlocked = !user && options?.shipping.guest_checkout === false;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="mb-4 text-xs text-muted-foreground sm:text-sm">
        <Link href="/" className="hover:text-foreground">
          {t("Home", "ទំព័រដើម")}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{t("Checkout", "ទូទាត់ប្រាក់")}</span>
      </nav>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-navy">
            {t("Checkout", "ទូទាត់ប្រាក់")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Complete your delivery details across Cambodia.",
              "បំពេញព័ត៌មានអាសយដ្ឋានដឹកជញ្ជូនទូទាំងប្រទេសកម្ពុជា។"
            )}
          </p>
        </div>
        {!user ? (
          <Link
            href="/account"
            className="text-sm font-medium text-primary hover:underline"
          >
            {t("Have an account? Sign in", "មានគណនីរួចហើយ? ចូលគណនី")}
          </Link>
        ) : null}
      </div>

      {guestBlocked ? (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-semibold">
            {t("Account sign-in required", "ត្រូវការចូលគណនីជាមុនសិន")}
          </p>
          <p className="mt-1">
            {t(
              "Guest checkout is currently disabled. Please sign in to complete your order.",
              "ការទិញដោយគ្មានគណនីត្រូវបានបិទបណ្តោះអាសន្ន។ សូមចូលគណនីដើម្បីបន្ត។"
            )}
          </p>
          <Link
            href="/account"
            className="mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
          >
            {t("Sign in", "ចូលគណនី")}
          </Link>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(340px,0.85fr)]"
      >
        <div className="space-y-6">
          {/* Customer Information */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-navy">
                {t("1. Customer Information", "១. ព័ត៌មានអតិថិជន")}
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {user
                  ? t("Signed-in Member", "សមាជិក")
                  : t("Guest Checkout", "អតិថិជនទូទៅ")}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-name">
                  {t("Full Name *", "ឈ្មោះពេញ *")}
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t("e.g. Sokha Meas", "ឧ. សុខា មាស")}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
                {getFieldError("customer.name") ? (
                  <p className="mt-1 text-xs text-error">{getFieldError("customer.name")}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-email">
                  {t("Email *", "អ៊ីមែល *")}
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
                {getFieldError("customer.email") ? (
                  <p className="mt-1 text-xs text-error">{getFieldError("customer.email")}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-phone">
                  {t("Phone Number *", "លេខទូរស័ព្ទ *")}
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="012 345 678"
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
                {getFieldError("customer.phone") ? (
                  <p className="mt-1 text-xs text-error">{getFieldError("customer.phone")}</p>
                ) : null}
              </div>
            </div>
          </section>

          {/* Shipping Address */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-navy">
                {t("2. Shipping Address (Cambodia)", "២. អាសយដ្ឋានដឹកជញ្ជូន (កម្ពុជា)")}
              </h2>
            </div>

            {savedAddresses.length > 0 ? (
              <div className="mb-5 rounded-xl border border-border bg-muted/40 p-3.5">
                <label
                  htmlFor="saved-address-select"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  {t("Use a saved address", "ជ្រើសរើសអាសយដ្ឋានដែលបានរក្សាទុក")}
                </label>
                <select
                  id="saved-address-select"
                  value={selectedAddressId}
                  onChange={(e) => handleSelectSavedAddress(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                >
                  <option value="">
                    {t("Enter a new address manually", "បញ្ចូលអាសយដ្ឋានថ្មីដោយផ្ទាល់")}
                  </option>
                  {savedAddresses.map((addr) => (
                    <option key={addr.id} value={String(addr.id)}>
                      {addr.label ? `${addr.label} — ` : ""}
                      {addr.full_name}, {addr.line1}, {addr.city}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-province">
                  {t("Province / Capital *", "ខេត្ត / រាជធានី *")}
                </label>
                <select
                  id="checkout-province"
                  value={provinceCode}
                  onChange={(e) => setProvinceCode(e.target.value)}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                >
                  {(options?.provinces ?? []).map((province) => (
                    <option key={province.code} value={province.code}>
                      {isKhmer
                        ? `${province.name_km} (${province.name_en})`
                        : `${province.name_en} — ${province.name_km}`}
                    </option>
                  ))}
                </select>
                {getFieldError("shipping_address.province_code") ? (
                  <p className="mt-1 text-xs text-error">
                    {getFieldError("shipping_address.province_code")}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-district">
                  {t("District / Khan *", "ស្រុក / ខណ្ឌ *")}
                </label>
                <input
                  id="checkout-district"
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder={t("e.g. Chamkar Mon", "ឧ. ចំការមន")}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
                {getFieldError("shipping_address.district") ? (
                  <p className="mt-1 text-xs text-error">
                    {getFieldError("shipping_address.district")}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-commune">
                  {t("Commune / Sangkat", "ឃុំ / សង្កាត់")}
                </label>
                <input
                  id="checkout-commune"
                  type="text"
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                  placeholder={t("e.g. Tonle Bassac", "ឧ. ទន្លេបាសាក់")}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-village">
                  {t("Village / Borey", "ភូមិ / បុរី")}
                </label>
                <input
                  id="checkout-village"
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={t("Optional", "ជាជម្រើស")}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-address-line">
                  {t("Street & House / Building *", "ផ្លូវ និងលេខផ្ទះ / អគារ *")}
                </label>
                <input
                  id="checkout-address-line"
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder={t("House #12, Street 271...", "ផ្ទះលេខ ១២ ផ្លូវ ២៧១...")}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:border-primary"
                />
                {getFieldError("shipping_address.address_line") ? (
                  <p className="mt-1 text-xs text-error">
                    {getFieldError("shipping_address.address_line")}
                  </p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium" htmlFor="checkout-note">
                  {t("Delivery Note", "ចំណាំសម្រាប់ការដឹកជញ្ជូន")}
                </label>
                <textarea
                  id="checkout-note"
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder={t("Call before arrival...", "តេមកមុនពេលដឹកដល់...")}
                  className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>
          </section>

          {/* Delivery Method */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-navy">
                {t("3. Delivery Method", "៣. វិធីដឹកជញ្ជូន")}
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(["standard", "express"] as const).map((method) => {
                const selected = shippingMethod === method;
                const baseFee =
                  provinceCode === "PP"
                    ? (options?.shipping.phnom_penh_rate ?? 1.5)
                    : (options?.shipping.province_rate ?? 2.5);
                const threshold = options?.shipping.free_shipping_threshold ?? 50;
                const freeStd =
                  method === "standard" &&
                  threshold > 0 &&
                  discountedSubtotal >= threshold;
                const methodFee =
                  method === "express"
                    ? baseFee + (options?.shipping.express_surcharge ?? 1.5)
                    : freeStd
                      ? 0
                      : baseFee;

                return (
                  <label
                    key={method}
                    className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition ${
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="shipping_method"
                        value={method}
                        checked={selected}
                        onChange={() => setShippingMethod(method)}
                        className="mt-1"
                      />
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {method === "standard"
                            ? t("Standard Delivery", "ដឹកជញ្ជូនធម្មតា")
                            : t("Express Delivery", "ដឹកជញ្ជូនរហ័ស")}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {method === "standard"
                            ? provinceCode === "PP"
                              ? t("1–2 days in Phnom Penh", "១–២ ថ្ងៃ នៅភ្នំពេញ")
                              : t("2–3 days to provinces", "២–៣ ថ្ងៃ ទៅតាមខេត្ត")
                            : t("Priority dispatch", "ដឹកជញ្ជូនអាទិភាព")}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-foreground">
                      {methodFee === 0 ? t("Free", "ឥតគិតថ្លៃ") : formatMoney(methodFee)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold text-navy">
                {t("Payment Method", "វិធីសាស្ត្រទូទាត់")}
              </h2>
            </div>

            <div className="space-y-3">
              {(options?.payment_methods && options.payment_methods.length > 0
                ? options.payment_methods
                : ([
                    {
                      method: "cash_on_delivery",
                      label: "Cash on Delivery (COD)",
                      enabled: true,
                      provider_ready: true,
                      available: true,
                    },
                  ] satisfies PaymentMethodOption[])
              ).map((option) => {
                const selected = paymentMethod === option.method;
                const Icon =
                  option.method === "khqr"
                    ? QrCode
                    : option.method === "aba_payway"
                      ? CreditCard
                      : Banknote;

                const title =
                  option.method === "khqr"
                    ? t("Bakong KHQR", "Bakong KHQR (ស្កេន QR)")
                    : option.method === "aba_payway"
                      ? t("ABA PayWay", "ABA PayWay")
                      : t("Cash on Delivery (COD)", "បង់ប្រាក់ពេលទទួលទំនិញ (COD)");

                const subtitle = !option.available
                  ? !option.enabled
                    ? t("Currently disabled by store", "បច្ចុប្បន្នត្រូវបានបិទដោយហាង")
                    : t(
                        "Gateway credentials not configured yet",
                        "មិនទាន់កំណត់រចនាសម្ព័ន្ធច្រកទូទាត់នៅឡើយទេ"
                      )
                  : option.method === "khqr"
                    ? t(
                        "Pay via any Bakong-enabled Cambodian banking app and upload receipt if needed",
                        "ទូទាត់តាមកម្មវិធីធនាគារ Bakong ណាមួយ ហើយអាចបង្ហោះវិក្កយបត្របន្ថែម"
                      )
                    : option.method === "aba_payway"
                      ? t(
                          "Pay securely via ABA Mobile or PayWay checkout",
                          "ទូទាត់ដោយសុវត្ថិភាពតាម ABA Mobile ឬ ABA PayWay"
                        )
                      : t(
                          "Pay cash in USD or KHR when your courier delivers",
                          "បង់ប្រាក់សុទ្ធជា USD ឬ KHR ពេលអ្នកដឹកជញ្ជូនប្រគល់ទំនិញ"
                        );

                return (
                  <label
                    key={option.method}
                    className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition ${
                      !option.available
                        ? "cursor-not-allowed border-border/60 bg-muted/40 opacity-65"
                        : selected
                          ? "cursor-pointer border-primary bg-primary/5 ring-1 ring-primary"
                          : "cursor-pointer border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="payment_method"
                        value={option.method}
                        checked={selected}
                        disabled={!option.available}
                        onChange={() => setPaymentMethod(option.method)}
                        className="mt-1"
                      />
                      <div>
                        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Icon className="h-4 w-4 text-primary" />
                          <span>{title}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {subtitle}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
            {getFieldError("payment_method") ? (
              <p className="mt-2 text-xs text-error">
                {getFieldError("payment_method")}
              </p>
            ) : null}
          </section>
        </div>

        {/* Right Column: Coupon + Order Summary */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold text-navy">
              {t("Order Summary", "សេចក្តីសង្ខេបការបញ្ជាទិញ")}
            </h2>

            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3 border-b border-border pb-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <ProductImage
                      src={item.image}
                      alt={item.productName}
                      fill
                      compact
                      className="object-contain p-1"
                      sizes="56px"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.productName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.variantName ? `${item.variantName} · ` : ""}
                      {t(`Qty ${item.quantity}`, `ចំនួន ${item.quantity}`)} ×{" "}
                      {formatMoney(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-foreground">
                    {formatMoney(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Coupon Input */}
            <div className="mt-5 border-b border-border pb-5">
              <label
                htmlFor="coupon-code-input"
                className="mb-2 flex items-center gap-1.5 text-sm font-medium"
              >
                <Tag className="h-4 w-4 text-primary" />
                {t("Coupon Code", "កូដបញ្ចុះតម្លៃ")}
              </label>

              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm">
                  <div className="flex items-center gap-2 text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="font-semibold">{appliedCoupon.coupon.code}</span>
                    <span>(-{formatMoney(discountUsd)})</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-error"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t("Remove", "ដកចេញ")}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="coupon-code-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="WELCOME10"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm uppercase outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    disabled={couponLoading}
                    onClick={() => void handleApplyCoupon()}
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-foreground px-4 text-sm font-semibold transition hover:bg-foreground hover:text-background disabled:opacity-50"
                  >
                    {couponLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      t("Apply", "ប្រើប្រាស់")
                    )}
                  </button>
                </div>
              )}

              {couponError ? (
                <p className="mt-2 text-xs text-error">{couponError}</p>
              ) : null}
            </div>

            {/* Totals Breakdown */}
            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t("Subtotal", "សរុបរង")}</dt>
                <dd className="font-medium">{formatMoney(subtotal)}</dd>
              </div>
              {discountUsd > 0 ? (
                <div className="flex items-center justify-between text-success">
                  <dt>{t("Discount", "បញ្ចុះតម្លៃ")}</dt>
                  <dd className="font-medium">-{formatMoney(discountUsd)}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">
                  {t("Shipping", "ថ្លៃដឹកជញ្ជូន")}
                </dt>
                <dd className="font-medium">
                  {shippingPreview.freeShipping ? (
                    <span className="text-success">{t("Free", "ឥតគិតថ្លៃ")}</span>
                  ) : (
                    formatMoney(shippingPreview.fee)
                  )}
                </dd>
              </div>
              {taxPreview > 0 ? (
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">{t("Tax", "ពន្ធ")}</dt>
                  <dd className="font-medium">{formatMoney(taxPreview)}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold">
                <dt>{t("Total", "សរុបទាំងអស់")}</dt>
                <dd className="text-lg text-navy">{formatMoney(estimatedTotal)}</dd>
              </div>
            </dl>

            {shippingPreview.threshold > 0 && !shippingPreview.freeShipping && shippingMethod === "standard" ? (
              <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary">
                {t(
                  `Add ${formatMoney(Math.max(0, shippingPreview.threshold - discountedSubtotal))} more for free standard shipping.`,
                  `បន្ថែម ${formatMoney(Math.max(0, shippingPreview.threshold - discountedSubtotal))} ទៀត ដើម្បីទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃ។`
                )}
              </p>
            ) : null}

            {submitError ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-error/40 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error"
              >
                {submitError}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || guestBlocked}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-sm font-semibold uppercase tracking-wide text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Placing order...", "កំពុងបញ្ជាទិញ...")}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {t("Place Order", "បញ្ជាក់ការបញ្ជាទិញ")}
                </>
              )}
            </button>

            <p className="mt-3 text-center text-xs text-muted-foreground">
              {t(
                "Final totals and stock are verified securely on the server.",
                "តម្លៃសរុប និងស្តុកទំនិញត្រូវបានផ្ទៀងផ្ទាត់ដោយសុវត្ថិភាពលើម៉ាស៊ីនមេ។"
              )}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
