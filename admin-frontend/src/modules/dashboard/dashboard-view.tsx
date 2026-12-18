"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  CreditCard,
  DollarSign,
  MessageSquareWarning,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { useText } from "@/lib/i18n";
import { getNavForUser, getUserInitials } from "@/config/navigation";
import { loadDashboardOverview } from "@/services/dashboard";
import { useAuthStore } from "@/stores/auth-store";
import { NoticeAlert, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { DashboardOverviewData, DashboardPeriod } from "@/modules/dashboard/dashboard.types";
import { cn } from "cn";
import { DonutBreakdownChart, KpiSparkline } from "./dashboard-charts";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { SalesTrendChart, type TrendMetric } from "./sales-trend-chart";

const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  khqr: "KHQR (Bakong)",
  aba_payway: "ABA PayWay",
  cash_on_delivery: "Cash on Delivery",
};

const STATUS_BAR_TONES: Record<string, string> = {
  pending: "bg-chart-5",
  confirmed: "bg-chart-2",
  processing: "bg-chart-1",
  shipped: "bg-chart-3",
  delivered: "bg-success",
  cancelled: "bg-destructive",
};

function DeltaIndicator({ value }: { value: number | null }) {
  const t = useText("dashboard");
  if (value === null) {
    return (
      <span className="text-xs text-muted-foreground">
        {t("No prior baseline")}
      </span>
    );
  }
  const positive = value >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;

  return (
    <div className="flex items-center gap-1.5">
      <Icon
        className={cn(
          "h-3.5 w-3.5",
          positive ? "text-success" : "text-destructive"
        )}
        aria-hidden="true"
      />
      <span
        className={cn(
          "text-xs font-semibold tabular-nums",
          positive ? "text-success" : "text-destructive"
        )}
      >
        {positive ? `+${value}%` : `${value}%`}
      </span>
    </div>
  );
}

