"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck, Star, XCircle } from "lucide-react";
import { formatDate } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { approveReview, loadReviews, rejectReview } from "@/services/reviews";
import { useAuthStore } from "@/stores/auth-store";
import {
  DataPagination,
  escapeCsvCell,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusBadge,
  TableEmptyRow,
  TableLoadingRow,
  TableToolbar,
  triggerFileDownload,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminReview } from "@/modules/reviews/reviews.types";

function canModerateReviews(roleSlugs: string[]) {
  return roleSlugs.includes("super-admin") || roleSlugs.includes("admin");
}

export function ReviewsManager() {
  const t = useText();
  const language = useLanguage();
  const user = useAuthStore((state) => state.user);
  const roleSlugs = useMemo(
    () => user?.roles?.map((role) => role.slug) ?? [],
    [user]
  );
  const canModerate = canModerateReviews(roleSlugs);

  const [items, setItems] = useState<AdminReview[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [ratingFilter, setRatingFilter] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminReview | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const fetchReviews = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    if (ratingFilter) params.set("rating", ratingFilter);

    try {
      const data = await loadReviews(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load reviews.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, statusFilter, ratingFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void fetchReviews();
    });
    return () => {
      active = false;
    };
  }, [fetchReviews]);

  async function handleApprove(review: AdminReview) {
    if (!canModerate || busy) return;
    setBusy(true);
    setModalError(null);
    setNotice(null);
    try {
      const updated = await approveReview(review.id);
      if (selected?.id === review.id) setSelected(updated);
      setNotice(t("Review approved and published."));
      await fetchReviews();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Unable to approve review."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!selected || !canModerate || busy) return;
    if (!rejectReason.trim() || rejectReason.trim().length < 3) {
      setModalError(t("Please enter a rejection reason."));
      return;
    }
    setBusy(true);
    setModalError(null);
    setNotice(null);
    try {
      const updated = await rejectReview(selected.id, rejectReason.trim());
      setSelected(updated);
      setRejectReason("");
      setNotice(t("Review rejected."));
      await fetchReviews();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Unable to reject review."
      );
    } finally {
      setBusy(false);
    }
  }

  function exportReviews(format: "csv" | "json") {
    if (items.length === 0) return;
    if (format === "json") {
      triggerFileDownload(
        JSON.stringify(items, null, 2),
        "application/json;charset=utf-8",
        "reviews.json"
      );
    } else {
      const headers = ["ID", "Product", "Customer", "Rating", "Title", "Status", "Created"];
      const rows = items.map((review) =>
        [
          review.id,
          review.product?.name ?? `#${review.product_id}`,
          review.author_name,
          review.rating,
          review.title ?? "",
          review.status,
          review.created_at ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "reviews.csv"
      );
    }
    setNotice("Exported reviews.");
  }

  return (
    <div data-slot="page-transition">
      <PageHeader
        title={t("Reviews")}
        description={t(
          "Moderate customer beauty reviews, verify purchase badges, and keep storefront ratings accurate."
        )}
      />

      <SegmentedFilterTabs
        ariaLabel={t("All statuses")}
        value={statusFilter}
        options={[
          { value: "", label: t("All") },
          { value: "pending", label: t("pending") },
          { value: "approved", label: t("approved") },
          { value: "rejected", label: t("rejected") },
        ]}
        onChange={(next) => {
          setPage(1);
          setStatusFilter(next);
        }}
      />

      <div className="space-y-4">
        <TableToolbar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t("Search product, reviewer, or comment...")}
          extraFilters={
            <NativeSelect
              size="sm"
              aria-label={t("All ratings")}
              value={ratingFilter}
              onChange={(event) => {
                setPage(1);
                setRatingFilter(event.target.value);
              }}
              className="w-auto max-w-[150px]"
            >
              <NativeSelectOption value="">{t("All ratings")}</NativeSelectOption>
              {[5, 4, 3, 2, 1].map((stars) => (
                <NativeSelectOption key={stars} value={stars}>
                  {stars} ★
                </NativeSelectOption>
              ))}
            </NativeSelect>
          }
          onExportCsv={() => exportReviews("csv")}
          onExportJson={() => exportReviews("json")}
          exportDisabled={items.length === 0}
        />

        <NoticeAlert
          message={notice}
          variant="info"
          onDismiss={() => setNotice(null)}
        />
        <NoticeAlert message={error} variant="destructive" />

        <div
          role="region"
          aria-label={t("Reviews")}
          tabIndex={0}
          className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Table>
            <caption className="sr-only">{t("Reviews")}</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("Product")}</TableHead>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Rating")}</TableHead>
                <TableHead>{t("Review")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableLoadingRow colSpan={5} message={t("Loading reviews...")} />
              ) : items.length === 0 ? (
                <TableEmptyRow colSpan={5} message={t("No reviews found.")} />
              ) : (
                items.map((review) => (
                  <TableRow
                    key={review.id}
                    onClick={() => {
                      setSelected(review);
                      setRejectReason("");
                      setModalError(null);
                    }}
                    className="cursor-pointer"
                  >
                    <TableCell>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelected(review);
                          setRejectReason("");
                          setModalError(null);
                        }}
                        className="block rounded-xs text-start text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {review.product?.name ?? `#${review.product_id}`}
                      </button>
                      <p className="text-xs text-muted-foreground">
                        {review.created_at
                          ? formatDate(review.created_at, language, {
                              includeTime: true,
                            })
                          : ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">
                        {review.author_name}
                      </p>
                      {review.is_verified_purchase ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                          <ShieldCheck className="size-3" aria-hidden="true" />
                          {t("Verified Purchase")}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                        {review.rating} <Star className="size-3.5 fill-current" />
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal">
                      <p className="truncate font-medium text-foreground">
                        {review.title ?? "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {review.body ?? ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={review.status} capitalize />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("Loading reviews...")}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
              {t("No reviews found.")}
            </div>
          ) : (
            items.map((review) => (
              <div
                key={review.id}
                onClick={() => {
                  setSelected(review);
                  setRejectReason("");
                  setModalError(null);
                }}
                className="cursor-pointer space-y-2 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {review.product?.name ?? `#${review.product_id}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {review.author_name}
                    </p>
                  </div>
                  <StatusBadge status={review.status} capitalize />
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-500">
                    {review.rating} <Star className="size-3.5 fill-current" />
                  </span>
                  {review.is_verified_purchase ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                      <ShieldCheck className="size-3" aria-hidden="true" />
                      {t("Verified Purchase")}
                    </span>
                  ) : null}
                </div>
                <p className="text-sm font-medium text-foreground">
                  {review.title ?? "—"}
                </p>
                {review.body ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {review.body}
                  </p>
                ) : null}
              </div>
            ))
          )}
        </div>

        <DataPagination
          currentPage={meta.current_page}
          lastPage={meta.last_page}
          perPage={perPage}
          total={meta.total}
          loading={loading}
          onPageChange={setPage}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
        />
      </div>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !busy) setSelected(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selected?.title ?? t("Review detail")}</DialogTitle>
            <DialogDescription>
              {selected?.product?.name ?? ""} · {selected?.author_name ?? ""}
            </DialogDescription>
          </DialogHeader>

          {selected ? (
            <div className="space-y-4">
              <NoticeAlert message={modalError} variant="destructive" />

              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={selected.status} capitalize />
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-500">
                  {selected.rating} / 5 <Star className="size-4 fill-current" />
                </span>
                {selected.is_verified_purchase ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                    <ShieldCheck className="size-3.5" />
                    {t("Verified Purchase")}
                  </span>
                ) : null}
              </div>

              <p className="rounded-xl border border-border bg-muted/35 p-4 text-sm text-foreground">
                {selected.body}
              </p>

              {(selected.skin_type || selected.shade) ? (
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {selected.skin_type ? (
                    <span className="rounded-md bg-muted px-2.5 py-1">
                      {t("Skin type")}: {selected.skin_type}
                    </span>
                  ) : null}
                  {selected.shade ? (
                    <span className="rounded-md bg-muted px-2.5 py-1">
                      {t("Shade")}: {selected.shade}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {selected.rejection_reason ? (
                <p className="text-xs text-destructive">
                  {t("Rejection reason")}: {selected.rejection_reason}
                </p>
              ) : null}

              {canModerate ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-4">
                  <FormField
                    label="Rejection reason (required if rejecting)"
                    htmlFor="rev-reject-reason"
                  >
                    <Input
                      id="rev-reject-reason"
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      placeholder={t("Spam, unrelated content, profanity...")}
                      className="bg-card"
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleApprove(selected)}
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      {t("Approve review")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void handleReject()}
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      {t("Reject review")}
                    </Button>
                  </div>
                </div>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelected(null)}
                  disabled={busy}
                >
                  {t("Close")}
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
