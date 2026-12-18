"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  collectCodOrderPayment,
  fetchOrderReceiptBlob,
  loadOrder,
  loadOrderPayment,
  rejectOrderPaymentProof,
  updateOrder,
  verifyOrderPayment,
} from "@/services/orders";
import { formatDate, formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { getUserInitials } from "@/config/navigation";
import { useAuthStore } from "@/stores/auth-store";
import {
  FormField,
  InfoCard,
  NoticeAlert,
  PageHeader,
  StatusBadge,
  TableEmptyRow,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  canUpdateOrders,
  canVerifyOrCollectPayments,
} from "@/modules/orders/orders.permissions";
import type { AdminOrder, OrderPayment } from "@/modules/orders/orders.types";

type OrderDetailViewProps = {
  orderIdParam: string;
};

export function OrderDetailView({ orderIdParam }: OrderDetailViewProps) {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canUpdate = canUpdateOrders(roleSlugs);
  const canVerifyPayments = canVerifyOrCollectPayments(roleSlugs);

  const numericId = Number(orderIdParam);
  const validId = Number.isInteger(numericId) && numericId > 0;

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [activePayment, setActivePayment] = useState<OrderPayment | null>(null);
  const [loading, setLoading] = useState(validId);
  const [error, setError] = useState<string | null>(
    validId ? null : "Invalid order ID."
  );
  const [notice, setNotice] = useState<string | null>(null);

  const [editStatus, setEditStatus] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editStatusReason, setEditStatusReason] = useState("");
  const [saving, setSaving] = useState(false);

  const [paymentBusy, setPaymentBusy] = useState(false);
  const [verifyTxId, setVerifyTxId] = useState("");
  const [paymentActionNote, setPaymentActionNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMime, setReceiptMime] = useState<string | null>(null);
  const receiptUrlRef = useRef<string | null>(null);

  useEffect(() => {
    receiptUrlRef.current = receiptUrl;
  }, [receiptUrl]);

  useEffect(() => {
    return () => {
      if (receiptUrlRef.current) {
        URL.revokeObjectURL(receiptUrlRef.current);
      }
    };
  }, []);

  async function fetchDetail() {
    if (!validId) return;
    setLoading(true);
    setError(null);

    try {
      const detail = await loadOrder(numericId);
      setOrder(detail);
      setEditStatus(detail.status);
      setEditNotes(detail.notes ?? "");

      try {
        const paymentRes = await loadOrderPayment(detail.order_number);
        setActivePayment(paymentRes.payment);
      } catch {
        setActivePayment(detail.payments?.[0] ?? null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load order details."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!validId) return;
    let active = true;

    loadOrder(numericId)
      .then(async (detail) => {
        if (!active) return;
        setOrder(detail);
        setEditStatus(detail.status);
        setEditNotes(detail.notes ?? "");

        try {
          const paymentRes = await loadOrderPayment(detail.order_number);
          if (active) setActivePayment(paymentRes.payment);
        } catch {
          if (active) setActivePayment(detail.payments?.[0] ?? null);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load order details."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [numericId, validId]);

  async function handleViewReceipt() {
    if (!order || receiptLoading) return;
    setReceiptLoading(true);
    setError(null);
    try {
      const blob = await fetchOrderReceiptBlob(order.order_number);
      if (receiptUrl) {
        URL.revokeObjectURL(receiptUrl);
      }
      setReceiptUrl(URL.createObjectURL(blob));
      setReceiptMime(blob.type || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load receipt.");
    } finally {
      setReceiptLoading(false);
    }
  }

  async function handleVerifyPayment() {
    if (!order || !canVerifyPayments || paymentBusy) return;
    setPaymentBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await verifyOrderPayment(order.order_number, {
        transaction_id: verifyTxId.trim() || undefined,
        note: paymentActionNote.trim() || undefined,
      });
      setOrder(result.order);
      setActivePayment(result.payment);
      setEditStatus(result.order.status);
      setNotice(t("Payment verified."));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to verify payment."
      );
    } finally {
      setPaymentBusy(false);
    }
  }

  async function handleRejectProof() {
    if (!order || !canVerifyPayments || paymentBusy) return;
    if (!rejectReason.trim()) {
      setError(t("Rejection reason"));
      return;
    }
    setPaymentBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await rejectOrderPaymentProof(
        order.order_number,
        rejectReason.trim()
      );
      setOrder(result.order);
      setActivePayment(result.payment);
      setEditStatus(result.order.status);
      setRejectReason("");
      setNotice(t("Payment proof rejected."));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reject payment proof."
      );
    } finally {
      setPaymentBusy(false);
    }
  }

  async function handleCollectCod() {
    if (!order || !canVerifyPayments || paymentBusy) return;
    setPaymentBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await collectCodOrderPayment(
        order.order_number,
        paymentActionNote.trim() || undefined
      );
      setOrder(result.order);
      setActivePayment(result.payment);
      setEditStatus(result.order.status);
      setNotice(t("COD payment marked as collected."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark COD payment as collected."
      );
    } finally {
      setPaymentBusy(false);
    }
  }

  async function handleQuickConfirm() {
    if (!order || !canUpdate || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateOrder(order.id, {
        status: "confirmed",
        notes: editNotes.trim() || null,
      });
      setOrder(updated);
      setEditStatus(updated.status);
      setNotice(t("Order confirmed."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update order.");
    } finally {
      setSaving(false);
    }
  }

  async function saveOrder() {
    if (!order || !canUpdate || saving) return;
    const isSensitiveTransition =
      editStatus !== order.status &&
      (editStatus === "cancelled" || editStatus === "refunded");

    if (isSensitiveTransition && !editStatusReason.trim()) {
      setError(
        t("A reason is required when cancelling or refunding an order.")
      );
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateOrder(order.id, {
        status: editStatus,
        reason: editStatusReason.trim() || null,
        notes: editNotes.trim() || null,
      });
      setOrder(updated);
      setEditStatusReason("");
      setNotice(t("Order updated."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update order.");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !order) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t("Order")}
          breadcrumb={[
            { label: t("Orders"), href: "/orders" },
            { label: `#${orderIdParam}` },
          ]}
        />
        <Card className="p-12">
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t("Loading order details...")}
          </div>
        </Card>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t("Order")}
          breadcrumb={[
            { label: t("Orders"), href: "/orders" },
            { label: `#${orderIdParam}` },
          ]}
          actions={
            <Button variant="outline" asChild>
              <Link href="/orders">
                <ArrowLeft className="size-4" aria-hidden="true" />
                {t("Back to orders")}
              </Link>
            </Button>
          }
        />
        <NoticeAlert
          message={error ?? "Unable to load order details."}
          variant="destructive"
          onRetry={validId ? () => void fetchDetail() : undefined}
        />
      </div>
    );
  }

  const customerName = order.customer?.name ?? t("Guest");
  const canQuickConfirm = canUpdate && order.status === "pending";
  const paymentsList = activePayment
    ? [activePayment]
    : (order.payments ?? []);

  return (
    <div data-slot="page-transition" className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono">{order.order_number}</span>
            <StatusBadge status={order.status} capitalize />
            <StatusBadge status={order.payment_status} capitalize />
          </span>
        }
        description={`${t("Placed")} ${formatDate(order.placed_at ?? order.created_at, language, { includeTime: true })}`}
        breadcrumb={[
          { label: t("Orders"), href: "/orders" },
          { label: order.order_number },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/orders">
                <ArrowLeft className="size-4" aria-hidden="true" />
                {t("Back to orders")}
              </Link>
            </Button>
            {canQuickConfirm ? (
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleQuickConfirm()}
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {t("Confirm order")}
              </Button>
            ) : null}
          </div>
        }
      />

      <NoticeAlert
        message={notice}
        variant="success"
        onDismiss={() => setNotice(null)}
      />
      <NoticeAlert
        message={error}
        variant="destructive"
        onDismiss={() => setError(null)}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Main Column: Items + Payments + Status History */}
        <div className="space-y-6 xl:col-span-8">
          <Card className="overflow-hidden rounded-xl py-0 shadow-sm">
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                {t("Order items")}
              </h2>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {order.items?.length ?? order.items_count ?? 0} {t("Items")}
              </span>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="ps-6">{t("Product")}</TableHead>
                    <TableHead>{t("SKU")}</TableHead>
                    <TableHead className="text-end">{t("Qty")}</TableHead>
                    <TableHead className="text-end">{t("Unit")}</TableHead>
                    <TableHead className="pe-6 text-end">{t("Total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(order.items ?? []).length === 0 ? (
                    <TableEmptyRow
                      colSpan={5}
                      message={t("No items on this order.")}
                    />
                  ) : (
                    order.items?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="ps-6 font-medium text-foreground">
                          {item.product_name}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {item.sku ?? "—"}
                        </TableCell>
                        <TableCell className="text-end font-mono tabular-nums text-foreground">
                          {item.quantity}
                        </TableCell>
                        <TableCell className="text-end font-mono tabular-nums text-foreground">
                          {formatMoney(item.unit_price, order.currency)}
                        </TableCell>
                        <TableCell className="pe-6 text-end font-mono font-semibold tabular-nums text-foreground">
                          {formatMoney(item.total_price, order.currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <CardContent className="grid gap-3 border-t border-border bg-muted/20 p-6 sm:grid-cols-2 lg:grid-cols-5">
              <InfoCard
                label={t("Subtotal")}
                value={formatMoney(order.subtotal, order.currency)}
              />
              <InfoCard
                label={t("Discount")}
                value={formatMoney(order.discount_total, order.currency)}
              />
              <InfoCard
                label={t("Shipping")}
                value={formatMoney(order.shipping_total, order.currency)}
              />
              <InfoCard
                label={t("Tax")}
                value={formatMoney(order.tax_total, order.currency)}
              />
              <InfoCard
                label={t("Grand total")}
                value={formatMoney(order.grand_total, order.currency)}
                emphasize
              />
            </CardContent>
          </Card>

          {paymentsList.length > 0 ? (
            <Card className="overflow-hidden rounded-xl py-0 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-6 py-4">
                <h2 className="text-base font-semibold text-foreground">
                  {t("Payments")}
                </h2>
                {order.payment_method ? (
                  <span className="text-xs text-muted-foreground">
                    {t("Payment method")}: {order.payment_method}
                  </span>
                ) : null}
              </div>

              <ul className="divide-y divide-border">
                {paymentsList.map((payment) => (
                  <li key={payment.id} className="space-y-4 p-6 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">
                          {payment.provider}
                          {payment.method ? ` · ${payment.method}` : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t("Reference")}: {payment.payment_reference ?? "—"} ·{" "}
                          {payment.transaction_id ?? t("No transaction id")}
                        </p>
                        {payment.proof_status ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("Receipt proof")}:{" "}
                            <span className="font-medium text-foreground">
                              {payment.proof_status}
                            </span>
                            {payment.rejection_reason
                              ? ` — ${payment.rejection_reason}`
                              : ""}
                          </p>
                        ) : null}
                      </div>
                      <div className="text-end">
                        <p className="font-mono text-base font-semibold tabular-nums text-foreground">
                          {formatMoney(payment.amount, payment.currency)}
                        </p>
                        <div className="mt-1">
                          <StatusBadge status={payment.status} capitalize />
                        </div>
                      </div>
                    </div>

                    {payment.has_receipt ? (
                      <div className="rounded-lg border border-border bg-muted/35 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <FileText className="size-3.5" aria-hidden="true" />
                            {t("Receipt proof")}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={receiptLoading}
                              onClick={() => void handleViewReceipt()}
                            >
                              {receiptLoading ? (
                                <Loader2
                                  className="size-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Eye className="size-3.5" aria-hidden="true" />
                              )}
                              {t("View receipt")}
                            </Button>
                            {receiptUrl ? (
                              <a
                                href={receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                <ExternalLink
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                {t("Open receipt")}
                              </a>
                            ) : null}
                          </div>
                        </div>
                        {receiptUrl && receiptMime?.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={receiptUrl}
                            alt={t("Receipt proof")}
                            className="mt-3 max-h-72 rounded-md border border-border object-contain"
                          />
                        ) : null}
                      </div>
                    ) : null}

                    {payment.transactions && payment.transactions.length > 0 ? (
                      <div className="rounded-lg border border-border bg-muted/20 p-3.5">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("Transaction history")}
                        </p>
                        <ul className="space-y-1.5 text-xs">
                          {payment.transactions.map((tx) => (
                            <li
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1 last:border-b-0 last:pb-0"
                            >
                              <span className="font-medium text-foreground">
                                {tx.type} ({tx.status})
                              </span>
                              <span className="font-mono text-muted-foreground">
                                {tx.provider_reference ?? "—"} ·{" "}
                                {formatMoney(tx.amount, payment.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {canVerifyPayments && payment.status !== "paid" ? (
                      <div className="space-y-3 rounded-lg border border-border bg-muted/35 p-4">
                        {payment.method === "cash_on_delivery" ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              value={paymentActionNote}
                              onChange={(event) =>
                                setPaymentActionNote(event.target.value)
                              }
                              placeholder={t(
                                "Verification / collection note (optional)"
                              )}
                              className="h-9 flex-1 bg-card text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={paymentBusy}
                              onClick={() => void handleCollectCod()}
                            >
                              {paymentBusy ? (
                                <Loader2
                                  className="size-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {t("Mark COD collected")}
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <Input
                                value={verifyTxId}
                                onChange={(event) =>
                                  setVerifyTxId(event.target.value)
                                }
                                placeholder={t("Transaction ID (optional)")}
                                className="h-9 bg-card text-xs"
                              />
                              <Input
                                value={paymentActionNote}
                                onChange={(event) =>
                                  setPaymentActionNote(event.target.value)
                                }
                                placeholder={t(
                                  "Verification / collection note (optional)"
                                )}
                                className="h-9 bg-card text-xs"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={paymentBusy}
                                onClick={() => void handleVerifyPayment()}
                              >
                                {paymentBusy ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <CheckCircle2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                {t("Verify payment")}
                              </Button>
                              {payment.has_receipt ||
                              payment.proof_status === "pending_review" ? (
                                <>
                                  <Input
                                    value={rejectReason}
                                    onChange={(event) =>
                                      setRejectReason(event.target.value)
                                    }
                                    placeholder={t("Rejection reason")}
                                    className="h-9 min-w-44 flex-1 bg-card text-xs"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    disabled={paymentBusy}
                                    onClick={() => void handleRejectProof()}
                                  >
                                    <XCircle
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    {t("Reject proof")}
                                  </Button>
                                </>
                              ) : null}
                            </div>
                          </>
                        )}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {order.status_histories && order.status_histories.length > 0 ? (
            <Card className="overflow-hidden rounded-xl py-0 shadow-sm">
              <div className="border-b border-border bg-muted/40 px-6 py-4">
                <h2 className="text-base font-semibold text-foreground">
                  {t("Status history")}
                </h2>
              </div>
              <ul className="divide-y divide-border">
                {order.status_histories.map((history) => (
                  <li
                    key={history.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">
                        {history.from_status ? t(history.from_status) : "—"} →{" "}
                        {t(history.to_status)}
                      </span>
                      {history.reason ? (
                        <p className="mt-0.5 text-muted-foreground">
                          {history.reason}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-end text-muted-foreground">
                      <p>{history.changed_by?.name ?? t("Admin")}</p>
                      {history.created_at ? (
                        <p>
                          {formatDate(history.created_at, language, {
                            includeTime: true,
                          })}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        {/* Sidebar Column: Update Status + Customer + Addresses */}
        <div className="space-y-6 xl:col-span-4">
          <Card className="rounded-xl py-0 shadow-sm">
            <div className="border-b border-border bg-muted/40 px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                {t("Update order")}
              </h2>
            </div>
            <CardContent className="space-y-4 p-6">
              <FormField
                label="Fulfillment status"
                htmlFor="order-status-select"
              >
                <NativeSelect
                  id="order-status-select"
                  value={editStatus}
                  disabled={!canUpdate}
                  onChange={(event) => setEditStatus(event.target.value)}
                >
                  {Array.from(
                    new Set([
                      order.status,
                      ...(order.allowed_transitions ?? []).filter(
                        (next) =>
                          canVerifyPayments ||
                          (next !== "cancelled" && next !== "refunded")
                      ),
                    ])
                  ).map((status) => (
                    <NativeSelectOption key={status} value={status}>
                      {t(status)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </FormField>

              <FormField label="Payment status" htmlFor="order-payment-readonly">
                <div
                  id="order-payment-readonly"
                  className="flex h-10 items-center justify-between rounded-lg border border-border bg-muted/30 px-3 text-sm"
                >
                  <StatusBadge status={order.payment_status} capitalize />
                  <span className="text-xs text-muted-foreground">
                    {t("Verified via payment actions")}
                  </span>
                </div>
              </FormField>

              {editStatus !== order.status &&
              (editStatus === "cancelled" || editStatus === "refunded") ? (
                <FormField
                  label="Status change reason"
                  htmlFor="order-status-reason"
                >
                  <Input
                    id="order-status-reason"
                    value={editStatusReason}
                    onChange={(event) =>
                      setEditStatusReason(event.target.value)
                    }
                    placeholder={t(
                      "Explain why this order is being cancelled or refunded..."
                    )}
                  />
                </FormField>
              ) : null}

              <FormField label="Notes" htmlFor="order-notes">
                <Textarea
                  id="order-notes"
                  rows={3}
                  value={editNotes}
                  disabled={!canUpdate}
                  onChange={(event) => setEditNotes(event.target.value)}
                  placeholder={t("Internal fulfillment notes...")}
                />
              </FormField>

              {canUpdate ? (
                <Button
                  type="button"
                  className="w-full"
                  disabled={saving}
                  onClick={() => void saveOrder()}
                >
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  {t("Save changes")}
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className="rounded-xl py-0 shadow-sm">
            <div className="border-b border-border bg-muted/40 px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                {t("Customer")}
              </h2>
            </div>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {getUserInitials(customerName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {customerName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {order.customer_email ?? order.customer?.email ?? "—"}
                  </p>
                </div>
              </div>
              <InfoCard
                label={t("Phone")}
                value={order.customer_phone ?? order.customer?.phone ?? "—"}
              />
            </CardContent>
          </Card>

          <AddressCard
            title={t("Shipping address")}
            address={order.shipping_address}
          />
          <AddressCard
            title={t("Billing address")}
            address={order.billing_address}
          />
        </div>
      </div>
    </div>
  );
}

function AddressCard({
  title,
  address,
}: {
  title: string;
  address: AdminOrder["shipping_address"];
}) {
  const t = useText();
  return (
    <Card className="rounded-xl py-0 shadow-sm">
      <div className="border-b border-border bg-muted/40 px-6 py-3.5">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <CardContent className="p-6 pt-4">
        {address ? (
          <div className="space-y-0.5 text-sm text-muted-foreground">
            {address.full_name ? (
              <p className="font-medium text-foreground">{address.full_name}</p>
            ) : null}
            {address.line1 ? <p>{address.line1}</p> : null}
            {address.line2 ? <p>{address.line2}</p> : null}
            <p>
              {[address.city, address.state, address.postal_code]
                .filter(Boolean)
                .join(", ")}
            </p>
            {address.country ? <p>{address.country}</p> : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("No address on file.")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
