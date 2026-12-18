"use client";

import type * as React from "react";
import { Loader2 } from "lucide-react";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import type { VariantProps } from "class-variance-authority";
import { useText } from "@/lib/i18n";
import { cn } from "cn";

export type BadgeVariant = NonNullable<
  VariantProps<typeof badgeVariants>["variant"]
>;

export function getStatusBadgeVariant(status: string): BadgeVariant {
  switch (status.toLowerCase()) {
    case "active":
    case "approved":
    case "in_stock":
    case "delivered":
    case "paid":
      return "success";
    case "confirmed":
    case "processing":
    case "shipped":
    case "super-admin":
    case "admin":
    case "low":
    case "default":
    case "info":
      return "info";
    case "pending":
    case "low_stock":
    case "upcoming":
    case "medium":
      return "warning";
    case "critical":
      return "accent";
    case "high":
    case "rejected":
    case "out_of_stock":
    case "expired":
    case "cancelled":
    case "failed":
    case "refunded":
    case "partially_refunded":
    case "destructive":
      return "destructive";
    case "inactive":
    case "staff":
    default:
      return "neutral";
  }
}

type StatusBadgeProps = {
  status: string;
  label?: string;
  variant?: BadgeVariant;
  translate?: boolean;
  capitalize?: boolean;
  icon?: React.ReactNode;
  className?: string;
};

export function StatusBadge({
  status,
  label,
  variant,
  translate = true,
  capitalize = false,
  icon,
  className,
}: StatusBadgeProps) {
  const t = useText();
  const resolvedVariant = variant ?? getStatusBadgeVariant(status);
  const display = label ?? status;

  return (
    <Badge
      variant={resolvedVariant}
      className={cn(capitalize && "capitalize", className)}
    >
      {icon}
      {translate ? t(display) : display}
    </Badge>
  );
}

type StatusToggleButtonProps = {
  active: boolean;
  busy?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onToggle: () => void;
};

export function StatusToggleButton({
  active,
  busy = false,
  disabled = false,
  ariaLabel,
  onToggle,
}: StatusToggleButtonProps) {
  const t = useText();

  return (
    <button
      type="button"
      disabled={busy || disabled}
      onClick={onToggle}
      aria-label={ariaLabel}
      aria-pressed={active}
      className="inline-flex rounded-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Badge
        variant={active ? "success" : "neutral"}
        className="cursor-pointer transition hover:opacity-85"
      >
        {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {busy ? t("Saving...") : t(active ? "Active" : "Inactive")}
      </Badge>
    </button>
  );
}
