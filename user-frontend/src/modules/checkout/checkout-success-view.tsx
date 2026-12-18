"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Package,
  QrCode,
  RefreshCw,
  Upload,
} from "lucide-react";
import { useLocaleText } from "@/components/shared/locale-text";
import { useFormatMoney } from "@/hooks/use-format-money";
import {
  fetchCheckoutOrder,
  fetchOrderPayment,
  initializeOrderPayment,
  uploadOrderPaymentProof,
  verifyOrderPayment,
} from "@/services/checkout";
import type {
  AbaCheckoutPayload,
  CheckoutOrder,
  CheckoutPayment,
} from "@/modules/checkout/checkout.types";
import { useRegionLanguage } from "@/stores/region-store";

type CheckoutSuccessViewProps = {
  orderNumber: string;
  guestToken?: string;
};

export function CheckoutSuccessView({
  orderNumber,
  guestToken,
}: CheckoutSuccessViewProps) {
  const t = useLocaleText();
  const isKhmer = useRegionLanguage() === "KM";
  const formatMoney = useFormatMoney();

  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const [abaCheckout, setAbaCheckout] = useState<AbaCheckoutPayload | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [referenceNote, setReferenceNote] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofMessage, setProofMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const refreshPayment = useCallback(async () => {
    const response = await fetchOrderPayment(orderNumber, guestToken);
    if (response.ok && response.payload.success && response.payload.data) {
      setPayment(response.payload.data.payment);
      setAbaCheckout(response.payload.data.aba_checkout);
    }
  }, [orderNumber, guestToken]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchCheckoutOrder(orderNumber, guestToken),
      fetchOrderPayment(orderNumber, guestToken),
    ]).then(([orderRes, paymentRes]) => {
      if (!active) return;
      if (
        !orderRes.ok ||
        !orderRes.payload.success ||
        !orderRes.payload.data?.order
      ) {
        setError(
          orderRes.payload.message ||
            t(
              "Order could not be loaded.",
              "មិនអាចទាញយកព័ត៌មានការបញ្ជាទិញបានទេ។"
            )
        );
        setLoading(false);
        return;
      }

      const loadedOrder = orderRes.payload.data.order;
      setOrder(loadedOrder);

      if (
        paymentRes.ok &&
        paymentRes.payload.success &&
        paymentRes.payload.data
      ) {
        setPayment(paymentRes.payload.data.payment);
        setAbaCheckout(paymentRes.payload.data.aba_checkout);
      } else if (loadedOrder.payments && loadedOrder.payments.length > 0) {
        setPayment(loadedOrder.payments[0]);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [orderNumber, guestToken, t]);

  useEffect(() => {
    let active = true;
    const payload = payment?.qr_payload;
    if (!payload) {
      return () => {
        active = false;
      };
    }

    void QRCode.toDataURL(payload, { width: 240, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [payment?.qr_payload]);

  const handleVerifyPayment = async () => {
    if (verifying) return;
    setVerifying(true);
    setPaymentNotice(null);

    const response = await verifyOrderPayment(orderNumber, guestToken);
    setVerifying(false);

    if (!response.ok || !response.payload.success || !response.payload.data) {
      setPaymentNotice({
        tone: "error",
        text:
          response.payload.message ||
          t(
            "Unable to verify payment right now.",
            "មិនអាចផ្ទៀងផ្ទាត់ការទូទាត់បានទេនៅពេលនេះ។"
          ),
      });
      return;
    }

    const result = response.payload.data;
    setPayment(result.payment);
    setOrder(result.order);
    setPaymentNotice({
      tone: result.verified ? "success" : "info",
      text: result.message,
    });
  };

  const handleInitializePayment = async () => {
    if (initializing) return;
    setInitializing(true);
    setPaymentNotice(null);

    const response = await initializeOrderPayment(orderNumber, {
      token: guestToken,
    });
    setInitializing(false);

    if (!response.ok || !response.payload.success || !response.payload.data) {
      setPaymentNotice({
        tone: "error",
        text:
          response.payload.message ||
          t(
            "Could not initialize payment.",
            "មិនអាចចាប់ផ្តើមការទូទាត់បានទេ។"
          ),
      });
      return;
    }

    setPayment(response.payload.data.payment);
    setAbaCheckout(response.payload.data.aba_checkout);
    setPaymentNotice({
      tone: "info",
      text: t(
        "Payment instructions refreshed.",
        "ព័ត៌មានណែនាំការទូទាត់ត្រូវបានផ្ទុកឡើងវិញ។"
      ),
    });
  };

  const handleReceiptChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setReceiptFile(file);
    setProofMessage(null);
  };

  const handleUploadProof = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!receiptFile || uploadingProof) return;

    setUploadingProof(true);
    setProofMessage(null);

    const formData = new FormData();
    formData.append("receipt", receiptFile);
    if (referenceNote.trim()) {
      formData.append("reference_note", referenceNote.trim());
    }

    const response = await uploadOrderPaymentProof(
      orderNumber,
      formData,
      guestToken
    );
    setUploadingProof(false);

    if (!response.ok || !response.payload.success || !response.payload.data) {
      setProofMessage({
        tone: "error",
        text:
          response.payload.message ||
          t(
            "Failed to upload receipt. Please use JPG, PNG, WEBP, or PDF up to 5MB.",
            "មិនអាចបង្ហោះវិក្កយបត្របានទេ។ សូមប្រើ JPG, PNG, WEBP ឬ PDF ទំហំអតិបរមា 5MB។"
          ),
      });
      return;
    }

    setPayment(response.payload.data.payment);
    setReceiptFile(null);
    setReferenceNote("");
    setProofMessage({
      tone: "success",
      text: t(
        "Receipt submitted! Our team will review and verify your payment manually.",
        "វិក្កយបត្រត្រូវបានបញ្ជូន! ក្រុមការងារយើងនឹងពិនិត្យ និងផ្ទៀងផ្ទាត់ការទូទាត់របស់អ្នក។"
      ),
    });
    void refreshPayment();
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <div className="h-32 animate-pulse rounded-2xl bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
        <AlertCircle className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-2xl font-semibold text-navy">
          {t("Order Not Found", "រកមិនឃើញការបញ្ជាទិញទេ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ||
            t(
              "Please verify your order confirmation link or sign in to view your orders.",
              "សូមពិនិត្យតំណភ្ជាប់បញ្ជាទិញ ឬចូលគណនីដើម្បីមើលការបញ្ជាទិញរបស់អ្នក។"
            )}
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          {t("Continue shopping", "បន្តទិញទំនិញ")}
        </Link>
      </div>
    );
  }

  const address = order.shipping_address;
  const provinceDisplay = isKhmer
    ? address?.province_name_km ||
      address?.province_name ||
      address?.province_code
    : address?.province_name || address?.province_code;

  const activeMethod =
    payment?.method || order.payment_method || "cash_on_delivery";
  const effectivePaymentStatus = payment?.status || order.payment_status;
  const isPaid = effectivePaymentStatus === "paid";

  const methodLabel =
    activeMethod === "khqr"
      ? "Bakong KHQR"
      : activeMethod === "aba_payway"
        ? "ABA PayWay"
        : t("Cash on Delivery (COD)", "បង់ប្រាក់ពេលទទួលទំនិញ (COD)");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="rounded-2xl border border-success/30 bg-success/10 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-success" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-success">
                {t("Order Confirmed", "ការបញ្ជាទិញត្រូវបានបញ្ជាក់")}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-navy sm:text-3xl">
                {order.order_number}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {isPaid
                  ? t(
                      "Payment verified. Thank you for shopping with Velora Store.",
                      "ការទូទាត់ត្រូវបានផ្ទៀងផ្ទាត់រួចរាល់។ សូមអរគុណសម្រាប់ការទិញទំនិញនៅ Velora Store។"
                    )
                  : activeMethod === "cash_on_delivery"
                    ? t(
                        "Thank you for shopping with Velora Store. Your beauty order will be collected upon delivery.",
                        "សូមអរគុណសម្រាប់ការទិញទំនិញនៅ Velora Store។ អ្នកអាចបង់ប្រាក់ពេលទទួលទំនិញ។"
                      )
                    : t(
                        "Your order is reserved. Please complete payment below and verify status.",
                        "ការបញ្ជាទិញរបស់អ្នកត្រូវបានកក់ទុក។ សូមបញ្ចប់ការទូទាត់ខាងក្រោម ហើយផ្ទៀងផ្ទាត់ស្ថានភាព។"
                      )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase">
            <span className="rounded-full bg-card px-3 py-1 text-foreground shadow-sm">
              {t("Order:", "ស្ថានភាព៖")} {order.status}
            </span>
            <span
              className={`rounded-full px-3 py-1 shadow-sm ${
                isPaid
                  ? "bg-success text-white"
                  : "bg-card text-foreground"
              }`}
            >
              {t("Payment:", "ការបង់ប្រាក់៖")} {effectivePaymentStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Payment Instructions & Verification */}
      {payment ? (
        <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              {activeMethod === "khqr" ? (
                <QrCode className="h-5 w-5 text-primary" />
              ) : activeMethod === "aba_payway" ? (
                <CreditCard className="h-5 w-5 text-primary" />
              ) : (
                <Banknote className="h-5 w-5 text-primary" />
              )}
              <div>
                <h2 className="text-base font-semibold text-navy">
                  {t("Payment Instructions", "ព័ត៌មានណែនាំការទូទាត់")} ·{" "}
                  {methodLabel}
                </h2>
                {payment.payment_reference ? (
                  <p className="text-xs text-muted-foreground">
                    {t("Reference:", "លេខយោង៖")}{" "}
                    <span className="font-mono font-medium text-foreground">
                      {payment.payment_reference}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

            <span className="text-sm font-bold text-navy">
              {formatMoney(payment.amount)}
            </span>
          </div>

          {isPaid ? (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  {t("Payment Confirmed", "ការទូទាត់បានជោគជ័យ")}
                </p>
                {payment.transaction_id ? (
                  <p className="text-xs opacity-90">
                    {t("Transaction ID:", "លេខប្រតិបត្តិការ៖")}{" "}
                    {payment.transaction_id}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {activeMethod === "cash_on_delivery" ? (
                <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {t(
                      "Cash on Delivery Selected",
                      "បានជ្រើសរើសបង់ប្រាក់ពេលទទួលទំនិញ"
                    )}
                  </p>
                  <p className="mt-1 text-xs">
                    {t(
                      "Please prepare cash matching your order total when our courier contacts you for delivery.",
                      "សូមត្រៀមប្រាក់សុទ្ធតាមចំនួនទឹកប្រាក់សរុប នៅពេលអ្នកដឹកជញ្ជូនទាក់ទងទៅអ្នក។"
                    )}
                  </p>
                </div>
              ) : null}

              {activeMethod === "khqr" ? (
                <div className="grid gap-5 sm:grid-cols-[240px_1fr] sm:items-center">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-white p-4">
                    {payment.qr_payload && qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt="Bakong KHQR Code"
                        className="h-48 w-48 object-contain"
                      />
                    ) : (
                      <div className="flex h-48 w-48 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                        <QrCode className="mb-2 h-10 w-10 text-muted-foreground/60" />
                        {t(
                          "KHQR code unavailable until initialized",
                          "កូដ KHQR មិនទាន់បានបង្កើត"
                        )}
                      </div>
                    )}
                    <span className="mt-2 text-xs font-semibold uppercase tracking-wide text-navy">
                      Bakong KHQR
                    </span>
                  </div>

                  <div className="space-y-3 text-sm">
                    <p className="text-muted-foreground">
                      {t(
                        "Open any Bakong-supported banking app (ABA, ACLEDA, Wing, Bakong), scan the QR code, complete payment, then click Verify Payment Status.",
                        "សូមបើកកម្មវិធីធនាគារដែលគាំទ្រ Bakong (ABA, ACLEDA, Wing, Bakong) ស្កេនកូដ QR បង់ប្រាក់ រួចចុចប៊ូតុងផ្ទៀងផ្ទាត់ស្ថានភាព។"
                      )}
                    </p>
                    {payment.expires_at ? (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {t("Expires at:", "ផុតកំណត់នៅ៖")}{" "}
                        {new Date(payment.expires_at).toLocaleString()}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleVerifyPayment}
                        disabled={verifying}
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                      >
                        {verifying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        {t("Verify Payment Status", "ផ្ទៀងផ្ទាត់ការទូទាត់")}
                      </button>

                      {effectivePaymentStatus === "expired" ||
                      !payment.qr_payload ? (
                        <button
                          type="button"
                          onClick={handleInitializePayment}
                          disabled={initializing}
                          className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          {initializing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          {t("Generate New QR", "បង្កើត QR ថ្មី")}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {activeMethod === "aba_payway" ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-sm">
                  <p className="text-muted-foreground">
                    {t(
                      "Proceed to ABA PayWay to complete your payment, then return here to check confirmation.",
                      "សូមបន្តទៅកាន់ ABA PayWay ដើម្បីបញ្ចប់ការទូទាត់ រួចត្រឡប់មកពិនិត្យការបញ្ជាក់នៅទីនេះ។"
                    )}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {abaCheckout ? (
                      <form
                        method="POST"
                        action={abaCheckout.endpoint}
                        target="_blank"
                      >
                        {Object.entries(abaCheckout.fields).map(([key, value]) => (
                          <input
                            key={key}
                            type="hidden"
                            name={key}
                            value={value}
                          />
                        ))}
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {t("Pay with ABA PayWay", "បង់ប្រាក់តាម ABA PayWay")}
                        </button>
                      </form>
                    ) : payment.checkout_url ? (
                      <a
                        href={payment.checkout_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t("Pay with ABA PayWay", "បង់ប្រាក់តាម ABA PayWay")}
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleVerifyPayment}
                      disabled={verifying}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      {verifying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {t("Verify Payment Status", "ផ្ទៀងផ្ទាត់ការទូទាត់")}
                    </button>
                  </div>
                </div>
              ) : null}

              {paymentNotice ? (
                <div
                  role="status"
                  className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    paymentNotice.tone === "success"
                      ? "border-success/40 bg-success/10 text-success"
                      : paymentNotice.tone === "error"
                        ? "border-error/40 bg-error/10 text-error"
                        : "border-primary/40 bg-primary/10 text-primary"
                  }`}
                >
                  {paymentNotice.text}
                </div>
              ) : null}

              {/* Payment Receipt Upload (for KHQR / ABA PayWay manual verification) */}
              {activeMethod !== "cash_on_delivery" ? (
                <div className="border-t border-border pt-4">
                  <h3 className="text-sm font-semibold text-navy">
                    {t(
                      "Upload Payment Receipt (Optional)",
                      "បង្ហោះវិក្កយបត្របង់ប្រាក់ (ជម្រើសបន្ថែម)"
                    )}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t(
                      "If automatic verification is pending, upload your transfer slip for staff review.",
                      "ប្រសិនបើការផ្ទៀងផ្ទាត់ស្វ័យប្រវត្តិមិនទាន់បញ្ចប់ សូមបង្ហោះវិក្កយបត្រផ្ទេរប្រាក់សម្រាប់ក្រុមការងារពិនិត្យ។"
                    )}
                  </p>

                  {payment.has_receipt ? (
                    <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                      <p className="font-semibold text-foreground">
                        {t("Receipt Status:", "ស្ថានភាពវិក្កយបត្រ៖")}{" "}
                        <span className="uppercase">
                          {payment.proof_status || "pending_review"}
                        </span>
                      </p>
                      {payment.rejection_reason ? (
                        <p className="mt-1 text-error">
                          {t("Rejection note:", "មូលហេតុបដិសេធ៖")}{" "}
                          {payment.rejection_reason}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <form
                    onSubmit={handleUploadProof}
                    className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1 space-y-2">
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf"
                        onChange={handleReceiptChange}
                        className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:bg-muted/80"
                      />
                      <input
                        type="text"
                        value={referenceNote}
                        onChange={(e) => setReferenceNote(e.target.value)}
                        placeholder={t(
                          "Transfer reference note (optional)",
                          "កំណត់សម្គាល់លេខយោងផ្ទេរប្រាក់ (ជម្រើសបន្ថែម)"
                        )}
                        className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!receiptFile || uploadingProof}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary disabled:opacity-50"
                    >
                      {uploadingProof ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {t("Upload Receipt", "បង្ហោះវិក្កយបត្រ")}
                    </button>
                  </form>

                  {proofMessage ? (
                    <p
                      className={`mt-2 text-xs font-medium ${
                        proofMessage.tone === "success"
                          ? "text-success"
                          : "text-error"
                      }`}
                    >
                      {proofMessage.text}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-navy">
            {t("Customer Details", "ព័ត៌មានអតិថិជន")}
          </h2>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div>
              <dt className="inline text-muted-foreground">
                {t("Name: ", "ឈ្មោះ៖ ")}
              </dt>
              <dd className="inline font-medium">
                {order.customer_name || address?.full_name}
              </dd>
            </div>
            <div>
              <dt className="inline text-muted-foreground">
                {t("Email: ", "អ៊ីមែល៖ ")}
              </dt>
              <dd className="inline font-medium">{order.customer_email}</dd>
            </div>
            <div>
              <dt className="inline text-muted-foreground">
                {t("Phone: ", "ទូរស័ព្ទ៖ ")}
              </dt>
              <dd className="inline font-medium">{order.customer_phone}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-navy">
              {t("Shipping Summary", "ព័ត៌មានដឹកជញ្ជូន")}
            </h2>
          </div>
          <div className="mt-3 space-y-1 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{address?.address_line}</p>
            <p>
              {[address?.village, address?.commune, address?.district, provinceDisplay]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p className="text-xs uppercase tracking-wide text-primary">
              {order.shipping_method === "express"
                ? t("Express Delivery", "ដឹកជញ្ជូនរហ័ស")
                : t("Standard Delivery", "ដឹកជញ្ជូនធម្មតា")}
            </p>
            {address?.delivery_note ? (
              <p className="pt-1 text-xs italic">{address.delivery_note}</p>
            ) : null}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Package className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-navy">
            {t("Ordered Items", "ទំនិញដែលបានបញ្ជាទិញ")}
          </h2>
        </div>

        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {item.product_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.variant_name ? `${item.variant_name} · ` : ""}
                  {item.sku ? `${item.sku} · ` : ""}
                  {t(`Qty ${item.quantity}`, `ចំនួន ${item.quantity}`)} ×{" "}
                  {formatMoney(item.unit_price)}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-foreground">
                {formatMoney(item.total_price)}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("Subtotal", "សរុបរង")}</dt>
            <dd className="font-medium">{formatMoney(order.subtotal)}</dd>
          </div>
          {order.discount_total > 0 ? (
            <div className="flex justify-between text-success">
              <dt>
                {t("Discount", "បញ្ចុះតម្លៃ")}
                {order.coupon ? ` (${order.coupon.code})` : ""}
              </dt>
              <dd className="font-medium">
                -{formatMoney(order.discount_total)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {t("Shipping", "ថ្លៃដឹកជញ្ជូន")}
            </dt>
            <dd className="font-medium">
              {order.shipping_total === 0
                ? t("Free", "ឥតគិតថ្លៃ")
                : formatMoney(order.shipping_total)}
            </dd>
          </div>
          {order.tax_total > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t("Tax", "ពន្ធ")}</dt>
              <dd className="font-medium">{formatMoney(order.tax_total)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
            <dt>{t("Total", "សរុបទាំងអស់")}</dt>
            <dd className="text-lg text-navy">{formatMoney(order.grand_total)}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/products"
          className="inline-flex rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
        >
          {t("Continue Shopping", "បន្តទិញទំនិញ")}
        </Link>
        {order.user_id ? (
          <Link
            href="/account"
            className="text-sm font-medium text-primary hover:underline"
          >
            {t("View Order History", "មើលប្រវត្តិការបញ្ជាទិញ")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
