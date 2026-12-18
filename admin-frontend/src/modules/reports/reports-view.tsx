"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Download,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { loadCatalogOptions } from "@/services/products";
import { loadProductReport } from "@/services/reports";
import { canAccessNavItem, NAV_ITEMS } from "@/config/navigation";
import { formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { useAuthStore } from "@/stores/auth-store";
import {
  DataPagination,
  escapeCsvCell,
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
} from "@/components/shared";
import { ProductImage } from "@/components/shared/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { KpiSparkline } from "@/modules/dashboard/dashboard-charts";
import {
  ReportTrendChart,
  type ReportTrendMetric,
} from "@/modules/reports/report-trend-chart";
import type { CatalogOption } from "@/modules/products/products.types";
import type {
  ProductReportData,
  ProductReportRow,
  ReportPeriod,
  ReportSort,
} from "@/modules/reports/reports.types";
import { cn } from "cn";

const PERIODS: Array<{ value: ReportPeriod; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
];

const BREAKDOWN_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-4)",
] as const;

type ReportColumnKey =
  | "sku"
  | "category"
  | "price"
  | "stock"
  | "units"
  | "orders"
  | "revenue"
  | "margin"
  | "status";

const REPORT_COLUMN_OPTIONS: Array<ColumnToggleOption<ReportColumnKey>> = [
  { key: "sku", label: "SKU" },
  { key: "category", label: "Category" },
  { key: "price", label: "Price" },
  { key: "stock", label: "Stock" },
  { key: "units", label: "Units" },
  { key: "orders", label: "Orders" },
  { key: "revenue", label: "Revenue" },
  { key: "margin", label: "Margin" },
  { key: "status", label: "Status" },
];

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  featured: "Featured",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

const SALES_LABELS: Record<string, string> = {
  with: "With sales in period",
  without: "No sales in period",
};

