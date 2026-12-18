"use client";

import type * as React from "react";
import { Loader2, Search, X } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";
import { useText } from "@/lib/i18n";
import { cn } from "cn";

export function FilterCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("py-4 sm:py-5", className)}>
      <CardContent className="px-4 sm:px-5">{children}</CardContent>
    </Card>
  );
}

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
};

export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: SearchFieldProps) {
  const t = useText();

  return (
    <div className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn("pl-9", value ? "pr-8" : "")}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("Close")}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function DataTableCard({
  children,
  footer,
  className,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-0 py-0", className)}>
      {children}
      {footer ? (
        <CardFooter className="border-t border-border bg-card px-4 py-3">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  );
}

export function TableLoadingRow({
  colSpan,
  message,
}: {
  colSpan: number;
  message: string;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="px-4 py-16 text-center text-muted-foreground"
      >
        <span className="inline-flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {message}
        </span>
      </TableCell>
    </TableRow>
  );
}

export function TableEmptyRow({
  colSpan,
  message,
}: {
  colSpan: number;
  message: string;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="px-4 py-16 text-center text-muted-foreground"
      >
        {message}
      </TableCell>
    </TableRow>
  );
}

type TablePaginationProps = {
  currentPage: number;
  lastPage: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
};

export function TablePagination({
  currentPage,
  lastPage,
  loading = false,
  onPageChange,
}: TablePaginationProps) {
  const t = useText();

  return (
    <div className="flex w-full items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {t("Page")} {currentPage} {t("of")} {lastPage}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        >
          {t("Previous")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= lastPage || loading}
          onClick={() => onPageChange(currentPage + 1)}
        >
          {t("Next")}
        </Button>
      </div>
    </div>
  );
}
