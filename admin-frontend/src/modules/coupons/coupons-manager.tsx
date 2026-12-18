"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { deleteCoupon, loadCoupons, saveCoupon } from "@/services/coupons";
import { useAuthStore } from "@/stores/auth-store";
import {
  ConfirmDialog,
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
import { Checkbox } from "@/components/ui/checkbox";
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
import type { AdminCoupon } from "@/modules/coupons/coupons.types";

function canManageCoupons(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export function CouponsManager() {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canManage = canManageCoupons(roleSlugs);

  const [items, setItems] = useState<AdminCoupon[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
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

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCoupon | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("10");
  const [minOrder, setMinOrder] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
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

  const fetchCoupons = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);

    try {
      const data = await loadCoupons(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load coupons.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, statusFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchCoupons();
    });
    return () => {
      active = false;
    };
  }, [fetchCoupons]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setCode("");
    setName("");
    setType("percent");
    setValue("10");
    setMinOrder("");
    setMaxDiscount("");
    setUsageLimit("");
    setPerUserLimit("1");
    setStartsAt("");
    setEndsAt("");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(coupon: AdminCoupon) {
    setEditing(coupon);
    setFormError(null);
    setCode(coupon.code);
    setName(coupon.name);
    setType(coupon.type === "fixed" ? "fixed" : "percent");
    setValue(String(coupon.value));
    setMinOrder(
      coupon.min_order_amount !== null ? String(coupon.min_order_amount) : ""
    );
    setMaxDiscount(
      coupon.max_discount_amount !== null
        ? String(coupon.max_discount_amount)
        : ""
    );
    setUsageLimit(
      coupon.usage_limit !== null ? String(coupon.usage_limit) : ""
    );
    setPerUserLimit(
      coupon.per_user_limit !== null ? String(coupon.per_user_limit) : ""
    );
    setStartsAt(toDatetimeLocalValue(coupon.starts_at));
    setEndsAt(toDatetimeLocalValue(coupon.ends_at));
    setIsActive(coupon.is_active);
    setDialogOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || saving) return;

    setSaving(true);
    setFormError(null);
    setNotice(null);

    try {
      await saveCoupon(editing?.id ?? null, {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        type,
        value: Number(value),
        min_order_amount: minOrder.trim() ? Number(minOrder) : null,
        max_discount_amount: maxDiscount.trim() ? Number(maxDiscount) : null,
        usage_limit: usageLimit.trim() ? Number(usageLimit) : null,
        per_user_limit: perUserLimit.trim() ? Number(perUserLimit) : null,
        is_active: isActive,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      });
      setDialogOpen(false);
      setNotice(editing ? t("Coupon updated.") : t("Coupon created."));
      await fetchCoupons();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save coupon."
      );
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || !canManage || deleteBusy) return;
    setDeleteBusy(true);
    setError(null);
    setNotice(null);
    try {
      await deleteCoupon(deleting.id);
      setDeleting(null);
      setNotice(t("Coupon deleted."));
      await fetchCoupons();
    } catch (err) {
      setDeleting(null);
      setError(
        err instanceof Error ? err.message : "Unable to delete coupon."
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  function exportCoupons(format: "csv" | "json") {
    if (items.length === 0) return;
    if (format === "json") {
      triggerFileDownload(
        JSON.stringify(items, null, 2),
        "application/json;charset=utf-8",
        "coupons.json"
      );
    } else {
      const headers = ["Code", "Name", "Type", "Value", "Usage", "Status", "Ends At"];
      const rows = items.map((coupon) =>
        [
          coupon.code,
          coupon.name,
          coupon.type,
          coupon.value,
          coupon.usage_count,
          coupon.status_label,
          coupon.ends_at ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "coupons.csv"
      );
    }
    setNotice("Exported coupons.");
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Coupons")}
        description={t(
          "Create promo codes, discount rules, and track checkout redemption limits."
        )}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              {t("Add coupon")}
            </Button>
          ) : null
        }
      />

      <SegmentedFilterTabs
        ariaLabel={t("All status")}
        value={statusFilter}
        options={[
          { value: "", label: t("All") },
          { value: "active", label: t("Active") },
          { value: "inactive", label: t("Inactive") },
          { value: "expired", label: t("Expired") },
          { value: "upcoming", label: t("Upcoming") },
        ]}
        onChange={(next) => {
          setPage(1);
          setStatusFilter(next);
        }}
      />

      <div className="space-y-4">
        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search coupon code or name...")}
          onExportCsv={() => exportCoupons("csv")}
          onExportJson={() => exportCoupons("json")}
          exportDisabled={items.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert message={error} variant="destructive" />

        <div
          role="region"
          aria-label={t("Coupons")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Coupons")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("Code")}</TableHead>
                <TableHead>{t("Discount")}</TableHead>
                <TableHead className="text-end">{t("Min order")}</TableHead>
                <TableHead className="text-end">{t("Usage")}</TableHead>
                <TableHead>{t("Schedule")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                {canManage ? (
                  <TableHead className="text-end">{t("Actions")}</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow
                  colSpan={canManage ? 7 : 6}
                  message={t("Loading coupons...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={canManage ? 7 : 6}
                  message={t("No coupons found.")}
                />
              ) : (
                items.map((coupon) => (
                  <TableRow key={coupon.id}>
                    <TableCell>
                      <p className="font-mono text-sm font-semibold text-foreground">
                        {coupon.code}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {coupon.name}
                      </p>
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      {coupon.type === "percent"
                        ? `${coupon.value}%`
                        : formatMoney(coupon.value)}
                      {coupon.max_discount_amount ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {t("Max")}: {formatMoney(coupon.max_discount_amount)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-end text-muted-foreground tabular-nums">
                      {coupon.min_order_amount !== null
                        ? formatMoney(coupon.min_order_amount)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {coupon.usage_count}
                      {coupon.usage_limit ? ` / ${coupon.usage_limit}` : " / ∞"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {coupon.ends_at
                        ? formatDate(coupon.ends_at, language, {
                            includeTime: false,
                          })
                        : t("No expiry")}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={coupon.status_label} capitalize />
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="outline"
                            onClick={() => openEdit(coupon)}
                            aria-label={`${t("Edit")} ${coupon.code}`}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="destructive"
                            onClick={() => setDeleting(coupon)}
                            aria-label={`${t("Delete")} ${coupon.code}`}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading coupons...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No coupons found.")}
            </div>
          ) : (
            items.map((coupon) => (
              <div
                key={coupon.id}
                className="space-y-3 rounded-lg border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold text-foreground">
                      {coupon.code}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {coupon.name}
                    </p>
                  </div>
                  {canManage ? (
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="outline"
                        onClick={() => openEdit(coupon)}
                        aria-label={`${t("Edit")} ${coupon.code}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="destructive"
                        onClick={() => setDeleting(coupon)}
                        aria-label={`${t("Delete")} ${coupon.code}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Discount")}
                    </p>
                    <p className="font-semibold">
                      {coupon.type === "percent"
                        ? `${coupon.value}%`
                        : formatMoney(coupon.value)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Status")}
                    </p>
                    <div className="mt-0.5">
                      <StatusBadge status={coupon.status_label} capitalize />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Usage")}
                    </p>
                    <p className="tabular-nums">
                      {coupon.usage_count}
                      {coupon.usage_limit ? ` / ${coupon.usage_limit}` : " / ∞"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Schedule")}
                    </p>
                    <p className="text-xs">
                      {coupon.ends_at
                        ? formatDate(coupon.ends_at, language, {
                            includeTime: false,
                          })
                        : t("No expiry")}
                    </p>
                  </div>
                </div>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("Edit coupon") : t("Create coupon")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "Changes only affect future checkouts; historical orders keep their saved totals."
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <NoticeAlert message={formError} variant="destructive" />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Coupon code" htmlFor="coupon-code">
                <Input
                  id="coupon-code"
                  required
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.toUpperCase())
                  }
                  placeholder="BEAUTY10"
                />
              </FormField>
              <FormField label="Name" htmlFor="coupon-name">
                <Input
                  id="coupon-name"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Discount type" htmlFor="coupon-type">
                <NativeSelect
                  id="coupon-type"
                  value={type}
                  onChange={(event) =>
                    setType(
                      event.target.value === "fixed" ? "fixed" : "percent"
                    )
                  }
                >
                  <NativeSelectOption value="percent">
                    {t("Percentage (%)")}
                  </NativeSelectOption>
                  <NativeSelectOption value="fixed">
                    {t("Fixed amount (USD)")}
                  </NativeSelectOption>
                </NativeSelect>
              </FormField>
              <FormField label="Discount value" htmlFor="coupon-value">
                <Input
                  id="coupon-value"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Minimum order (USD)" htmlFor="coupon-min">
                <Input
                  id="coupon-min"
                  type="number"
                  step="0.01"
                  min="0"
                  value={minOrder}
                  onChange={(event) => setMinOrder(event.target.value)}
                />
              </FormField>
              <FormField label="Maximum discount (USD)" htmlFor="coupon-max">
                <Input
                  id="coupon-max"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={maxDiscount}
                  onChange={(event) => setMaxDiscount(event.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Total usage limit" htmlFor="coupon-limit">
                <Input
                  id="coupon-limit"
                  type="number"
                  min="1"
                  value={usageLimit}
                  onChange={(event) => setUsageLimit(event.target.value)}
                />
              </FormField>
              <FormField label="Per-customer limit" htmlFor="coupon-per-user">
                <Input
                  id="coupon-per-user"
                  type="number"
                  min="1"
                  value={perUserLimit}
                  onChange={(event) => setPerUserLimit(event.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Starts at" htmlFor="coupon-starts">
                <Input
                  id="coupon-starts"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(event) => setStartsAt(event.target.value)}
                />
              </FormField>
              <FormField label="Expires at" htmlFor="coupon-ends">
                <Input
                  id="coupon-ends"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(event) => setEndsAt(event.target.value)}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
              />
              {t("Active coupon")}
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t("Saving...") : t("Save changes")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t("Delete coupon")}
        description={
          deleting
            ? `${t("Delete")} "${deleting.code}"? ${t("Coupons already used on orders cannot be deleted.")}`
            : ""
        }
        confirmLabel={t("Delete")}
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
