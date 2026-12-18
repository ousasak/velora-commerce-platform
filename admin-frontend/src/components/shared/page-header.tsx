"use client";

import Link from "next/link";
import type * as React from "react";
import { ChevronRight } from "lucide-react";
import { useText } from "@/lib/i18n";
import { cn } from "cn";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

type PageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  breadcrumb?: BreadcrumbItem[];
  showDashboardRoot?: boolean;
  eyebrow?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  breadcrumb,
  showDashboardRoot = true,
  eyebrow,
  icon,
  actions,
  className,
}: PageHeaderProps) {
  const t = useText();

  const trail: BreadcrumbItem[] | null = breadcrumb
    ? showDashboardRoot
      ? [{ label: t("Dashboard"), href: "/dashboard" }, ...breadcrumb]
      : breadcrumb
    : typeof title === "string" && showDashboardRoot
      ? [{ label: t("Dashboard"), href: "/dashboard" }, { label: title }]
      : null;

  return (
    <div className={cn("mb-6", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          {trail && trail.length > 0 ? (
            <nav aria-label="breadcrumb" data-slot="breadcrumb">
              <ol
                data-slot="breadcrumb-list"
                className="flex flex-wrap items-center gap-1.5 text-sm break-words text-muted-foreground sm:gap-2.5"
              >
                {trail.map((item, idx) => {
                  const isLast = idx === trail.length - 1;
                  return (
                    <li
                      key={`${item.label}-${idx}`}
                      className="inline-flex items-center gap-1.5 sm:gap-2.5"
                    >
                      {idx > 0 ? (
                        <span
                          data-slot="breadcrumb-separator"
                          role="presentation"
                          aria-hidden="true"
                          className="[&>svg]:size-3.5"
                        >
                          <ChevronRight aria-hidden="true" />
                        </span>
                      ) : null}
                      {item.href && !isLast ? (
                        <Link
                          data-slot="breadcrumb-link"
                          href={item.href}
                          className="transition-colors hover:text-foreground"
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <span
                          data-slot="breadcrumb-page"
                          role="link"
                          aria-disabled="true"
                          aria-current={isLast ? "page" : undefined}
                          className="font-normal text-foreground"
                        >
                          {item.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          ) : null}

          {eyebrow ? (
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              {icon}
              <span>{eyebrow}</span>
            </div>
          ) : null}

          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>

          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
