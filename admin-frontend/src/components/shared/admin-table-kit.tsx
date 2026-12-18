"use client";

import type * as React from "react";
import { useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useText } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableHead } from "@/components/ui/table";
import { cn } from "cn";

export type SortDirection = "asc" | "desc";

export const DEFAULT_ROWS_PER_PAGE = ["10", "15", "25", "50"] as const;

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function triggerFileDownload(
  content: string,
  mimeType: string,
  filename: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function SegmentedFilterTabs<T extends string>({
  ariaLabel,
  value,
  options,
  onChange,
  className,
}: {
  ariaLabel: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
  className?: string;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      onChange(options[nextIndex].value);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "mb-4 flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg bg-muted p-0.5",
        className
      )}
    >
      {options.map((option, index) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export type ColumnToggleOption<K extends string> = {
  key: K;
  label: string;
};

export function TableToolbar<K extends string = string>({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  extraFilters,
  columns,
  visibleColumns,
  onToggleColumn,
  onExportCsv,
  onExportJson,
  exportDisabled = false,
  actions,
  className,
}: {
  searchValue?: string;
  onSearchChange?: (next: string) => void;
  searchPlaceholder?: string;
  extraFilters?: React.ReactNode;
  columns?: Array<ColumnToggleOption<K>>;
  visibleColumns?: Record<K, boolean>;
  onToggleColumn?: (key: K, checked: boolean) => void;
  onExportCsv?: () => void;
  onExportJson?: () => void;
  exportDisabled?: boolean;
  actions?: React.ReactNode;
  className?: string;
}) {
  const t = useText();
  const hasExport = Boolean(onExportCsv || onExportJson);

  return (
    <div
      data-slot="table-toolbar"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {onSearchChange !== undefined ? (
          <div className="relative min-w-[200px] max-w-sm flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ltr:left-3 rtl:right-3"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchValue ?? ""}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={searchPlaceholder ?? t("Search")}
              aria-label={searchPlaceholder ?? t("Search")}
              className={cn(
                "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 ps-9 text-base shadow-xs md:text-sm",
                searchValue ? "pe-8" : ""
              )}
            />
            {searchValue ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label={t("Clear search")}
                className="absolute top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground transition hover:bg-muted hover:text-foreground ltr:right-2.5 rtl:left-2.5"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
        {extraFilters}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {columns && visibleColumns && onToggleColumn ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t("Toggle columns")}
              >
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t("Columns")}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {columns.map((col) => (
                <DropdownMenuCheckboxItem
                  key={col.key}
                  checked={visibleColumns[col.key]}
                  onCheckedChange={(checked) =>
                    onToggleColumn(col.key, checked === true)
                  }
                >
                  {col.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {hasExport ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={exportDisabled}
                aria-label={t("Export")}
              >
                <Download className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t("Export")}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {onExportCsv ? (
                <DropdownMenuItem onClick={onExportCsv}>
                  {t("Export CSV")}
                </DropdownMenuItem>
              ) : null}
              {onExportJson ? (
                <DropdownMenuItem onClick={onExportJson}>
                  {t("Export JSON")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {actions}
      </div>
    </div>
  );
}

export function SortableTableHead<K extends string>({
  column,
  label,
  activeSort,
  sortDir,
  alignEnd = false,
  onSort,
}: {
  column: K;
  label: string;
  activeSort: K | null;
  sortDir: SortDirection;
  alignEnd?: boolean;
  onSort: (column: K) => void;
}) {
  const isSorted = activeSort === column;

  return (
    <TableHead
      scope="col"
      className={cn(
        "h-10 px-2 py-0 font-medium whitespace-nowrap text-foreground",
        alignEnd ? "text-end" : "text-start"
      )}
      aria-sort={
        isSorted ? (sortDir === "asc" ? "ascending" : "descending") : undefined
      }
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className="-ms-2 inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {label}
        <span className="text-muted-foreground" aria-hidden="true">
          {!isSorted ? (
            <ArrowUpDown className="size-3.5 opacity-40" />
          ) : sortDir === "asc" ? (
            <ArrowUp className="size-3.5 text-foreground" />
          ) : (
            <ArrowDown className="size-3.5 text-foreground" />
          )}
        </span>
      </button>
    </TableHead>
  );
}

function buildPageNumbers(
  current: number,
  last: number
): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (last <= 7) {
    return Array.from({ length: last }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
  if (current > 3) pages.push("ellipsis-left");
  const start = Math.max(2, current - 1);
  const end = Math.min(last - 1, current + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (current < last - 2) pages.push("ellipsis-right");
  pages.push(last);
  return pages;
}

export function DataPagination({
  currentPage,
  lastPage,
  perPage,
  total,
  loading = false,
  onPageChange,
  onPerPageChange,
  rowsOptions = DEFAULT_ROWS_PER_PAGE,
}: {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
  rowsOptions?: readonly string[];
}) {
  const t = useText();
  const safeLast = Math.max(1, lastPage);
  const startResult = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const endResult = Math.min(total, currentPage * perPage);
  const pageNumbers = buildPageNumbers(currentPage, safeLast);

  return (
    <div
      data-slot="table-pagination"
      className="flex flex-col items-center justify-between gap-4 sm:flex-row"
    >
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span>
          {total === 0
            ? `0 ${t("results")}`
            : `${t("Showing")} ${startResult}-${endResult} ${t("of")} ${total.toLocaleString()} ${t("results")}`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {onPerPageChange ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{t("Rows")}</span>
            <Select
              value={String(perPage)}
              onValueChange={(value) => onPerPageChange(Number(value))}
            >
              <SelectTrigger
                size="sm"
                aria-label={t("Rows per page")}
                className="h-8 w-[70px] rounded-md border-input bg-transparent shadow-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rowsOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1 || loading}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            {t("Previous")}
          </Button>

          <span className="hidden sm:contents">
            {pageNumbers.map((entry) =>
              typeof entry === "number" ? (
                <Button
                  key={entry}
                  type="button"
                  variant={entry === currentPage ? "default" : "outline"}
                  size="sm"
                  disabled={loading}
                  aria-current={entry === currentPage ? "page" : undefined}
                  onClick={() => onPageChange(entry)}
                  className="min-w-8"
                >
                  {entry}
                </Button>
              ) : (
                <span
                  key={entry}
                  className="px-1.5 text-sm text-muted-foreground"
                  aria-hidden="true"
                >
                  …
                </span>
              )
            )}
          </span>

          <span className="px-2 text-sm text-muted-foreground sm:hidden">
            {currentPage} / {safeLast}
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= safeLast || loading}
            onClick={() => onPageChange(Math.min(safeLast, currentPage + 1))}
          >
            {t("Next")}
          </Button>
        </div>
      </div>
    </div>
  );
}
