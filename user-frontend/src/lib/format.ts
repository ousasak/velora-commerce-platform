import type { Language } from "./i18n.ts";

export function formatMoney(value: number, currency = "USD"): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(safeValue);
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(safeValue);
  }
}

export function formatDate(
  value: string | null | undefined,
  language: Language | "EN" | "KM",
  options: { includeTime?: boolean } = {}
): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";

  const isKhmer = language === "km" || language === "KM";
  return new Intl.DateTimeFormat(isKhmer ? "km-KH" : "en-US", {
    dateStyle: "medium",
    ...(options.includeTime ? { timeStyle: "short" as const } : {}),
  }).format(parsed);
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
