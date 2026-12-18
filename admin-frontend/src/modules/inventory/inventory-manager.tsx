"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeftRight, History, Loader2, SlidersHorizontal } from "lucide-react";
import { formatDate } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import {
  adjustInventory,
  loadInventory,
  loadStockMovements,
} from "@/services/inventory";
import { useAuthStore } from "@/stores/auth-store";
import {
  DataPagination,
  escapeCsvCell,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusBadge,
  TableEmptyRow,
  TableLoadingRow,
  TableToolbar,
  triggerFileDownload,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { AdminInventoryItem, AdminStockMovement } from "@/modules/inventory/inventory.types";

function canAdjustInventory(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

export function InventoryManager() {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canAdjust = canAdjustInventory(roleSlugs);

  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [items, setItems] = useState<AdminInventoryItem[]>([]);
  const [movements, setMovements] = useState<AdminStockMovement[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [adjusting, setAdjusting] = useState<AdminInventoryItem | null>(null);
  const [adjType, setAdjType] = useState<"stock_in" | "stock_out" | "adjustment">(
    "stock_in"
  );
  const [adjQuantity, setAdjQuantity] = useState("1");
  const [adjThreshold, setAdjThreshold] = useState("5");
  const [adjReason, setAdjReason] = useState("");
  const [adjBusy, setAdjBusy] = useState(false);
  const [adjError, setAdjError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const fetchCurrentTab = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      if (tab === "stock") {
        const params = new URLSearchParams({
          page: String(page),
          per_page: String(perPage),
        });
        if (search) params.set("search", search);
        if (stockFilter) params.set("stock_status", stockFilter);

        const data = await loadInventory(params);
        if (requestId !== requestIdRef.current) return;
        setItems(data.items);
        setMeta(data.meta);
      } else {
        const params = new URLSearchParams({
          page: String(page),
          per_page: String(perPage),
        });
        const data = await loadStockMovements(params);
        if (requestId !== requestIdRef.current) return;
        setMovements(data.items);
        setMeta(data.meta);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        err instanceof Error ? err.message : "Unable to load inventory."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [tab, page, perPage, search, stockFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchCurrentTab();
    });
    return () => {
      active = false;
    };
  }, [fetchCurrentTab]);

  function openAdjust(item: AdminInventoryItem) {
    setAdjusting(item);
    setAdjType("stock_in");
    setAdjQuantity("5");
    setAdjThreshold(String(item.low_stock_threshold));
    setAdjReason("");
    setAdjError(null);
  }

  async function handleAdjustSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjusting || !canAdjust || adjBusy) return;
    if (!adjReason.trim() || adjReason.trim().length < 3) {
      setAdjError(t("Please provide an adjustment reason (min 3 chars)."));
      return;
    }

    setAdjBusy(true);
    setAdjError(null);
    setNotice(null);

    try {
      await adjustInventory(adjusting.id, {
        type: adjType,
        quantity: Math.max(0, Number.parseInt(adjQuantity || "0", 10) || 0),
        low_stock_threshold: Math.max(
          0,
          Number.parseInt(adjThreshold || "5", 10) || 0
        ),
        reason: adjReason.trim(),
      });
      setAdjusting(null);
      setNotice(t("Inventory updated successfully."));
      await fetchCurrentTab();
    } catch (err) {
      setAdjError(
        err instanceof Error ? err.message : "Unable to adjust inventory."
      );
    } finally {
      setAdjBusy(false);
    }
  }

  function exportInventory(format: "csv" | "json") {
    if (tab === "stock") {
      if (items.length === 0) return;
      if (format === "json") {
        triggerFileDownload(
          JSON.stringify(items, null, 2),
          "application/json;charset=utf-8",
          "inventory.json"
        );
      } else {
        const headers = ["Product", "Variant", "SKU", "On Hand", "Available", "Threshold", "Status"];
        const rows = items.map((item) =>
          [
            item.product?.name ?? `#${item.product_id}`,
            item.variant?.name ?? "Base product",
            item.variant?.sku ?? item.product?.sku ?? "",
            item.quantity,
            item.available_quantity,
            item.low_stock_threshold,
            item.stock_status,
          ]
            .map(escapeCsvCell)
            .join(",")
        );
        triggerFileDownload(
          [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
          "text/csv;charset=utf-8",
          "inventory.csv"
        );
      }
    } else {
      if (movements.length === 0) return;
      if (format === "json") {
        triggerFileDownload(
          JSON.stringify(movements, null, 2),
          "application/json;charset=utf-8",
          "stock-movements.json"
        );
      } else {
        const headers = ["Date", "Product", "Type", "Before", "After", "Delta", "Reason", "Admin"];
        const rows = movements.map((mv) =>
          [
            mv.created_at ?? "",
            mv.product?.name ?? `#${mv.product_id}`,
            mv.type,
            mv.quantity_before,
            mv.quantity_after,
            mv.quantity_delta,
            mv.reason ?? "",
            mv.actor?.name ?? "System",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
        triggerFileDownload(
          [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
          "text/csv;charset=utf-8",
          "stock-movements.csv"
        );
      }
    }
    setNotice("Exported inventory.");
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Inventory")}
        description={t(
          "Monitor live variant & product stock levels, low-stock alerts, and audit movements."
        )}
        actions={
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={tab === "stock" ? "default" : "outline"}
              onClick={() => {
                setPage(1);
                setTab("stock");
              }}
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              {t("Stock Overview")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === "history" ? "default" : "outline"}
              onClick={() => {
                setPage(1);
                setTab("history");
              }}
            >
              <History className="size-4" aria-hidden="true" />
              {t("Stock History")}
            </Button>
          </div>
        }
      />

      {tab === "stock" ? (
        <SegmentedFilterTabs
          ariaLabel={t("All stock statuses")}
          value={stockFilter}
          options={[
            { value: "", label: t("All") },
            { value: "in_stock", label: t("In Stock") },
            { value: "low_stock", label: t("Low Stock") },
            { value: "out_of_stock", label: t("Out of Stock") },
          ]}
          onChange={(next) => {
            setPage(1);
            setStockFilter(next);
          }}
        />
      ) : null}

      <div className="space-y-4">
        <TableToolbar
          searchValue={tab === "stock" ? searchInput : undefined}
          onSearchChange={tab === "stock" ? setSearchInput : undefined}
          searchPlaceholder={t("Search product name or SKU...")}
          onExportCsv={() => exportInventory("csv")}
          onExportJson={() => exportInventory("json")}
          exportDisabled={tab === "stock" ? items.length === 0 : movements.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert message={error} variant="destructive" />

        <div
          role="region"
          aria-label={t("Inventory")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {tab === "stock" ? (
            <Table>
              <caption className="sr-only">{t("Inventory")}</caption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Product / Variant")}</TableHead>
                  <TableHead>{t("SKU")}</TableHead>
                  <TableHead className="text-end">{t("On Hand")}</TableHead>
                  <TableHead className="text-end">{t("Available")}</TableHead>
                  <TableHead className="text-end">{t("Threshold")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="text-end">{t("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableLoadingRow
                    colSpan={7}
                    message={t("Loading inventory...")}
                  />
                ) : items.length === 0 ? (
                  <TableEmptyRow
                    colSpan={7}
                    message={t("No inventory records found.")}
                  />
                ) : (
                  items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">
                          {item.product?.name ?? `#${item.product_id}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.variant?.name ?? t("Base product")}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.variant?.sku ?? item.product?.sku ?? "—"}
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {item.available_quantity}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {item.low_stock_threshold}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={item.stock_status}
                          label={
                            item.stock_status === "out_of_stock"
                              ? t("Out of Stock")
                              : item.stock_status === "low_stock"
                                ? t("Low Stock")
                                : t("In Stock")
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          {canAdjust ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openAdjust(item)}
                            >
                              <SlidersHorizontal
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {t("Adjust stock")}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <caption className="sr-only">{t("Stock History")}</caption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Date")}</TableHead>
                  <TableHead>{t("Product / Variant")}</TableHead>
                  <TableHead>{t("Type")}</TableHead>
                  <TableHead>{t("Change")}</TableHead>
                  <TableHead>{t("Reason")}</TableHead>
                  <TableHead>{t("Admin")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableLoadingRow
                    colSpan={6}
                    message={t("Loading stock movements...")}
                  />
                ) : movements.length === 0 ? (
                  <TableEmptyRow
                    colSpan={6}
                    message={t("No stock movements recorded yet.")}
                  />
                ) : (
                  movements.map((mv) => (
                    <TableRow key={mv.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {mv.created_at
                          ? formatDate(mv.created_at, language, {
                              includeTime: true,
                            })
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">
                          {mv.product?.name ?? `#${mv.product_id}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {mv.variant?.name ?? mv.product?.sku ?? ""}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{mv.type}</TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {mv.quantity_before} → {mv.quantity_after}{" "}
                        <span
                          className={
                            mv.quantity_delta >= 0
                              ? "text-success"
                              : "text-destructive"
                          }
                        >
                          ({mv.quantity_delta >= 0 ? "+" : ""}
                          {mv.quantity_delta})
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {mv.reason ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {mv.actor?.name ?? t("System")}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {tab === "stock"
                ? t("Loading inventory...")
                : t("Loading stock movements...")}
            </div>
          ) : tab === "stock" ? (
            items.length === 0 ? (
              <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
                {t("No inventory records found.")}
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="space-y-3 rounded-lg border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {item.product?.name ?? `#${item.product_id}`}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {item.variant?.sku ?? item.product?.sku ?? "—"}
                      </p>
                    </div>
                    <StatusBadge
                      status={item.stock_status}
                      label={
                        item.stock_status === "out_of_stock"
                          ? t("Out of Stock")
                          : item.stock_status === "low_stock"
                            ? t("Low Stock")
                            : t("In Stock")
                      }
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("On Hand")}
                      </p>
                      <p className="font-semibold tabular-nums">
                        {item.quantity}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Available")}
                      </p>
                      <p className="font-medium tabular-nums">
                        {item.available_quantity}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Threshold")}
                      </p>
                      <p className="font-medium tabular-nums">
                        {item.low_stock_threshold}
                      </p>
                    </div>
                  </div>
                  {canAdjust ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => openAdjust(item)}
                    >
                      <SlidersHorizontal
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      {t("Adjust stock")}
                    </Button>
                  ) : null}
                </div>
              ))
            )
          ) : movements.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No stock movements recorded yet.")}
            </div>
          ) : (
            movements.map((mv) => (
              <div
                key={mv.id}
                className="space-y-2 rounded-lg border bg-card p-4 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-foreground">
                    {mv.product?.name ?? `#${mv.product_id}`}
                  </p>
                  <span className="font-mono text-xs text-muted-foreground">
                    {mv.type}
                  </span>
                </div>
                <p className="font-semibold tabular-nums">
                  {mv.quantity_before} → {mv.quantity_after}{" "}
                  <span
                    className={
                      mv.quantity_delta >= 0
                        ? "text-success"
                        : "text-destructive"
                    }
                  >
                    ({mv.quantity_delta >= 0 ? "+" : ""}
                    {mv.quantity_delta})
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {mv.reason ?? "—"} · {mv.actor?.name ?? t("System")}
                </p>
              </div>
            ))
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

      <Dialog
        open={Boolean(adjusting)}
        onOpenChange={(open) => {
          if (!open && !adjBusy) setAdjusting(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Adjust stock")}</DialogTitle>
            <DialogDescription>
              {adjusting
                ? `${adjusting.product?.name ?? ""} ${adjusting.variant?.name ? `· ${adjusting.variant.name}` : ""} (${t("Current")}: ${adjusting.quantity})`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <NoticeAlert message={adjError} variant="destructive" />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Adjustment type" htmlFor="inv-type">
                <NativeSelect
                  id="inv-type"
                  value={adjType}
                  onChange={(event) => {
                    const next = event.target.value;
                    setAdjType(
                      next === "stock_out" || next === "adjustment"
                        ? next
                        : "stock_in"
                    );
                  }}
                >
                  <NativeSelectOption value="stock_in">
                    {t("Stock In (+)")}
                  </NativeSelectOption>
                  <NativeSelectOption value="stock_out">
                    {t("Stock Out (-)")}
                  </NativeSelectOption>
                  <NativeSelectOption value="adjustment">
                    {t("Set Exact Stock (=)")}
                  </NativeSelectOption>
                </NativeSelect>
              </FormField>

              <FormField
                label={
                  adjType === "adjustment" ? "New stock quantity" : "Quantity"
                }
                htmlFor="inv-qty"
              >
                <Input
                  id="inv-qty"
                  type="number"
                  min={adjType === "adjustment" ? 0 : 1}
                  required
                  value={adjQuantity}
                  onChange={(event) => setAdjQuantity(event.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Low stock threshold" htmlFor="inv-threshold">
              <Input
                id="inv-threshold"
                type="number"
                min={0}
                value={adjThreshold}
                onChange={(event) => setAdjThreshold(event.target.value)}
              />
            </FormField>

            <FormField label="Adjustment reason" htmlFor="inv-reason">
              <Textarea
                id="inv-reason"
                rows={3}
                required
                value={adjReason}
                onChange={(event) => setAdjReason(event.target.value)}
                placeholder={t(
                  "Restock shipment, physical count correction, damaged item..."
                )}
              />
            </FormField>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdjusting(null)}
                disabled={adjBusy}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={adjBusy}>
                {adjBusy ? t("Saving...") : t("Apply adjustment")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
