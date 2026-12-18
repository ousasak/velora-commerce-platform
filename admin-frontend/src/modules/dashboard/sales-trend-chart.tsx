"use client";

import { useId, useMemo, useState } from "react";
import { formatMoney } from "@/lib/format";
import { useText } from "@/lib/i18n";
import type { DashboardTrendPoint } from "@/modules/dashboard/dashboard.types";
import { cn } from "cn";

export type TrendMetric = "revenue" | "orders";

type Coord = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function buildSmoothCurvePath(
  coords: Coord[],
  minY: number,
  maxY: number
) {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M${coords[0].x},${coords[0].y}`;

  let path = `M${coords[0].x.toFixed(2)},${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const pPrev = coords[Math.max(0, i - 1)];
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const pNext = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p0.x + (p1.x - pPrev.x) * 0.18;
    const cp1y = clamp(p0.y + (p1.y - pPrev.y) * 0.18, minY, maxY);
    const cp2x = p1.x - (pNext.x - p0.x) * 0.18;
    const cp2y = clamp(p1.y - (pNext.y - p0.y) * 0.18, minY, maxY);

    path += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }

  return path;
}

/**
 * Computes a clean, evenly divisible upper bound for 4 Y-axis grid intervals.
 */
export function computeNiceMax(peak: number, isInteger: boolean): number {
  if (peak <= 0) return isInteger ? 4 : 100;
  const rawStep = peak / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  let niceNormalized = 10;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;

  let step = niceNormalized * magnitude;
  if (isInteger) {
    step = Math.max(1, Math.ceil(step));
  }
  return step * 4;
}

/**
 * Picks up to maxTicks evenly spaced indices including first and last points.
 */
export function selectTickIndices(count: number, maxTicks = 6): number[] {
  if (count <= 0) return [];
  if (count <= maxTicks) {
    return Array.from({ length: count }, (_, idx) => idx);
  }
  const indices: number[] = [];
  const step = (count - 1) / (maxTicks - 1);
  for (let i = 0; i < maxTicks; i += 1) {
    const idx = Math.round(i * step);
    if (indices[indices.length - 1] !== idx) {
      indices.push(idx);
    }
  }
  if (indices[indices.length - 1] !== count - 1) {
    indices[indices.length - 1] = count - 1;
  }
  return indices;
}

type SalesTrendChartProps = {
  points: DashboardTrendPoint[];
  metric?: TrendMetric;
};

const SVG_WIDTH = 720;
const SVG_HEIGHT = 240;
const PAD_TOP = 14;
const PAD_BOTTOM = 10;
const PLOT_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

export function SalesTrendChart({
  points,
  metric = "revenue",
}: SalesTrendChartProps) {
  const t = useText("dashboard");
  const gradientId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const values = useMemo(
    () =>
      points.map((point) =>
        metric === "orders" ? point.orders : point.revenue
      ),
    [points, metric]
  );

  const maxValue = useMemo(() => {
    const highest = Math.max(...values, 0);
    return computeNiceMax(highest, metric === "orders");
  }, [values, metric]);

  const coords = useMemo<Coord[]>(() => {
    if (points.length === 0) return [];
    if (points.length === 1) {
      const y =
        PAD_TOP + PLOT_HEIGHT - (values[0] / maxValue) * PLOT_HEIGHT;
      return [{ x: SVG_WIDTH / 2, y }];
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
    () => selectTickIndices(points.length, 6),
    [points.length]
  );

  const hasSales = points.some((point) => point.revenue > 0 || point.orders > 0);
  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;
  const activeCoord =
    activeIndex !== null && coords[activeIndex] ? coords[activeIndex] : null;

  if (points.length === 0 || !hasSales) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 text-center text-sm text-muted-foreground">
        {t("No sales recorded in this period yet.")}
      </div>
    );
  }

  const strokeColor =
    metric === "orders" ? "var(--chart-2)" : "var(--chart-1)";

  function formatTick(val: number) {
    if (metric === "orders") return Math.round(val).toLocaleString();
    return val >= 1000
      ? `$${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`
      : `$${Math.round(val).toLocaleString()}`;
  }

  const activeXPct = activeCoord ? (activeCoord.x / SVG_WIDTH) * 100 : 50;
  const activeYPct = activeCoord ? (activeCoord.y / SVG_HEIGHT) * 100 : 50;

  return (
    <div className="space-y-2">
      <div className="relative flex gap-3 pt-1">
        <div className="flex h-60 w-12 shrink-0 flex-col justify-between py-1 text-end font-mono text-[11px] tabular-nums text-muted-foreground select-none">
          <span>{formatTick(maxValue)}</span>
          <span>{formatTick(maxValue * 0.75)}</span>
          <span>{formatTick(maxValue * 0.5)}</span>
          <span>{formatTick(maxValue * 0.25)}</span>
          <span>{metric === "orders" ? "0" : "$0"}</span>
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative h-60 w-full">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={strokeColor}
                    stopOpacity={0.25}
                  />
                  <stop
                    offset="100%"
                    stopColor={strokeColor}
                    stopOpacity={0}
                  />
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
                    {activePoint.label}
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
                      {t("Orders")}:
                    </span>
                    <span className="font-semibold text-foreground">
                      {activePoint.orders.toLocaleString()}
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
                  aria-label={`${point.label}: ${formatMoney(point.revenue)}, ${point.orders} ${t("orders")}`}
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
                  {point.label}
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
