"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, Loader2 } from "lucide-react";
import { loadOrders, updateOrder } from "@/services/orders";
import { formatDate, formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { getUserInitials } from "@/config/navigation";
import { useAuthStore } from "@/stores/auth-store";
import {
  DataPagination,
  escapeCsvCell,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  SortableTableHead,
  StatusBadge,
  TableActionButton,
  TableEmptyRow,
  TableLoadingRow,
  TableRowActions,
  TableToolbar,
  triggerFileDownload,
  type ColumnToggleOption,
  type SortDirection,
} from "@/components/shared";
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
import { canUpdateOrders } from "@/modules/orders/orders.permissions";
import type { AdminOrder } from "@/modules/orders/orders.types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/modules/orders/orders.types";

type OrderSortKey =
  | "order_number"
  | "customer_name"
  | "placed_at"
  | "items_count"
  | "grand_total"
  | "status"
  | "payment_status";
type OrderColumnKey =
  | "customer"
  | "placed"
  | "items"
  | "total"
  | "status"
  | "payment";

const ORDER_COLUMN_OPTIONS: Array<ColumnToggleOption<OrderColumnKey>> = [
  { key: "customer", label: "Customer" },
  { key: "placed", label: "Placed" },
  { key: "items", label: "Items" },
  { key: "total", label: "Total" },
  { key: "status", label: "Status" },
  { key: "payment", label: "Payment" },
];

export function OrdersManager() {
  const t = useText();
  const language = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canUpdate = canUpdateOrders(roleSlugs);

  const [items, setItems] = useState<AdminOrder[]>([]);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [search, setSearch] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<OrderSortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [visibleColumns, setVisibleColumns] = useState<
    Record<OrderColumnKey, boolean>
  >({
    customer: true,
    placed: true,
    items: true,
    total: true,
    status: true,
    payment: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const requestIdRef = useRef(0);

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setSearch(urlSearch);
    setPage(1);
  }

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const fetchOrders = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    if (paymentFilter) params.set("payment_status", paymentFilter);
    if (dateFrom) params.set("date_from", dateFrom);
    if (dateTo) params.set("date_to", dateTo);
    if (sortBy) {
      params.set("sort_by", sortBy);
      params.set("sort_dir", sortDir);
    }

    try {
      const data = await loadOrders(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
      setLiveStatus(`${data.meta.total} ${t("results")}`);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load orders.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    page,
    perPage,
    search,
    statusFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
    t,
  ]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchOrders();
    });
    return () => {
      active = false;
    };
  }, [fetchOrders]);

  async function handleQuickConfirm(order: AdminOrder) {
    if (!canUpdate || confirmingId === order.id) return;
    setConfirmingId(order.id);
    setError(null);
    setNotice(null);

    try {
      const updated = await updateOrder(order.id, {
        status: "confirmed",
        notes: order.notes ?? null,
      });
      setItems((prev) =>
        prev
          .map((entry) => (entry.id === updated.id ? updated : entry))
          .filter((entry) =>
            statusFilter ? entry.status === statusFilter : true
          )
      );
      setNotice(`${order.order_number}: ${t("Order confirmed.")}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update order.");
    } finally {
      setConfirmingId(null);
    }
  }

  function handleSort(column: OrderSortKey) {
    const nextDir: SortDirection =
      sortBy === column && sortDir === "asc" ? "desc" : "asc";
    setSortBy(column);
    setSortDir(nextDir);
    setPage(1);
  }

  function exportOrders(format: "csv" | "json") {
    if (items.length === 0) return;

    if (format === "json") {
      const payload = items.map((order) => ({
        id: order.id,
        order_number: order.order_number,
        customer_name: order.customer?.name ?? "Guest",
        customer_email: order.customer_email ?? order.customer?.email ?? null,
        placed_at: order.placed_at ?? order.created_at,
        items_count: order.items_count ?? 0,
        grand_total: order.grand_total,
        currency: order.currency,
        status: order.status,
        payment_status: order.payment_status,
      }));
      triggerFileDownload(
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8",
        "orders.json"
      );
    } else {
      const headers = [
        "Order #",
        "Customer",
        "Email",
        "Placed",
        "Items",
        "Total",
        "Currency",
        "Status",
        "Payment Status",
      ];
      const rows = items.map((order) =>
        [
          order.order_number,
          order.customer?.name ?? "Guest",
          order.customer_email ?? order.customer?.email ?? "",
          order.placed_at ?? order.created_at,
          order.items_count ?? 0,
          order.grand_total,
          order.currency,
          order.status,
          order.payment_status,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "orders.csv"
      );
    }
    setNotice("Exported orders.");
  }

  const visibleColCount =
    2 +
    (visibleColumns.customer ? 1 : 0) +
    (visibleColumns.placed ? 1 : 0) +
    (visibleColumns.items ? 1 : 0) +
    (visibleColumns.total ? 1 : 0) +
    (visibleColumns.status ? 1 : 0) +
    (visibleColumns.payment ? 1 : 0);

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Orders")}
        description={t(
          "Track customer orders, update fulfillment status, and review payments."
        )}
      />

      <SegmentedFilterTabs
        ariaLabel={t("Status")}
        value={statusFilter}
        options={[
          { value: "", label: t("All") },
          ...ORDER_STATUSES.map((status) => ({
            value: status,
            label: t(status),
          })),
        ]}
        onChange={(next) => {
          setPage(1);
          setStatusFilter(next);
        }}
      />

      <div className="space-y-4">
        <div
          data-slot="live-region"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {liveStatus}
        </div>

        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search order #, email, phone, customer...")}
          extraFilters={
            <>
              <NativeSelect
                size="sm"
                aria-label={t("All payments")}
                value={paymentFilter}
                onChange={(event) => {
                  setPage(1);
                  setPaymentFilter(event.target.value);
                }}
                className="w-auto max-w-[170px]"
              >
                <NativeSelectOption value="">
                  {t("All payments")}
                </NativeSelectOption>
                {PAYMENT_STATUSES.map((status) => (
                  <NativeSelectOption key={status} value={status}>
                    {t(status)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Input
                type="date"
                aria-label={t("Date from")}
                value={dateFrom}
                onChange={(event) => {
                  setPage(1);
                  setDateFrom(event.target.value);
                }}
                className="h-8 w-auto rounded-md text-xs sm:text-sm"
              />
              <Input
                type="date"
                aria-label={t("Date to")}
                value={dateTo}
                onChange={(event) => {
                  setPage(1);
                  setDateTo(event.target.value);
                }}
                className="h-8 w-auto rounded-md text-xs sm:text-sm"
              />
            </>
          }
          columns={ORDER_COLUMN_OPTIONS.map((col) => ({
            key: col.key,
            label: t(col.label),
          }))}
          visibleColumns={visibleColumns}
          onToggleColumn={(key, checked) =>
            setVisibleColumns((prev) => ({ ...prev, [key]: checked }))
          }
          onExportCsv={() => exportOrders("csv")}
          onExportJson={() => exportOrders("json")}
          exportDisabled={items.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert
          message={error}
          variant="destructive"
          onRetry={() => void fetchOrders()}
        />

        <div
          role="region"
          aria-label={t("Orders")}
          tabIndex={0}
          className="hidden rounded-md border bg-card md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Orders")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortableTableHead
                  column="order_number"
                  label={t("Order")}
                  activeSort={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                {visibleColumns.customer ? (
                  <SortableTableHead
                    column="customer_name"
                    label={t("Customer")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.placed ? (
                  <SortableTableHead
                    column="placed_at"
                    label={t("Placed")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.items ? (
                  <SortableTableHead
                    column="items_count"
                    label={t("Items")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.status ? (
                  <SortableTableHead
                    column="status"
                    label={t("Status")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.payment ? (
                  <SortableTableHead
                    column="payment_status"
                    label={t("Payment")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.total ? (
                  <SortableTableHead
                    column="grand_total"
                    label={t("Total")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
                <TableHead className="text-end">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow
                  colSpan={visibleColCount}
                  message={t("Loading orders...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={visibleColCount}
                  message={t("No orders found.")}
                />
              ) : (
                items.map((order) => {
                  const customerName = order.customer?.name ?? t("Guest");
                  const detailHref = `/orders/${order.id}`;
                  const showConfirm = canUpdate && order.status === "pending";
                  const isConfirming = confirmingId === order.id;

                  return (
                    <TableRow
                      key={order.id}
                      onClick={() => router.push(detailHref)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <Link
                          href={detailHref}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-block rounded-xs font-mono text-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {order.order_number}
                        </Link>
                      </TableCell>
                      {visibleColumns.customer ? (
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                              {getUserInitials(customerName)}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {customerName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {order.customer_email ??
                                  order.customer?.email ??
                                  "—"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                      ) : null}
                      {visibleColumns.placed ? (
                        <TableCell>
                          <time dateTime={order.placed_at ?? order.created_at}>
                            {formatDate(
                              order.placed_at ?? order.created_at,
                              language
                            )}
                          </time>
                        </TableCell>
                      ) : null}
                      {visibleColumns.items ? (
                        <TableCell className="text-end tabular-nums">
                          {order.items_count ?? 0}
                        </TableCell>
                      ) : null}
                      {visibleColumns.status ? (
                        <TableCell>
                          <StatusBadge status={order.status} capitalize />
                        </TableCell>
                      ) : null}
                      {visibleColumns.payment ? (
                        <TableCell>
                          <StatusBadge
                            status={order.payment_status}
                            capitalize
                          />
                        </TableCell>
                      ) : null}
                      {visibleColumns.total ? (
                        <TableCell className="text-end tabular-nums">
                          <span className="font-semibold">
                            {formatMoney(order.grand_total, order.currency)}
                          </span>
                        </TableCell>
                      ) : null}
                      <TableCell onClick={(event) => event.stopPropagation()}>
                        <TableRowActions>
                          {showConfirm ? (
                            <TableActionButton
                              variant="success"
                              disabled={isConfirming}
                              label={`${t("Confirm order")} ${order.order_number}`}
                              onClick={() => void handleQuickConfirm(order)}
                              icon={
                                isConfirming ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <CheckCircle2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )
                              }
                            />
                          ) : null}
                          <TableActionButton
                            variant="outline"
                            href={detailHref}
                            label={`${t("View order")} ${order.order_number}`}
                            icon={<Eye className="size-3.5" aria-hidden="true" />}
                          />
                        </TableRowActions>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading orders...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No orders found.")}
            </div>
          ) : (
            items.map((order) => {
              const detailHref = `/orders/${order.id}`;
              const showConfirm = canUpdate && order.status === "pending";
              const isConfirming = confirmingId === order.id;

              return (
                <div
                  key={order.id}
                  onClick={() => router.push(detailHref)}
                  className="cursor-pointer space-y-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <Link
                        href={detailHref}
                        onClick={(event) => event.stopPropagation()}
                        className="font-mono text-sm font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {order.order_number}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {order.customer?.name ?? t("Guest")} ·{" "}
                        {order.customer_email ?? order.customer?.email ?? "—"}
                      </p>
                    </div>
                    <StatusBadge status={order.status} capitalize />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Placed")}
                      </p>
                      <p className="mt-0.5 font-medium">
                        {formatDate(
                          order.placed_at ?? order.created_at,
                          language
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Payment")}
                      </p>
                      <div className="mt-0.5">
                        <StatusBadge
                          status={order.payment_status}
                          capitalize
                        />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Items")}
                      </p>
                      <p className="mt-0.5 font-medium tabular-nums">
                        {order.items_count ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Total")}
                      </p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatMoney(order.grand_total, order.currency)}
                      </p>
                    </div>
                  </div>
                  <TableRowActions
                    className="border-t border-border/60 pt-2.5"
                  >
                    <div
                      onClick={(event) => event.stopPropagation()}
                      className="flex items-center gap-1"
                    >
                      {showConfirm ? (
                        <TableActionButton
                          variant="success"
                          disabled={isConfirming}
                          label={`${t("Confirm order")} ${order.order_number}`}
                          onClick={() => void handleQuickConfirm(order)}
                          icon={
                            isConfirming ? (
                              <Loader2
                                className="size-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <CheckCircle2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            )
                          }
                        />
                      ) : null}
                      <TableActionButton
                        variant="outline"
                        href={detailHref}
                        label={`${t("View order")} ${order.order_number}`}
                        icon={<Eye className="size-3.5" aria-hidden="true" />}
                      />
                    </div>
                  </TableRowActions>
                </div>
              );
            })
          )}
        </div>

        <DataPagination
          currentPage={meta.current_page}
          lastPage={meta.last_page}
          perPage={perPage}
          total={meta.total}
          loading={loading}
          onPageChange={setPage}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
