"use client";

import Link from "next/link";
import type * as React from "react";
import { Button, type buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

type TableRowActionsProps = {
  children: React.ReactNode;
  className?: string;
};

/**
 * Shared right-aligned action container for admin table rows and cards.
 */
export function TableRowActions({ children, className }: TableRowActionsProps) {
  return (
    <div className={cn("flex items-center justify-end gap-1", className)}>
      {children}
    </div>
  );
}

type TableActionButtonProps = {
  icon: React.ReactNode;
  label: string;
  href?: string;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  disabled?: boolean;
  className?: string;
};

/**
 * Uniform icon-sm square action button used across admin data tables.
 */
export function TableActionButton({
  icon,
  label,
  href,
  onClick,
  variant = "outline",
  disabled = false,
  className,
}: TableActionButtonProps) {
  if (href) {
    return (
      <Button
        type="button"
        size="icon-sm"
        variant={variant}
        asChild
        className={className}
      >
        <Link href={href} aria-label={label} title={label}>
          {icon}
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="icon-sm"
      variant={variant}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={className}
    >
      {icon}
    </Button>
  );
}
