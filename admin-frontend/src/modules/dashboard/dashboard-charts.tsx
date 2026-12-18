"use client";

import { useId, useMemo } from "react";
import { buildSmoothCurvePath } from "./sales-trend-chart";

export function KpiSparkline({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  const gradientId = useId();

  const { linePath, areaPath, lastCoord, hasPositive } = useMemo(() => {
    const width = 240;
    const height = 48;
    const padTop = 6;
    const padBottom = 4;
    const plotHeight = height - padTop - padBottom;

    const series =
      values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [0, 0];
    const maxVal = Math.max(...series, 0);
    const positive = maxVal > 0;

    const coords = series.map((val, idx) => ({
      x: (idx / Math.max(1, series.length - 1)) * width,
      y: positive
        ? padTop + plotHeight - (val / maxVal) * plotHeight
        : height - padBottom,
    }));

    const line = buildSmoothCurvePath(coords, padTop, height - padBottom);
    const area = `${line} L${width},${height} L0,${height} Z`;

    return {
      linePath: line,
      areaPath: area,
      lastCoord: coords[coords.length - 1],
      hasPositive: positive,
    };
  }, [values]);

  return (
    <div className="h-12 w-full" aria-hidden="true">
      <svg
        viewBox="0 0 240 48"
        preserveAspectRatio="none"
        className="block h-full w-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeOpacity={hasPositive ? 1 : 0.45}
          strokeWidth={1.75}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {hasPositive && lastCoord ? (
          <circle
            cx={lastCoord.x}
            cy={lastCoord.y}
            r={3}
            fill={color}
            stroke="var(--card)"
            strokeWidth={1.5}
          />
        ) : null}
      </svg>
    </div>
  );
}

const DONUT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-4)",
];

export type DonutSegment = {
  key: string;
  label: string;
  value: number;
  sharePercent: number;
};

export function DonutBreakdownChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(
    1,
    segments.reduce((sum, segment) => sum + segment.value, 0)
  );

  const slices = segments.reduce<
    Array<
      DonutSegment & {
        color: string;
        dashLength: number;
        dashOffset: number;
      }
    >
  >((acc, segment, index) => {
    const previousRatio = acc.reduce(
      (sum, item) => sum + item.value / total,
      0
    );
    const ratio = segment.value / total;
    acc.push({
      ...segment,
      color: DONUT_COLORS[index % DONUT_COLORS.length],
      dashLength: ratio * circumference,
      dashOffset: -previousRatio * circumference,
    });
    return acc;
  }, []);

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
          <circle
            cx={72}
            cy={72}
            r={radius}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={18}
          />
          {segments.some((s) => s.value > 0)
            ? slices.map((slice) => (
                <circle
                  key={slice.key}
                  cx={72}
                  cy={72}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={18}
                  strokeDasharray={`${slice.dashLength} ${circumference}`}
                  strokeDashoffset={slice.dashOffset}
                />
              ))
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-base font-bold tabular-nums text-foreground">
            {centerValue}
          </span>
          <span className="text-[10px] font-medium text-muted-foreground">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        {slices.map((slice) => (
          <div
            key={slice.key}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: slice.color }}
              />
              <span className="truncate text-xs text-muted-foreground">
                {slice.label}
              </span>
            </div>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
              {slice.sharePercent}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