function formatDay(value: string | null, locale: string) {
  if (!value) return "All time";
  const dateOnly = value.includes("T") ? value.slice(0, 10) : value;
  const parsed = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function relationLabel(
  value: ProductReportRow["category"] | ProductReportRow["brand"]
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.name;
}

export function ReportsView() {
  const t = useText();
  const language = useLanguage();
  const dateLocale = language === "km" ? "km-KH" : "en-US";
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const navItem = NAV_ITEMS.find((item) => item.href === "/reports");
  const allowed = navItem ? canAccessNavItem(user, navItem) : false;

  const [categories, setCategories] = useState<CatalogOption[]>([]);
  const [brands, setBrands] = useState<CatalogOption[]>([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<ReportPeriod>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [status, setStatus] = useState("all");
  const [sales, setSales] = useState("all");
  const [sort, setSort] = useState<ReportSort>("revenue");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [trendMetric, setTrendMetric] = useState<ReportTrendMetric>("revenue");
  const [breakdownTab, setBreakdownTab] = useState<"categories" | "brands">(
    "categories"
  );
  const [report, setReport] = useState<ProductReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<
    Record<ReportColumnKey, boolean>
  >({
    sku: false,
    category: true,
    price: false,
    stock: true,
    units: true,
    orders: true,
    revenue: true,
    margin: true,
    status: true,
  });
  const requestIdRef = useRef(0);
  const tableSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (user && !allowed) {
      router.replace("/dashboard");
    }
  }, [user, allowed, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadOptions = useCallback(async () => {
    try {
      const data = await loadCatalogOptions();
      setCategories(data.categories);
      setBrands(data.brands);
    } catch {
      // Ignore option load failures; filters remain usable.
    }
  }, []);

  const buildParams = useCallback(
    (pageNumber: number, pageSize: number) => {
      const params = new URLSearchParams({
        page: String(pageNumber),
        per_page: String(pageSize),
        period,
        status,
        sales,
        sort,
        direction,
      });
      if (query) params.set("search", query);
      if (categoryId) params.set("category_id", categoryId);
      if (brandId) params.set("brand_id", brandId);
      if (period === "custom") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      return params;
    },
    [
      period,
      status,
      sales,
      sort,
      direction,
      query,
      categoryId,
      brandId,
      from,
      to,
    ]
  );

  const loadReport = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const data = await loadProductReport(buildParams(page, perPage));
      if (requestId !== requestIdRef.current) return;
      setReport(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(
        err instanceof Error ? err.message : "Unable to load product reports."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [buildParams, page, perPage]);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadOptions();
    });
    return () => {
      active = false;
    };
  }, [allowed, loadOptions]);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadReport();
    });
    return () => {
      active = false;
    };
  }, [allowed, loadReport]);

  const breakdownRows = useMemo(() => {
    const source =
      breakdownTab === "categories"
        ? (report?.categories ?? [])
        : (report?.brands ?? []);
    return source.slice(0, 5);
  }, [breakdownTab, report]);

  const maxBreakdown = useMemo(() => {
    const peak = Math.max(...breakdownRows.map((item) => item.revenue), 0);
    return peak > 0 ? peak : 1;
  }, [breakdownRows]);

  function changeSort(next: ReportSort) {
    setPage(1);
    if (sort === next) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSort(next);
    setDirection(next === "name" ? "asc" : "desc");
  }

  function scrollToProductTable() {
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function clearTableFilters() {
    setPage(1);
    setSearch("");
    setQuery("");
    setCategoryId("");
    setBrandId("");
    setStatus("all");
    setSales("all");
  }

  function applyQuickLens(
    lens: "all" | "with_sales" | "no_sales" | "low_stock" | "out_of_stock"
  ) {
    setPage(1);
    if (lens === "all") {
      setSales("all");
      setStatus("all");
      return;
    }
    if (lens === "with_sales") {
      setSales("with");
      if (status === "low_stock" || status === "out_of_stock") {
        setStatus("all");
      }
      return;
    }
    if (lens === "no_sales") {
      setSales("without");
      if (status === "low_stock" || status === "out_of_stock") {
        setStatus("all");
      }
      return;
    }
    setSales("all");
    setStatus(lens);
  }

  async function exportReport(format: "csv" | "json") {
    setExporting(true);
    setError(null);

    const rows: ProductReportRow[] = [];
    let current = 1;
    let last = 1;

    try {
      do {
        const data = await loadProductReport(buildParams(current, 100));
        rows.push(...(data.items ?? []));
        const pagination = data.pagination ?? data.meta;
        last = pagination?.last_page ?? 1;
        current += 1;
      } while (current <= last);

      const rangeSlug = `${report?.range.from ?? "all"}-to-${report?.range.to ?? "now"}`;
      if (format === "json") {
        triggerFileDownload(
          JSON.stringify(rows, null, 2),
          "application/json;charset=utf-8",
          `product-report-${rangeSlug}.json`
        );
        return;
      }

      const header = [
        "Name",
        "SKU",
        "Category",
        "Brand",
        "Price",
        "Cost",
        "Stock",
        "Status",
        "Units sold",
        "Orders",
        "Revenue",
        "Margin",
      ];
      const body = rows.map((row) =>
        [
          row.name,
          row.sku,
          relationLabel(row.category) ?? "",
          relationLabel(row.brand) ?? "",
          row.price,
          row.cost_price ?? "",
          row.stock_quantity,
          row.is_active ? "Active" : "Inactive",
          row.units_sold,
          row.orders_count,
          row.revenue,
          row.margin ?? "",
        ]
          .map((cell) => escapeCsvCell(cell))
          .join(",")
      );
      triggerFileDownload(
        [header.join(","), ...body].join("\n"),
        "text/csv;charset=utf-8",
        `product-report-${rangeSlug}.csv`
      );
    } catch {
      setError(t("Unable to export the product report."));
    } finally {
      setExporting(false);
    }
  }

  if (!allowed) {
    return (
      <Card className="p-8">
        <p className="text-sm text-muted-foreground">
          {t("You do not have access to this module.")}
        </p>
      </Card>
    );
  }

  const summary = report?.summary;
  const pagination = report?.pagination ?? report?.meta;
  const items = report?.items ?? [];
  const visibleColumnCount =
    1 + Object.values(visibleColumns).filter(Boolean).length;
  const totalRevenue = summary?.revenue ?? 0;
  const hasMargin =
    summary !== undefined &&
    summary.margin !== null &&
    summary.costed_products !== 0;
  const marginPercent =
    hasMargin && totalRevenue > 0 && summary.margin !== null
      ? Math.round((summary.margin / totalRevenue) * 100)
      : null;

  const revenueSpark = (report?.trend ?? []).map((point) => point.revenue);
  const unitsSpark = (report?.trend ?? []).map((point) => point.units);
  const totalProducts = summary?.product_count ?? 0;
  const attentionCount =
    (summary?.low_stock_count ?? 0) + (summary?.out_of_stock_count ?? 0);
  const healthyStockRatio =
    totalProducts > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((totalProducts - attentionCount) / totalProducts) * 100)
          )
        )
      : 100;

  const selectedCategoryName = categories.find(
    (entry) => String(entry.id) === categoryId
  )?.name;
  const selectedBrandName = brands.find(
    (entry) => String(entry.id) === brandId
  )?.name;
  const hasActiveTableFilters = Boolean(
    query || categoryId || brandId || status !== "all" || sales !== "all"
  );

  const activeLens =
    status === "low_stock"
      ? "low_stock"
      : status === "out_of_stock"
        ? "out_of_stock"
        : sales === "with"
          ? "with_sales"
          : sales === "without"
            ? "no_sales"
            : status === "all" && sales === "all"
              ? "all"
              : null;

  return (
    <div data-slot="page-transition" className="space-y-6">
      {/* Step 1: Header & Reporting Period Controls */}
      <div className="space-y-3">
        <PageHeader
          className="mb-0"
          title={t("Product reports")}
          description={
            <>
              {t("Sales, margin, and stock for the catalog")}
              {report?.range
                ? report.range.from
                  ? ` · ${formatDay(report.range.from, dateLocale)} – ${formatDay(report.range.to, dateLocale)}`
                  : ` · ${t("All time")}`
                : ""}
            </>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect
                aria-label={t("Reporting period")}
                value={period}
                onChange={(event) => {
                  setPage(1);
                  setPeriod(event.target.value as ReportPeriod);
                }}
                className="h-9 w-auto"
              >
                {PERIODS.map((option) => (
                  <NativeSelectOption key={option.value} value={option.value}>
                    {t(option.label)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={loading || exporting}
                onClick={() => void loadReport()}
                aria-label={t("Refresh")}
                title={t("Refresh")}
                className="h-9 w-9 rounded-md text-muted-foreground hover:text-foreground"
              >
                <RefreshCw
                  className={cn("size-4", loading && "animate-spin")}
                  aria-hidden="true"
                />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    disabled={exporting || loading || items.length === 0}
                  >
                    <Download className="size-4" aria-hidden="true" />
                    {t("Export report")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => void exportReport("csv")}>
                    {t("Export CSV")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void exportReport("json")}>
                    {t("Export JSON")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />

        {period === "custom" ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Calendar className="size-3.5 text-primary" aria-hidden="true" />
              <span>{t("Custom range")}:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label={t("Date from")}
                value={from}
                onChange={(event) => {
                  setPage(1);
                  setFrom(event.target.value);
                }}
                className="h-8 w-auto rounded-md text-xs sm:text-sm"
              />
              <span className="text-xs text-muted-foreground">–</span>
              <Input
                type="date"
                aria-label={t("Date to")}
                value={to}
                onChange={(event) => {
                  setPage(1);
                  setTo(event.target.value);
                }}
                className="h-8 w-auto rounded-md text-xs sm:text-sm"
              />
            </div>
          </div>
        ) : null}
      </div>

      <NoticeAlert
        message={error}
        variant="destructive"
        onRetry={() => void loadReport()}
      />

      {/* Step 2: Executive KPI Cards (Dashboard-aligned with Sparklines) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          data-slot="card"
          className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 0ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Total sales")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {summary ? formatMoney(summary.revenue) : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {summary
                    ? `${formatMoney(summary.average_order_value)} ${t("per order")}`
                    : t("In selected period")}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-1/10 transition-transform duration-300 group-hover:scale-110">
                <Wallet
                  className="h-5 w-5 text-chart-1"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <KpiSparkline values={revenueSpark} color="var(--chart-1)" />
        </div>

        <div
          data-slot="card"
          className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 80ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Items sold")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {summary ? summary.units_sold.toLocaleString() : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {summary
                    ? `${summary.orders_count.toLocaleString()} ${t("valid orders")}`
                    : t("In selected period")}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-2/10 transition-transform duration-300 group-hover:scale-110">
                <ShoppingCart
                  className="h-5 w-5 text-chart-2"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <KpiSparkline values={unitsSpark} color="var(--chart-2)" />
        </div>

        <div
          data-slot="card"
          className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 160ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Estimated profit")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {hasMargin && summary.margin !== null
                    ? formatMoney(summary.margin)
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {marginPercent !== null ? (
                    <span className="font-semibold text-success">
                      {marginPercent}% {t("profit margin")}
                    </span>
                  ) : (
                    t("Add product cost price to track profit")
                  )}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-3/10 transition-transform duration-300 group-hover:scale-110">
                <TrendingUp
                  className="h-5 w-5 text-chart-3"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <KpiSparkline values={revenueSpark} color="var(--chart-3)" />
        </div>

        <div
          data-slot="card"
          className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card p-5 text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 240ms backwards",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                {t("Stock attention")}
              </p>
              <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {summary ? summary.active_count.toLocaleString() : "—"}
                <span className="ms-1.5 text-xs font-normal text-muted-foreground">
                  / {summary ? summary.product_count.toLocaleString() : "—"}{" "}
                  {t("Active")}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatus((curr) =>
                      curr === "low_stock" ? "all" : "low_stock"
                    );
                    scrollToProductTable();
                  }}
                  className={cn(
                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
                    status === "low_stock"
                      ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "border-amber-200/80 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:border-amber-800/40 dark:text-amber-300"
                  )}
                >
                  {summary?.low_stock_count ?? 0} {t("Low stock")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatus((curr) =>
                      curr === "out_of_stock" ? "all" : "out_of_stock"
                    );
                    scrollToProductTable();
                  }}
                  className={cn(
                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
                    status === "out_of_stock"
                      ? "border-destructive bg-destructive/15 text-destructive"
                      : "border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/15"
                  )}
                >
                  {summary?.out_of_stock_count ?? 0} {t("Out of stock")}
                </button>
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-5/10 transition-transform duration-300 group-hover:scale-110">
              <Package
                className="h-5 w-5 text-chart-5"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="mt-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{t("Healthy stock")}</span>
              <span className="font-mono font-medium tabular-nums text-foreground">
                {healthyStockRatio}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-chart-1 transition-all duration-500"
                style={{ width: `${healthyStockRatio}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Step 3: Visual Insights (Sales Over Time + Top 5 Performers) */}
      <section className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Card className="flex h-full flex-col gap-0 rounded-xl py-0 shadow-sm transition-shadow duration-200 xl:col-span-7">
          <div className="flex flex-col gap-3 p-6 pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {t("Sales over time")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Product revenue in the selected period")}
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label={t("Sales over time")}
              className="flex w-fit items-center gap-1 rounded-lg bg-muted p-0.5"
            >
              {(["revenue", "units"] as const).map((mode) => {
                const active = trendMetric === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTrendMetric(mode)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t(mode === "revenue" ? "Revenue" : "Units")}
                  </button>
                );
              })}
            </div>
          </div>
          <CardContent className="flex-1 p-6 pt-3">
            <ReportTrendChart
              points={report?.trend ?? []}
              metric={trendMetric}
              loading={loading}
              onSwitchToAllTime={
                period !== "all"
                  ? () => {
                      setPage(1);
                      setPeriod("all");
                    }
                  : undefined
              }
            />
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-0 rounded-xl py-0 shadow-sm transition-shadow duration-200 xl:col-span-5">
          <div className="flex flex-col gap-3 p-6 pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {t("Top performers")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Click an item to filter products below")}
              </p>
            </div>
            <div
              role="tablist"
              aria-label={t("Top performers")}
              className="flex w-fit items-center gap-1 rounded-lg bg-muted p-0.5"
            >
              {(["categories", "brands"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={breakdownTab === tab}
                  onClick={() => setBreakdownTab(tab)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                    breakdownTab === tab
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t(tab === "categories" ? "Categories" : "Brands")}
                </button>
              ))}
            </div>
          </div>
          <CardContent className="flex-1 space-y-1.5 p-6 pt-3">
            {breakdownRows.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {loading
                  ? t("Loading...")
                  : t(
                      breakdownTab === "categories"
                        ? "No categories to show."
                        : "No brands to show."
                    )}
              </p>
            ) : (
              breakdownRows.map((row, index) => {
                const share =
                  totalRevenue > 0
                    ? Math.round((row.revenue / totalRevenue) * 100)
                    : 0;
                const activeFilterId =
                  breakdownTab === "categories" ? categoryId : brandId;
                const isSelected =
                  row.id !== null &&
                  row.id !== undefined &&
                  activeFilterId === String(row.id);
                const interactive = row.id !== null && row.id !== undefined;
                const barColor =
                  BREAKDOWN_COLORS[index % BREAKDOWN_COLORS.length];

                return (
                  <button
                    key={`${breakdownTab}-${row.id ?? "none"}-${row.name}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => {
                      if (!row.id) return;
                      const nextId = String(row.id);
                      setPage(1);
                      if (breakdownTab === "categories") {
                        setCategoryId((curr) =>
                          curr === nextId ? "" : nextId
                        );
                      } else {
                        setBrandId((curr) => (curr === nextId ? "" : nextId));
                      }
                    }}
                    className={cn(
                      "block w-full rounded-lg border border-transparent p-2 text-start transition-all",
                      interactive
                        ? "cursor-pointer hover:border-border hover:bg-muted/50"
                        : "cursor-default",
                      isSelected &&
                        "border-primary/30 bg-primary/8 ring-1 ring-primary/20"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white"
                          style={{ backgroundColor: barColor }}
                        >
                          {index + 1}
                        </span>
                        <span className="truncate font-medium text-foreground">
                          {row.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                          {formatMoney(row.revenue)}
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {share}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max((row.revenue / maxBreakdown) * 100, row.revenue > 0 ? 4 : 0)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {row.units.toLocaleString()} {t("units")} ·{" "}
                      {row.products.toLocaleString()} {t("products")}
                    </p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </section>

      {/* Step 4: Detailed Product Performance Table (Consistent with Admin Table Kit) */}
      <section
        id="report-products-table"
        ref={tableSectionRef}
        className="space-y-4 pt-2"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {t("Product performance")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("Detailed sales and stock per product")}
            </p>
          </div>

          {hasActiveTableFilters ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedCategoryName ? (
                <Badge variant="secondary" className="gap-1">
                  {selectedCategoryName}
                  <button
                    type="button"
                    aria-label={t("Clear filter")}
                    onClick={() => {
                      setPage(1);
                      setCategoryId("");
                    }}
                    className="rounded-xs hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
              {selectedBrandName ? (
                <Badge variant="secondary" className="gap-1">
                  {selectedBrandName}
                  <button
                    type="button"
                    aria-label={t("Clear filter")}
                    onClick={() => {
                      setPage(1);
                      setBrandId("");
                    }}
                    className="rounded-xs hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
              {status !== "all" ? (
                <Badge variant="secondary" className="gap-1">
                  {t(STATUS_LABELS[status] ?? status)}
                  <button
                    type="button"
                    aria-label={t("Clear filter")}
                    onClick={() => {
                      setPage(1);
                      setStatus("all");
                    }}
                    className="rounded-xs hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
              {sales !== "all" ? (
                <Badge variant="secondary" className="gap-1">
                  {t(SALES_LABELS[sales] ?? sales)}
                  <button
                    type="button"
                    aria-label={t("Clear filter")}
                    onClick={() => {
                      setPage(1);
                      setSales("all");
                    }}
                    className="rounded-xs hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={clearTableFilters}
              >
                {t("Clear all")}
              </Button>
            </div>
          ) : null}
        </div>

        <SegmentedFilterTabs
          ariaLabel={t("Quick filters")}
          className="mb-0"
          value={activeLens ?? "all"}
          options={[
            { value: "all", label: t("All products") },
            { value: "with_sales", label: t("With sales in period") },
            { value: "no_sales", label: t("No sales in period") },
            { value: "low_stock", label: t("Low stock") },
            { value: "out_of_stock", label: t("Out of stock") },
          ]}
          onChange={(next) => applyQuickLens(next)}
        />

        <TableToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("Search by name or SKU...")}
          extraFilters={
            <>
              <NativeSelect
                size="sm"
                aria-label={t("All categories")}
                value={categoryId}
                onChange={(event) => {
                  setPage(1);
                  setCategoryId(event.target.value);
                }}
                className="w-auto max-w-[175px]"
              >
                <NativeSelectOption value="">
                  {t("All categories")}
                </NativeSelectOption>
                {categories.map((category) => (
                  <NativeSelectOption key={category.id} value={category.id}>
                    {category.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                size="sm"
                aria-label={t("All brands")}
                value={brandId}
                onChange={(event) => {
                  setPage(1);
                  setBrandId(event.target.value);
                }}
                className="w-auto max-w-[165px]"
              >
                <NativeSelectOption value="">
                  {t("All brands")}
                </NativeSelectOption>
                {brands.map((brand) => (
                  <NativeSelectOption key={brand.id} value={brand.id}>
                    {brand.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                size="sm"
                aria-label={t("All status")}
                value={status}
                onChange={(event) => {
                  setPage(1);
                  setStatus(event.target.value);
                }}
                className="w-auto max-w-[155px]"
              >
                <NativeSelectOption value="all">
                  {t("All status")}
                </NativeSelectOption>
                <NativeSelectOption value="active">
                  {t("Active")}
                </NativeSelectOption>
                <NativeSelectOption value="inactive">
                  {t("Inactive")}
                </NativeSelectOption>
                <NativeSelectOption value="featured">
                  {t("Featured")}
                </NativeSelectOption>
                <NativeSelectOption value="low_stock">
                  {t("Low stock")}
                </NativeSelectOption>
                <NativeSelectOption value="out_of_stock">
                  {t("Out of stock")}
                </NativeSelectOption>
              </NativeSelect>
            </>
          }
          columns={REPORT_COLUMN_OPTIONS.map((col) => ({
            key: col.key,
            label: t(col.label),
          }))}
          visibleColumns={visibleColumns}
          onToggleColumn={(key, checked) =>
            setVisibleColumns((prev) => ({ ...prev, [key]: checked }))
          }
        />

        <div
          role="region"
          aria-label={t("Product performance")}
          tabIndex={0}
          className="hidden rounded-md border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
        >
          <Table>
            <caption className="sr-only">{t("Product performance")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortableTableHead
                  column="name"
                  label={t("Product")}
                  activeSort={sort}
                  sortDir={direction}
                  onSort={changeSort}
                />
                {visibleColumns.sku ? (
                  <TableHead>{t("SKU")}</TableHead>
                ) : null}
                {visibleColumns.category ? (
                  <TableHead>{t("Category")}</TableHead>
                ) : null}
                {visibleColumns.price ? (
                  <SortableTableHead
                    column="price"
                    label={t("Price")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.stock ? (
                  <SortableTableHead
                    column="stock"
                    label={t("Stock")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.units ? (
                  <SortableTableHead
                    column="units"
                    label={t("Units")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.orders ? (
                  <SortableTableHead
                    column="orders"
                    label={t("Orders")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.revenue ? (
                  <SortableTableHead
                    column="revenue"
                    label={t("Revenue")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.margin ? (
                  <SortableTableHead
                    column="margin"
                    label={t("Margin")}
                    activeSort={sort}
                    sortDir={direction}
                    alignEnd
                    onSort={changeSort}
                  />
                ) : null}
                {visibleColumns.status ? (
                  <TableHead>{t("Status")}</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && !report ? (
                <TableLoadingRow
                  colSpan={visibleColumnCount}
                  message={t("Loading product report...")}
                />
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={visibleColumnCount}
                  message={t("No products match these filters.")}
                />
              ) : (
                items.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="relative size-9 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                          <ProductImage
                            src={product.image_url}
                            alt={product.name}
                            fill
                            compact
                            sizes="36px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-60 truncate text-sm font-medium text-foreground">
                            {product.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {relationLabel(product.brand) ?? t("No brand")} ·{" "}
                            <span className="font-mono">{product.sku}</span>
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    {visibleColumns.sku ? (
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {product.sku}
                      </TableCell>
                    ) : null}
                    {visibleColumns.category ? (
                      <TableCell className="text-sm text-muted-foreground">
                        {relationLabel(product.category) ?? "—"}
                      </TableCell>
                    ) : null}
                    {visibleColumns.price ? (
                      <TableCell className="text-end font-mono text-sm font-medium tabular-nums text-foreground">
                        {formatMoney(product.price)}
                      </TableCell>
                    ) : null}
                    {visibleColumns.stock ? (
                      <TableCell className="text-end tabular-nums">
                        <span
                          className={cn(
                            "inline-flex min-w-8 items-center justify-center rounded-md px-2 py-0.5 text-xs font-semibold",
                            product.stock_quantity <= 0
                              ? "bg-destructive/10 text-destructive"
                              : product.stock_quantity <= 5
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "text-foreground"
                          )}
                        >
                          {product.stock_quantity}
                        </span>
                      </TableCell>
                    ) : null}
                    {visibleColumns.units ? (
                      <TableCell className="text-end font-mono text-sm tabular-nums text-foreground">
                        {product.units_sold.toLocaleString()}
                      </TableCell>
                    ) : null}
                    {visibleColumns.orders ? (
                      <TableCell className="text-end font-mono text-sm tabular-nums text-foreground">
                        {product.orders_count.toLocaleString()}
                      </TableCell>
                    ) : null}
                    {visibleColumns.revenue ? (
                      <TableCell className="text-end font-mono text-sm tabular-nums">
                        <span className="font-semibold text-foreground">
                          {formatMoney(product.revenue)}
                        </span>
                        {product.share_of_revenue !== undefined &&
                        product.share_of_revenue > 0 ? (
                          <span className="ms-1.5 text-xs text-muted-foreground">
                            ({product.share_of_revenue}%)
                          </span>
                        ) : null}
                      </TableCell>
                    ) : null}
                    {visibleColumns.margin ? (
                      <TableCell className="text-end font-mono text-sm tabular-nums">
                        <span className="text-foreground">
                          {product.margin === null
                            ? "—"
                            : formatMoney(product.margin)}
                        </span>
                        {product.margin_percent !== null &&
                        product.margin_percent !== undefined ? (
                          <span
                            className={cn(
                              "ms-1.5 text-xs font-medium",
                              product.margin_percent >= 0
                                ? "text-success"
                                : "text-destructive"
                            )}
                          >
                            ({product.margin_percent}%)
                          </span>
                        ) : null}
                      </TableCell>
                    ) : null}
                    {visibleColumns.status ? (
                      <TableCell>
                        <StatusBadge
                          status={product.is_active ? "active" : "inactive"}
                          label={product.is_active ? "Active" : "Inactive"}
                          variant={product.is_active ? "success" : "neutral"}
                        />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="space-y-3 md:hidden">
          {loading && !report ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              {t("Loading product report...")}
            </Card>
          ) : items.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              {t("No products match these filters.")}
            </Card>
          ) : (
            items.map((product) => (
              <Card key={product.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                      <ProductImage
                        src={product.image_url}
                        alt={product.name}
                        fill
                        compact
                        sizes="40px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {product.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {product.sku} ·{" "}
                        {relationLabel(product.category) ?? t("Uncategorized")}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={product.is_active ? "active" : "inactive"}
                    label={product.is_active ? "Active" : "Inactive"}
                    variant={product.is_active ? "success" : "neutral"}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Revenue")}
                    </p>
                    <p className="font-mono font-semibold tabular-nums">
                      {formatMoney(product.revenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Units")}
                    </p>
                    <p className="font-mono font-medium tabular-nums">
                      {product.units_sold.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Margin")}
                    </p>
                    <p className="font-mono tabular-nums">
                      {product.margin === null
                        ? "—"
                        : formatMoney(product.margin)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Stock")}
                    </p>
                    <p
                      className={cn(
                        "font-mono tabular-nums",
                        product.stock_quantity <= 0
                          ? "font-semibold text-destructive"
                          : product.stock_quantity <= 5
                            ? "font-semibold text-amber-600 dark:text-amber-400"
                            : ""
                      )}
                    >
                      {product.stock_quantity}
                    </p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        <DataPagination
          currentPage={pagination?.current_page ?? 1}
          lastPage={pagination?.last_page ?? 1}
          perPage={perPage}
          total={pagination?.total ?? 0}
          loading={loading}
          onPageChange={setPage}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </section>
    </div>
  );
}
