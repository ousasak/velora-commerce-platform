"use client";

import { useId, useMemo, useState } from "react";
import { formatMoney } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  buildSmoothCurvePath,
  computeNiceMax,
  selectTickIndices,
} from "@/modules/dashboard/sales-trend-chart";
import type { ProductReportData } from "@/modules/reports/reports.types";
import { cn } from "cn";

export type ReportTrendMetric = "revenue" | "units";

type ReportTrendChartProps = {
  points: ProductReportData["trend"];
  metric: ReportTrendMetric;
  loading?: boolean;
  onSwitchToAllTime?: () => void;
};

const SVG_WIDTH = 760;
const SVG_HEIGHT = 232;
const PAD_TOP = 14;
const PAD_BOTTOM = 10;
const PLOT_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatTrendPointLabel(
  point: ProductReportData["trend"][number],
  locale: string
): string {
  if (!point.date) return point.label;
  const parsed = new Date(`${point.date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return point.label;
  const isMonthBucket = /\b\d{4}\b/.test(point.label);
  return new Intl.DateTimeFormat(
    locale,
    isMonthBucket
      ? { month: "short", year: "numeric" }
      : { month: "short", day: "numeric" }
  ).format(parsed);
}

export function ReportTrendChart({
  points,
  metric,
  loading = false,
  onSwitchToAllTime,
}: ReportTrendChartProps) {
  const t = useText("reports");
  const language = useLanguage();
  const dateLocale = language === "km" ? "km-KH" : "en-US";
  const gradientId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const values = useMemo(
    () =>
      points.map((point) =>
        metric === "units" ? point.units : point.revenue
      ),
    [points, metric]
  );

  const maxValue = useMemo(() => {
    const peak = Math.max(...values, 0);
    return computeNiceMax(peak, metric === "units");
  }, [values, metric]);

  const coords = useMemo(() => {
    if (points.length === 0) return [];
    if (points.length === 1) {
      return [
        {
          x: SVG_WIDTH / 2,
          y: PAD_TOP + PLOT_HEIGHT - (values[0] / maxValue) * PLOT_HEIGHT,
        },
      ];
    }
    return values.map((val, idx) => ({
      x: (idx / (points.length - 1)) * SVG_WIDTH,
      y: PAD_TOP + PLOT_HEIGHT - (val / maxValue) * PLOT_HEIGHT,
    }));
  }, [points.length, values, maxValue]);

  const linePath = useMemo(
    () => buildSmoothCurvePath(coords, PAD_TOP, PAD_TOP + PLOT_HEIGHT),
    [coords]
  );

  const areaPath = useMemo(() => {
    if (coords.length === 0) return "";
    const bottom = PAD_TOP + PLOT_HEIGHT;
    return `${linePath} L${coords[coords.length - 1].x.toFixed(2)},${bottom} L${coords[0].x.toFixed(2)},${bottom} Z`;
  }, [coords, linePath]);

  const tickIndices = useMemo(
    () => selectTickIndices(points.length, 5),
    [points.length]
  );

  const hasData = points.some((point) => point.revenue > 0 || point.units > 0);
  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;
  const activeCoord =
    activeIndex !== null && coords[activeIndex] ? coords[activeIndex] : null;

  if (points.length === 0 || !hasData) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 px-4 text-center">
        <p className="text-sm text-muted-foreground">
          {loading
            ? t("Loading sales trend...")
            : t("No data for this date range.")}
        </p>
        {!loading && onSwitchToAllTime ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSwitchToAllTime}
          >
            {t("View all time")}
          </Button>
        ) : null}
      </div>
    );
  }

  const strokeColor = metric === "units" ? "var(--chart-2)" : "var(--chart-1)";

  function formatTick(val: number) {
    if (metric === "units") {
      return Math.round(val).toLocaleString();
    }
    return val >= 1000
      ? `$${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`
      : `$${Math.round(val).toLocaleString()}`;
  }

  const activeXPct = activeCoord ? (activeCoord.x / SVG_WIDTH) * 100 : 50;
  const activeYPct = activeCoord ? (activeCoord.y / SVG_HEIGHT) * 100 : 50;

  return (
    <div className="space-y-2">
      <div className="relative flex gap-3 pt-1">
        <div className="flex h-72 w-12 shrink-0 flex-col justify-between py-1 text-end font-mono text-[11px] tabular-nums text-muted-foreground select-none">
          <span>{formatTick(maxValue)}</span>
          <span>{formatTick(maxValue * 0.75)}</span>
          <span>{formatTick(maxValue * 0.5)}</span>
          <span>{formatTick(maxValue * 0.25)}</span>
          <span>{metric === "units" ? "0" : "$0"}</span>
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative h-72 w-full">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = PAD_TOP + PLOT_HEIGHT * ratio;
                return (
                  <line
                    key={ratio}
                    x1={0}
                    x2={SVG_WIDTH}
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeOpacity={ratio === 1 ? 0.95 : 0.55}
                    strokeDasharray={ratio === 1 ? undefined : "4 4"}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}

              {areaPath ? (
                <path d={areaPath} fill={`url(#${gradientId})`} />
              ) : null}

              {linePath ? (
                <path
                  d={linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}

              {activeCoord ? (
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={PAD_TOP}
                  y2={PAD_TOP + PLOT_HEIGHT}
                  stroke={strokeColor}
                  strokeOpacity={0.5}
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
            </svg>

            {/* Non-zero data dots so sparse days are easy to spot */}
            {coords.map((coord, idx) => {
              const val = values[idx] ?? 0;
              if (val <= 0 || idx === activeIndex) return null;
              return (
                <span
                  key={`dot-${idx}`}
                  className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-75"
                  style={{
                    left: `${(coord.x / SVG_WIDTH) * 100}%`,
                    top: `${(coord.y / SVG_HEIGHT) * 100}%`,
                    backgroundColor: strokeColor,
                  }}
                />
              );
            })}

            {activeCoord && activePoint ? (
              <>
                <span
                  className="pointer-events-none absolute z-20 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-sm ring-4 ring-primary/15"
                  style={{
                    left: `${activeXPct}%`,
                    top: `${activeYPct}%`,
                    backgroundColor: strokeColor,
                  }}
                />
                <div
                  role="status"
                  className={cn(
                    "pointer-events-none absolute z-30 min-w-36 rounded-lg border bg-popover/95 px-3 py-2 text-xs text-popover-foreground shadow-md backdrop-blur-xs",
                    activeXPct > 72
                      ? "-translate-x-full"
                      : activeXPct < 28
                        ? "translate-x-0"
                        : "-translate-x-1/2"
                  )}
                  style={{
                    left: `${activeXPct}%`,
                    top:
                      activeYPct < 30
                        ? `calc(${activeYPct}% + 14px)`
                        : `calc(${activeYPct}% - 12px)`,
                    transform:
                      activeYPct < 30 ? undefined : "translateY(-100%)",
                  }}
                >
                  <p className="font-semibold text-foreground">
                    {formatTrendPointLabel(activePoint, dateLocale)}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-3 font-mono tabular-nums">
                    <span className="text-muted-foreground">
                      {t("Revenue")}:
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatMoney(activePoint.revenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 font-mono tabular-nums">
                    <span className="text-muted-foreground">
                      {t("Units")}:
                    </span>
                    <span className="font-semibold text-foreground">
                      {activePoint.units.toLocaleString()}
                    </span>
                  </div>
                </div>
              </>
            ) : null}

            <div className="absolute inset-0 z-10 flex">
              {points.map((point, index) => (
                <button
                  key={`${point.label}-${index}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                  aria-label={`${formatTrendPointLabel(point, dateLocale)}: ${formatMoney(point.revenue)}, ${point.units} ${t("units")}`}
                  className="h-full flex-1 cursor-crosshair focus-visible:outline-none"
                />
              ))}
            </div>
          </div>

          <div className="relative mt-2.5 h-5 text-[11px] text-muted-foreground select-none">
            {tickIndices.map((pointIndex, posIdx) => {
              const point = points[pointIndex];
              if (!point) return null;
              const pct =
                points.length === 1
                  ? 50
                  : (pointIndex / (points.length - 1)) * 100;
              const isFirst = posIdx === 0 && points.length > 1;
              const isLast =
                posIdx === tickIndices.length - 1 && points.length > 1;
              return (
                <span
                  key={`tick-${pointIndex}`}
                  className={cn(
                    "absolute top-0 whitespace-nowrap",
                    isFirst
                      ? "translate-x-0"
                      : isLast
                        ? "-translate-x-full"
                        : "-translate-x-1/2"
                  )}
                  style={{ left: `${pct}%` }}
                >
                  {formatTrendPointLabel(point, dateLocale)}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-end text-[11px] text-muted-foreground">
        {t("Hover chart to inspect values")}
      </p>
    </div>
  );
}
