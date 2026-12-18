"use client";

import Link from "next/link";
import type * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "cn";

type StatCardProps = {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  toneClassName?: string;
  href?: string;
  className?: string;
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  toneClassName = "bg-muted text-primary",
  href,
  className,
}: StatCardProps) {
  const content = (
    <Card
      className={cn(
        "h-full py-4 transition",
        href && "hover:border-primary/50 hover:shadow-sm",
        className
      )}
    >
      <CardContent className="px-5">
        <div
          className={cn(
            "mb-3 inline-flex size-10 items-center justify-center rounded-md",
            toneClassName
          )}
        >
          {icon}
        </div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
        {hint ? (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full focus-visible:outline-none">
        {content}
      </Link>
    );
  }

  return content;
}

type InfoCardProps = {
  label: string;
  value: string;
  hint?: string;
  emphasize?: boolean;
  className?: string;
};

export function InfoCard({
  label,
  value,
  hint,
  emphasize = false,
  className,
}: InfoCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-muted/45 px-4 py-3",
        className
      )}
    >
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 text-foreground",
          emphasize ? "text-base font-semibold" : "font-semibold"
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