export function DashboardView() {
  const t = useText("dashboard");
  const user = useAuthStore((state) => state.user);
  const firstName = user?.name?.split(" ")[0] ?? "Admin";

  const navHrefs = useMemo(
    () => new Set(getNavForUser(user).map((item) => item.href)),
    [user]
  );

  const [period, setPeriod] = useState<DashboardPeriod>("30d");
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("revenue");
  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const hasDataRef = useRef(false);

  const fetchOverview = useCallback(
    async (selectedPeriod: DashboardPeriod, background = false) => {
      const requestId = ++requestIdRef.current;
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await loadDashboardOverview(selectedPeriod);
        if (requestId !== requestIdRef.current) return;
        hasDataRef.current = true;
        setData(result);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load dashboard overview."
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchOverview(period, hasDataRef.current);
      }
    });
    return () => {
      active = false;
    };
  }, [period, fetchOverview]);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <NoticeAlert
          variant="destructive"
          message={error}
          translate={false}
          onRetry={() => void fetchOverview(period, false)}
        />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { today, kpis, attention } = data;
  const totalStockAlerts =
    attention.low_stock_items + attention.out_of_stock_items;
  const totalStatusOrders = Math.max(
    1,
    data.order_status_breakdown.reduce((sum, item) => sum + item.count, 0)
  );
  const totalPaymentRevenue = Math.max(
    1,
    data.payment_method_breakdown.reduce((sum, item) => sum + item.revenue, 0)
  );

  const revenueSpark = data.trend.map((point) => point.revenue);
  const ordersSpark = data.trend.map((point) => point.orders);

  const paymentSegments = data.payment_method_breakdown.map((channel) => ({
    key: channel.method,
    label: t(PAYMENT_METHOD_LABELS[channel.method] ?? channel.method),
    value: channel.revenue > 0 ? channel.revenue : channel.count,
    sharePercent: Math.round((channel.revenue / totalPaymentRevenue) * 100),
  }));

  return (
    <div data-slot="page-transition">
      {/* Page Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t("Business Overview")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Welcome back,")} {firstName} · {data.range.from} – {data.range.to}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label={t("Reporting period")}
            value={period}
            onChange={(event) =>
              setPeriod(event.target.value as DashboardPeriod)
            }
            className="h-9 w-auto"
          >
            {PERIOD_OPTIONS.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>
                {t(option.label)}
              </NativeSelectOption>
            ))}
          </NativeSelect>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={refreshing}
            onClick={() => void fetchOverview(period, true)}
            aria-label={t("Refresh")}
            title={t("Refresh")}
            className="h-9 w-9 rounded-md text-muted-foreground hover:text-foreground"
          >
            <RefreshCw
              className={cn("size-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {error ? (
        <div className="mb-4">
          <NoticeAlert
            variant="destructive"
            message={error}
            translate={false}
            onRetry={() => void fetchOverview(period, true)}
          />
        </div>
      ) : null}

      {/* Hero KPI Cards with Sparklines */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          data-slot="card"
          className="group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 0ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Gross Revenue")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {formatMoney(kpis.revenue)}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <DeltaIndicator value={kpis.revenue_delta_percent} />
                  <span className="text-[11px] text-muted-foreground">
                    · {t("Paid")}: {formatMoney(kpis.paid_revenue)}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-1/10 transition-transform duration-300 group-hover:scale-110">
                <DollarSign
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
          className="group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 80ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Total Orders")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {kpis.orders_count.toLocaleString()}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <DeltaIndicator value={kpis.orders_delta_percent} />
                  <span className="text-[11px] text-muted-foreground">
                    · {t("Avg")}: {formatMoney(kpis.average_order_value)}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-2/10 transition-transform duration-300 group-hover:scale-110">
                <ShoppingCart
                  className="h-5 w-5 text-chart-2"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <KpiSparkline values={ordersSpark} color="var(--chart-2)" />
        </div>

        <div
          data-slot="card"
          className="group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 160ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Estimated Profit")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {kpis.estimated_profit !== null
                    ? formatMoney(kpis.estimated_profit)
                    : "—"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {kpis.margin_percent !== null ? (
                    <span className="text-xs font-semibold text-success">
                      {kpis.margin_percent}% {t("margin")}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {t("Set product cost price")}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    · {kpis.cancelled_orders_count} {t("cancelled")}
                  </span>
                </div>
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
          className="group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:border-primary/20 hover:shadow-md"
          style={{
            animation: "slide-in-up 0.4s ease-out 240ms backwards",
          }}
        >
          <div data-slot="card-content" className="p-5 pb-0">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Customers")}
                </p>
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {kpis.total_customers.toLocaleString()}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-success">
                    +{kpis.new_customers} {t("new")}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    · {kpis.repeat_customers} {t("repeat")} ·{" "}
                    {kpis.active_products} {t("SKUs")}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chart-4/10 transition-transform duration-300 group-hover:scale-110">
                <Users className="h-5 w-5 text-chart-4" aria-hidden="true" />
              </div>
            </div>
          </div>
          <KpiSparkline values={ordersSpark} color="var(--chart-4)" />
        </div>
      </section>

      {/* Today & Actionable Alerts Strip */}
      <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-l-2 border-l-primary bg-card px-4 py-3.5 shadow-sm transition-all duration-200 hover:shadow-md">
          <p className="text-xs font-medium text-muted-foreground">
            {t("Today's Sales")}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {formatMoney(today.revenue)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {today.orders_count} {t("orders")} ·{" "}
            {formatMoney(today.paid_revenue)} {t("paid")}
          </p>
        </div>

        <Link
          href={navHrefs.has("/orders") ? "/orders" : "/dashboard"}
          className={cn(
            "block rounded-xl border bg-card px-4 py-3.5 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md",
            attention.pending_orders > 0 &&
              "border-amber-300/80 dark:border-amber-800/70"
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              {t("Pending Orders")}
            </p>
            <Clock
              className={cn(
                "size-4",
                attention.pending_orders > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {attention.pending_orders}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Need confirmation")}
          </p>
        </Link>

        <Link
          href={navHrefs.has("/orders") ? "/orders" : "/dashboard"}
          className={cn(
            "block rounded-xl border bg-card px-4 py-3.5 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md",
            attention.pending_payment_proofs > 0 &&
              "border-amber-300/80 dark:border-amber-800/70"
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              {t("Payment Proofs")}
            </p>
            <CreditCard
              className={cn(
                "size-4",
                attention.pending_payment_proofs > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {attention.pending_payment_proofs}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Awaiting verification")}
          </p>
        </Link>

        <Link
          href={navHrefs.has("/inventory") ? "/inventory" : "/dashboard"}
          className={cn(
            "block rounded-xl border bg-card px-4 py-3.5 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md",
            totalStockAlerts > 0 &&
              "border-rose-300/80 dark:border-rose-800/70"
          )}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              {t("Stock Alerts")}
            </p>
            <AlertTriangle
              className={cn(
                "size-4",
                totalStockAlerts > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {totalStockAlerts}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {attention.out_of_stock_items} {t("out")} ·{" "}
            {attention.low_stock_items} {t("low")}
          </p>
        </Link>

        <Link
          href={navHrefs.has("/reviews") ? "/reviews" : "/dashboard"}
          className="block rounded-xl border bg-card px-4 py-3.5 shadow-sm transition-all duration-200 hover:border-primary/30 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              {t("Pending Reviews")}
            </p>
            <MessageSquareWarning
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {attention.pending_reviews}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Awaiting moderation")}
          </p>
        </Link>
      </section>

      {/* Sales Trend + Payment Donut */}
      <section className="mt-6 grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Card className="col-span-full flex h-full flex-col gap-0 rounded-xl py-0 shadow-sm transition-shadow duration-200 xl:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 p-6 pb-2">
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                {t("Sales Trend")}
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Revenue across active orders in selected period")}
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label={t("Metric")}
              className="flex w-fit items-center gap-1 rounded-lg bg-muted p-0.5"
            >
              {(
                [
                  ["revenue", "Revenue"],
                  ["orders", "Orders"],
                ] as const
              ).map(([value, label]) => {
                const active = trendMetric === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTrendMetric(value)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t(label)}
                  </button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-6 pt-4">
            <SalesTrendChart points={data.trend} metric={trendMetric} />
          </CardContent>
        </Card>

        <Card className="col-span-full flex h-full flex-col gap-0 rounded-xl py-0 shadow-sm transition-shadow duration-200 xl:col-span-4">
          <CardHeader className="flex flex-col space-y-1 p-6 pb-2">
            <CardTitle className="text-base font-semibold tracking-tight">
              {t("Payment Channels")}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {t("Fulfillment pipeline and payment channels")}
            </p>
          </CardHeader>
          <CardContent className="flex flex-1 items-center p-6 pt-2">
            {paymentSegments.length === 0 ? (
              <p className="w-full py-6 text-center text-xs text-muted-foreground">
                {t("No payments recorded.")}
              </p>
            ) : (
              <div className="w-full">
                <DonutBreakdownChart
                  segments={paymentSegments}
                  centerValue={formatMoney(kpis.paid_revenue)}
                  centerLabel={t("Paid")}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Order Status Pipeline Strip */}
      <section className="mt-4">
        <Card className="gap-0 rounded-xl py-0 shadow-sm transition-shadow duration-200">
          <CardHeader className="flex flex-col gap-1 space-y-0 p-6 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base font-semibold tracking-tight">
              {t("Order Status")}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {data.range.from} – {data.range.to}
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-1">
            {data.order_status_breakdown.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {t("No orders in this period.")}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {data.order_status_breakdown.map((item) => {
                  const pct = Math.round(
                    (item.count / totalStatusOrders) * 100
                  );
                  return (
                    <div
                      key={item.status}
                      className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium capitalize text-foreground">
                          {t(item.status)}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="relative h-2 w-full overflow-hidden rounded-full bg-primary/15">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500 ease-out",
                            STATUS_BAR_TONES[item.status] ?? "bg-chart-1"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          {item.count} {t("orders")}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(item.revenue)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Orders + Top Selling Products & Low Stock Alerts */}
      <section className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="col-span-full rounded-xl py-0 shadow-sm transition-shadow duration-200 xl:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-6 pb-4">
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                {t("Recent Orders")}
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Latest customer orders requiring attention or tracking")}
              </p>
            </div>
            {navHrefs.has("/orders") ? (
              <Link
                href="/orders"
                className="flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
              >
                {t("View all")}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </CardHeader>

          <CardContent className="p-6 pt-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-3 text-start text-xs font-medium text-muted-foreground">
                      {t("Customer")}
                    </th>
                    <th className="pb-3 text-start text-xs font-medium text-muted-foreground">
                      {t("Order #")}
                    </th>
                    <th className="pb-3 text-start text-xs font-medium text-muted-foreground">
                      {t("Payment")}
                    </th>
                    <th className="pb-3 text-start text-xs font-medium text-muted-foreground">
                      {t("Status")}
                    </th>
                    <th className="pb-3 text-end text-xs font-medium text-muted-foreground">
                      {t("Total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        {t("No orders yet.")}
                      </td>
                    </tr>
                  ) : (
                    data.recent_orders.map((order, idx) => (
                      <tr
                        key={order.id}
                        className="group border-b border-border/50 transition-colors last:border-0 hover:bg-muted/30"
                      >
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white",
                                idx % 2 === 0
                                  ? "from-chart-1/70 to-chart-1"
                                  : "from-chart-2/70 to-chart-2"
                              )}
                            >
                              {getUserInitials(order.customer_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="max-w-36 truncate text-sm font-medium text-foreground">
                                {order.customer_name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {order.items_count} {t("items")}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-3">
                          {navHrefs.has("/orders") ? (
                            <Link
                              href={`/orders?search=${encodeURIComponent(order.order_number)}`}
                              className="font-mono text-xs text-muted-foreground transition-colors hover:text-primary hover:underline"
                            >
                              {order.order_number}
                            </Link>
                          ) : (
                            <span className="font-mono text-xs text-muted-foreground">
                              {order.order_number}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-3">
                          <StatusBadge status={order.payment_status} />
                        </td>
                        <td className="py-3.5 pr-3">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="py-3.5 text-end font-mono text-sm font-semibold text-foreground">
                          {formatMoney(order.grand_total)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="col-span-full flex flex-col gap-4 xl:col-span-4">
          <Card className="rounded-xl py-0 shadow-sm transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-6 pb-4">
              <div>
                <CardTitle className="text-base font-semibold tracking-tight">
                  {t("Top Selling Products")}
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t("Highest revenue products in selected period")}
                </p>
              </div>
              {navHrefs.has("/products") ? (
                <Link
                  href="/products"
                  className="flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
                >
                  {t("Catalog")}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </CardHeader>
            <CardContent className="p-6 pt-0">
              {data.top_products.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t("No product sales in this period.")}
                </p>
              ) : (
                <div className="space-y-0">
                  {data.top_products.map((product) => (
                    <div
                      key={product.id}
                      className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-chart-1/10">
                        <Package
                          className="h-4 w-4 text-chart-1"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-sm font-medium leading-snug text-foreground">
                          {product.name}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {product.sku} · {product.units_sold} {t("sold")}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="font-mono text-sm font-semibold text-foreground">
                          {formatMoney(product.revenue)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {product.stock_quantity} {t("in stock")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl py-0 shadow-sm transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-6 pb-4">
              <div>
                <CardTitle className="text-base font-semibold tracking-tight">
                  {t("Low Stock Alerts")}
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t("Items at or below reorder threshold")}
                </p>
              </div>
              {navHrefs.has("/inventory") ? (
                <Link
                  href="/inventory"
                  className="flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
                >
                  {t("Manage stock")}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </CardHeader>
            <CardContent className="p-6 pt-0">
              {data.low_stock_alerts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t("All tracked inventory levels look healthy.")}
                </p>
              ) : (
                <div className="space-y-0">
                  {data.low_stock_alerts.map((item) => (
                    <div
                      key={item.inventory_id}
                      className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/30"
                    >
                      <div
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          item.stock_status === "out_of_stock"
                            ? "bg-destructive/10"
                            : "bg-chart-5/10"
                        )}
                      >
                        <AlertTriangle
                          className={cn(
                            "h-4 w-4",
                            item.stock_status === "out_of_stock"
                              ? "text-destructive"
                              : "text-chart-5"
                          )}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-sm font-medium leading-snug text-foreground">
                          {item.product_name}
                          {item.variant_name ? ` — ${item.variant_name}` : ""}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {item.sku} · {t("Min")} {item.low_stock_threshold}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {item.available_quantity}
                        </span>
                        <StatusBadge
                          status={item.stock_status}
                          label={
                            item.stock_status === "out_of_stock"
                              ? "Out of Stock"
                              : "Low Stock"
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
