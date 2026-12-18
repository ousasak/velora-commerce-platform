"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiRequestError } from "@/lib/api";
import {
  loadCustomer,
  loadCustomers,
  updateCustomer,
} from "@/services/customers";
import { formatDate, formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { getUserInitials } from "@/config/navigation";
import { useAuthStore } from "@/stores/auth-store";
import {
  DataPagination,
  escapeCsvCell,
  FormField,
  InfoCard,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  SortableTableHead,
  StatusBadge,
  TableEmptyRow,
  TableLoadingRow,
  TableToolbar,
  triggerFileDownload,
  type ColumnToggleOption,
  type SortDirection,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminCustomer } from "@/modules/customers/customers.types";
import { cn } from "cn";

type StatusFilter = "all" | "active" | "inactive";
type SortKey = "name" | "is_active" | "created_at" | "orders_count" | "total_spent";
type ToggleableColumn = "status" | "joined" | "orders" | "totalSpent" | "phone" | "addresses";

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const COLUMN_OPTIONS: Array<ColumnToggleOption<ToggleableColumn>> = [
  { key: "status", label: "Status" },
  { key: "joined", label: "Joined" },
  { key: "orders", label: "Orders" },
  { key: "totalSpent", label: "Total Spent" },
  { key: "phone", label: "Phone" },
  { key: "addresses", label: "Addresses" },
];

function canUpdateCustomers(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

export function CustomersManager() {
  const t = useText();
  const language = useLanguage();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canUpdate = canUpdateCustomers(roleSlugs);

  const [items, setItems] = useState<AdminCustomer[]>([]);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [search, setSearch] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey | null>(null);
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
    Record<ToggleableColumn, boolean>
  >({
    status: true,
    joined: true,
    orders: true,
    totalSpent: true,
    phone: false,
    addresses: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [selected, setSelected] = useState<AdminCustomer | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});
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

  const fetchCustomers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (statusFilter === "active") params.set("is_active", "1");
    if (statusFilter === "inactive") params.set("is_active", "0");
    if (sortBy) {
      params.set("sort_by", sortBy);
      params.set("sort_dir", sortDir);
    }

    try {
      const data = await loadCustomers(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
      setLiveStatus(`${data.meta.total} ${t("results")}`);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load customers.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, statusFilter, sortBy, sortDir, t]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchCustomers();
    });
    return () => {
      active = false;
    };
  }, [fetchCustomers]);

  function handleSort(column: SortKey) {
    const labelMap: Record<SortKey, string> = {
      name: "Customer",
      is_active: "Status",
      created_at: "Joined",
      orders_count: "Orders",
      total_spent: "Total Spent",
    };
    const nextDir: SortDirection =
      sortBy === column && sortDir === "asc" ? "desc" : "asc";
    setSortBy(column);
    setSortDir(nextDir);
    setPage(1);
    setLiveStatus(
      `${t("Sorted by")} ${t(labelMap[column])}, ${t(nextDir === "asc" ? "ascending" : "descending")}`
    );
  }

  function exportCustomers(format: "csv" | "json") {
    if (items.length === 0) return;

    if (format === "json") {
      const payload = items.map((customer) => ({
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        status: customer.is_active ? "active" : "inactive",
        joined: customer.created_at,
        orders_count: customer.orders_count ?? 0,
        addresses_count: customer.addresses_count ?? 0,
        total_spent: customer.total_spent ?? 0,
      }));
      triggerFileDownload(
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8",
        "customers.json"
      );
    } else {
      const headers = [
        "ID",
        "Name",
        "Email",
        "Phone",
        "Status",
        "Joined",
        "Orders",
        "Addresses",
        "Total Spent (USD)",
      ];
      const rows = items.map((customer) =>
        [
          customer.id,
          customer.name,
          customer.email,
          customer.phone ?? "",
          customer.is_active ? "active" : "inactive",
          customer.created_at,
          customer.orders_count ?? 0,
          customer.addresses_count ?? 0,
          (customer.total_spent ?? 0).toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "customers.csv"
      );
    }

    setNotice("Exported customers.");
  }

  async function openDetail(customer: AdminCustomer) {
    setDetailLoading(true);
    setModalError(null);
    setSelected(customer);
    setEditName(customer.name);
    setEditEmail(customer.email);
    setEditPhone(customer.phone ?? "");
    setEditActive(customer.is_active);
    setFormErrors({});

    try {
      const detail = await loadCustomer(customer.id);
      setSelected(detail);
      setEditName(detail.name);
      setEditEmail(detail.email);
      setEditPhone(detail.phone ?? "");
      setEditActive(detail.is_active);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Unable to load customer details."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setSelected(null);
    setFormErrors({});
    setModalError(null);
  }

  async function saveCustomer() {
    if (!selected || !canUpdate) return;

    setSaving(true);
    setNotice(null);
    setModalError(null);
    setFormErrors({});

    try {
      const updated = await updateCustomer(selected.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim() || null,
        is_active: editActive,
      });
      setSelected(updated);
      setNotice("Customer updated.");
      await fetchCustomers();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormErrors(err.rawErrors);
      }
      setModalError(
        err instanceof Error ? err.message : "Unable to update customer."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(customer: AdminCustomer) {
    if (!canUpdate || updatingId === customer.id) return;

    setUpdatingId(customer.id);
    setError(null);
    try {
      const updated = await updateCustomer(customer.id, {
        is_active: !customer.is_active,
      });
      setNotice(
        updated.is_active ? "Customer activated." : "Customer deactivated."
      );
      await fetchCustomers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update customer status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const visibleColCount =
    1 +
    (visibleColumns.phone ? 1 : 0) +
    (visibleColumns.status ? 1 : 0) +
    (visibleColumns.joined ? 1 : 0) +
    (visibleColumns.orders ? 1 : 0) +
    (visibleColumns.addresses ? 1 : 0) +
    (visibleColumns.totalSpent ? 1 : 0);

  function renderStatusBadge(customer: AdminCustomer) {
    const label = customer.is_active ? t("Active") : t("Inactive");
    const badgeClass = cn(
      "inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-0.5 text-[11px] font-medium capitalize transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
      customer.is_active
        ? "bg-success text-success-foreground shadow-sm"
        : "bg-secondary text-secondary-foreground"
    );

    const content = (
      <span className={badgeClass}>
        {updatingId === customer.id ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : null}
        {label}
      </span>
    );

    if (!canUpdate) return content;

    return (
      <button
        type="button"
        disabled={updatingId === customer.id}
        aria-label={`${customer.is_active ? t("Deactivate") : t("Activate")} ${customer.name}`}
        aria-pressed={customer.is_active}
        onClick={(event) => {
          event.stopPropagation();
          void toggleActive(customer);
        }}
        className="inline-flex rounded-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {content}
      </button>
    );
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Customers")}
        description={t("View and manage your customer base.")}
      />

      <SegmentedFilterTabs
        ariaLabel={t("Customer status")}
        value={statusFilter}
        options={STATUS_TABS.map((tab) => ({
          value: tab.value,
          label: t(tab.label),
        }))}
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
          searchPlaceholder={t("Search customers...")}
          columns={COLUMN_OPTIONS.map((col) => ({
            key: col.key,
            label: t(col.label),
          }))}
          visibleColumns={visibleColumns}
          onToggleColumn={(key, checked) =>
            setVisibleColumns((prev) => ({ ...prev, [key]: checked }))
          }
          onExportCsv={() => exportCustomers("csv")}
          onExportJson={() => exportCustomers("json")}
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
          onRetry={() => void fetchCustomers()}
        />

        {/* Desktop Table */}
        <div
          role="region"
          aria-label={t("Customers")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Customers")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortableTableHead
                  column="name"
                  label={t("Customer")}
                  activeSort={sortBy}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                {visibleColumns.phone ? (
                  <TableHead scope="col">{t("Phone")}</TableHead>
                ) : null}
                {visibleColumns.status ? (
                  <SortableTableHead
                    column="is_active"
                    label={t("Status")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.joined ? (
                  <SortableTableHead
                    column="created_at"
                    label={t("Joined")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.orders ? (
                  <SortableTableHead
                    column="orders_count"
                    label={t("Orders")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
                {visibleColumns.addresses ? (
                  <TableHead scope="col" className="text-end">
                    {t("Addresses")}
                  </TableHead>
                ) : null}
                {visibleColumns.totalSpent ? (
                  <SortableTableHead
                    column="total_spent"
                    label={t("Total Spent")}
                    activeSort={sortBy}
                    sortDir={sortDir}
                    alignEnd
                    onSort={handleSort}
                  />
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow
                  colSpan={visibleColCount}
                  message={t("Loading customers...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={visibleColCount}
                  message={t("No customers found.")}
                />
              ) : (
                items.map((customer) => (
                  <TableRow
                    key={customer.id}
                    onClick={() => void openDetail(customer)}
                    className="group/row cursor-pointer"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          {getUserInitials(customer.name)}
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void openDetail(customer);
                            }}
                            className="block rounded-xs text-start text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {customer.name}
                          </button>
                          <p className="text-xs text-muted-foreground">
                            {customer.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    {visibleColumns.phone ? (
                      <TableCell className="text-muted-foreground">
                        {customer.phone ?? "—"}
                      </TableCell>
                    ) : null}
                    {visibleColumns.status ? (
                      <TableCell>{renderStatusBadge(customer)}</TableCell>
                    ) : null}
                    {visibleColumns.joined ? (
                      <TableCell>
                        <time dateTime={customer.created_at}>
                          {formatDate(customer.created_at, language)}
                        </time>
                      </TableCell>
                    ) : null}
                    {visibleColumns.orders ? (
                      <TableCell className="text-end tabular-nums">
                        {(customer.orders_count ?? 0).toLocaleString()}
                      </TableCell>
                    ) : null}
                    {visibleColumns.addresses ? (
                      <TableCell className="text-end tabular-nums">
                        {(customer.addresses_count ?? 0).toLocaleString()}
                      </TableCell>
                    ) : null}
                    {visibleColumns.totalSpent ? (
                      <TableCell className="text-end tabular-nums">
                        <span className="font-semibold">
                          {formatMoney(customer.total_spent ?? 0)}
                        </span>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Cards */}
        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading customers...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No customers found.")}
            </div>
          ) : (
            items.map((customer) => (
              <div
                key={customer.id}
                onClick={() => void openDetail(customer)}
                className="cursor-pointer space-y-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {getUserInitials(customer.name)}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void openDetail(customer);
                        }}
                        className="block text-start text-sm font-medium text-foreground hover:underline"
                      >
                        {customer.name}
                      </button>
                      <p className="text-xs text-muted-foreground">
                        {customer.email}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {visibleColumns.status ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Status")}
                      </p>
                      <div className="mt-0.5 font-medium">
                        {renderStatusBadge(customer)}
                      </div>
                    </div>
                  ) : null}
                  {visibleColumns.joined ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Joined")}
                      </p>
                      <div className="mt-0.5 font-medium">
                        <time dateTime={customer.created_at}>
                          {formatDate(customer.created_at, language)}
                        </time>
                      </div>
                    </div>
                  ) : null}
                  {visibleColumns.orders ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Orders")}
                      </p>
                      <div className="mt-0.5 font-medium tabular-nums">
                        {(customer.orders_count ?? 0).toLocaleString()}
                      </div>
                    </div>
                  ) : null}
                  {visibleColumns.totalSpent ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Total Spent")}
                      </p>
                      <div className="mt-0.5 font-medium tabular-nums">
                        <span className="font-semibold">
                          {formatMoney(customer.total_spent ?? 0)}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  {visibleColumns.phone ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Phone")}
                      </p>
                      <div className="mt-0.5 font-medium">
                        {customer.phone ?? "—"}
                      </div>
                    </div>
                  ) : null}
                  {visibleColumns.addresses ? (
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("Addresses")}
                      </p>
                      <div className="mt-0.5 font-medium tabular-nums">
                        {(customer.addresses_count ?? 0).toLocaleString()}
                      </div>
                    </div>
                  ) : null}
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

      {/* Customer Detail & Edit Dialog */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !saving) closeDetail();
        }}
      >
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {selected?.name}
            </DialogTitle>
            <DialogDescription>{selected?.email}</DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading customer details...")}
            </div>
          ) : selected ? (
            <div className="space-y-6">
              <NoticeAlert message={modalError} variant="destructive" />

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <InfoCard
                  label={t("Orders")}
                  value={String(
                    selected.orders_count ?? selected.orders?.length ?? 0
                  )}
                />
                <InfoCard
                  label={t("Total Spent")}
                  value={formatMoney(selected.total_spent ?? 0)}
                />
                <InfoCard
                  label={t("Addresses")}
                  value={String(
                    selected.addresses_count ?? selected.addresses?.length ?? 0
                  )}
                />
                <InfoCard
                  label={t("Status")}
                  value={selected.is_active ? t("Active") : t("Inactive")}
                />
              </div>

              <div className="rounded-xl border border-border bg-muted/45 p-4">
                <h3 className="text-sm font-semibold text-foreground">
                  {t("Account details")}
                </h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <FormField
                    label="Name"
                    htmlFor="customer-name"
                    error={formErrors.name?.[0]}
                  >
                    <Input
                      id="customer-name"
                      value={editName}
                      disabled={!canUpdate}
                      onChange={(event) => setEditName(event.target.value)}
                      className="bg-card"
                    />
                  </FormField>
                  <FormField
                    label="Email"
                    htmlFor="customer-email"
                    error={formErrors.email?.[0]}
                  >
                    <Input
                      id="customer-email"
                      type="email"
                      value={editEmail}
                      disabled={!canUpdate}
                      onChange={(event) => setEditEmail(event.target.value)}
                      className="bg-card"
                    />
                  </FormField>
                  <FormField label="Phone" htmlFor="customer-phone">
                    <Input
                      id="customer-phone"
                      value={editPhone}
                      disabled={!canUpdate}
                      onChange={(event) => setEditPhone(event.target.value)}
                      className="bg-card"
                    />
                  </FormField>
                  <label className="flex cursor-pointer items-center gap-2 pt-7 text-sm font-medium text-foreground">
                    <Checkbox
                      checked={editActive}
                      disabled={!canUpdate}
                      onCheckedChange={(checked) => setEditActive(checked === true)}
                    />
                    {t("Active account")}
                  </label>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-border">
                <div className="border-b border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground">
                  {t("Addresses")}
                </div>
                {(selected.addresses ?? []).length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {t("No addresses on file.")}
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {selected.addresses?.map((address) => (
                      <li key={address.id} className="px-4 py-3 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-foreground">
                              {t(address.label ?? "Address")} · {address.full_name}
                            </p>
                            <p className="mt-1 text-muted-foreground">
                              {address.line1}
                              {address.line2 ? `, ${address.line2}` : ""}
                            </p>
                            <p className="text-muted-foreground">
                              {[address.city, address.state, address.postal_code]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                            <p className="text-muted-foreground">
                              {address.country}
                            </p>
                          </div>
                          {address.is_default ? (
                            <StatusBadge status="default" label="Default" />
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-border">
                <div className="border-b border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground">
                  {t("Recent orders")}
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{t("Order")}</TableHead>
                      <TableHead>{t("Placed")}</TableHead>
                      <TableHead>{t("Status")}</TableHead>
                      <TableHead>{t("Payment")}</TableHead>
                      <TableHead>{t("Total")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(selected.orders ?? []).length === 0 ? (
                      <TableEmptyRow colSpan={5} message={t("No orders yet.")} />
                    ) : (
                      selected.orders?.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="font-medium text-foreground">
                            {order.order_number}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {formatDate(
                              order.placed_at ?? order.created_at,
                              language,
                              { includeTime: true }
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={order.status} capitalize />
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              status={order.payment_status}
                              capitalize
                            />
                          </TableCell>
                          <TableCell className="font-semibold text-foreground">
                            {formatMoney(order.grand_total, order.currency)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeDetail}
                  disabled={saving}
                >
                  {t("Close")}
                </Button>
                {canUpdate ? (
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveCustomer()}
                  >
                    {saving ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    {t("Save changes")}
                  </Button>
                ) : null}
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
