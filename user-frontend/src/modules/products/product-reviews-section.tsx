"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Pencil,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useLocaleText } from "@/components/shared/locale-text";
import {
  fetchProductReviews,
  submitProductReview,
  updateCustomerReview,
} from "@/services/reviews";
import type {
  ProductReviewItem,
  RatingSummary,
} from "@/modules/products/products.types";
import { useAuthStore } from "@/stores/auth-store";

type ProductReviewsSectionProps = {
  productSlug: string;
  initialRating?: number;
  hasShadeVariants?: boolean;
};

const SKIN_TYPE_OPTIONS = [
  { value: "", en: "Prefer not to say", km: "មិនបញ្ជាក់" },
  { value: "Normal", en: "Normal", km: "ស្បែកធម្មតា" },
  { value: "Dry", en: "Dry", km: "ស្បែកស្ងួត" },
  { value: "Oily", en: "Oily", km: "ស្បែកខ្លាញ់" },
  { value: "Combination", en: "Combination", km: "ស្បែកចម្រុះ" },
  { value: "Sensitive", en: "Sensitive", km: "ស្បែកងាយប្រតិកម្ម" },
] as const;

export function ProductReviewsSection({
  productSlug,
  initialRating = 0,
  hasShadeVariants = false,
}: ProductReviewsSectionProps) {
  const t = useLocaleText();
  const user = useAuthStore((state) => state.user);
  const hydrateAuth = useAuthStore((state) => state.hydrate);

  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [summary, setSummary] = useState<RatingSummary>({
    average_rating: initialRating,
    reviews_count: 0,
    distribution: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 },
  });
  const [myReview, setMyReview] = useState<ProductReviewItem | null>(null);
  const [hasEligiblePurchase, setHasEligiblePurchase] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [skinType, setSkinType] = useState("");
  const [shade, setShade] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formNotice, setFormNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean) => {
      const response = await fetchProductReviews(productSlug, targetPage, 8);
      if (!response.ok || !response.payload.success || !response.payload.data) {
        setError(
          response.payload.message ||
            t("Unable to load reviews.", "មិនអាចផ្ទុកការវាយតម្លៃបានទេ។")
        );
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      const data = response.payload.data;
      setError(null);
      setSummary(data.rating_summary);
      setMyReview(data.my_review);
      setHasEligiblePurchase(data.has_eligible_purchase);
      setPage(data.meta.current_page);
      setLastPage(data.meta.last_page);
      setReviews((prev) =>
        append ? [...prev, ...data.items] : data.items
      );
      setLoading(false);
      setLoadingMore(false);
    },
    [productSlug, t]
  );

  useEffect(() => {
    let active = true;
    void hydrateAuth();
    void fetchProductReviews(productSlug, 1, 8).then((response) => {
      if (!active) return;
      if (!response.ok || !response.payload.success || !response.payload.data) {
        setError(
          response.payload.message ||
            t("Unable to load reviews.", "មិនអាចផ្ទុកការវាយតម្លៃបានទេ។")
        );
        setLoading(false);
        return;
      }
      const data = response.payload.data;
      setSummary(data.rating_summary);
      setMyReview(data.my_review);
      setHasEligiblePurchase(data.has_eligible_purchase);
      setPage(data.meta.current_page);
      setLastPage(data.meta.last_page);
      setReviews(data.items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [productSlug, hydrateAuth, t]);

  const startEditingOwn = () => {
    if (!myReview) return;
    setEditing(true);
    setRating(myReview.rating);
    setTitle(myReview.title ?? "");
    setBody(myReview.body ?? "");
    setSkinType(myReview.skin_type ?? "");
    setShade(myReview.shade ?? "");
    setFormNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (rating < 1 || rating > 5) {
      setFormNotice({
        tone: "error",
        text: t("Please choose a 1 to 5 star rating.", "សូមជ្រើសរើសផ្កាយពី ១ ដល់ ៥។"),
      });
      return;
    }

    if (title.trim().length < 2 || body.trim().length < 5) {
      setFormNotice({
        tone: "error",
        text: t(
          "Please enter a review title (min 2 chars) and comment (min 5 chars).",
          "សូមបញ្ចូលចំណងជើង និងមតិវាយតម្លៃយ៉ាងតិច ៥ តួអក្សរ។"
        ),
      });
      return;
    }

    setSubmitting(true);
    setFormNotice(null);

    const payload = {
      rating,
      title: title.trim(),
      body: body.trim(),
      skin_type: skinType.trim() || null,
      shade: shade.trim() || null,
    };

    const response =
      editing && myReview
        ? await updateCustomerReview(myReview.id, payload)
        : await submitProductReview(productSlug, payload);

    setSubmitting(false);

    if (!response.ok || !response.payload.success || !response.payload.data) {
      const errorPayload = !response.payload.success ? response.payload : null;
      const firstError = errorPayload?.errors
        ? Object.values(errorPayload.errors).flat()[0]
        : null;
      setFormNotice({
        tone: "error",
        text:
          firstError ||
          response.payload.message ||
          t("Could not submit review.", "មិនអាចបញ្ជូនការវាយតម្លៃបានទេ។"),
      });
      return;
    }

    setMyReview(response.payload.data.review);
    setEditing(false);
    setTitle("");
    setBody("");
    setSkinType("");
    setShade("");
    setFormNotice({
      tone: "success",
      text: t(
        "Thank you! Your review has been submitted and awaits admin approval.",
        "សូមអរគុណ! ការវាយតម្លៃរបស់អ្នកត្រូវបានបញ្ជូន និងកំពុងរង់ចាំការអនុម័ត។"
      ),
    });
    void loadPage(1, false);
  };

  return (
    <section
      id="customer-reviews"
      className="mt-14 border-t border-border pt-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
            {t("Customer Reviews & Ratings", "ការវាយតម្លៃពីអតិថិជន")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Verified beauty feedback from Velora Store shoppers.",
              "មតិយោបល់ពិតប្រាកដពីអតិថិជនរបស់ Velora Store។"
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="h-52 animate-pulse rounded-2xl bg-muted" />
          <div className="h-52 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-error/30 bg-error/10 p-6 text-sm text-error">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadPage(1, false);
            }}
            className="mt-3 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            {t("Retry", "ព្យាយាមម្តងទៀត")}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[340px_1fr]">
          {/* Left: Rating Summary + Distribution */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold text-navy">
                  {summary.average_rating.toFixed(1)}
                </span>
                <div>
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={`h-4 w-4 ${
                          index < Math.round(summary.average_rating)
                            ? "fill-current"
                            : ""
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t(
                      `Based on ${summary.reviews_count} approved review${summary.reviews_count === 1 ? "" : "s"}`,
                      `ផ្អែកលើការវាយតម្លៃ ${summary.reviews_count}`
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {(["5", "4", "3", "2", "1"] as const).map((starKey) => {
                  const count = summary.distribution[starKey] ?? 0;
                  const pct =
                    summary.reviews_count > 0
                      ? Math.round((count / summary.reviews_count) * 100)
                      : 0;
                  return (
                    <div
                      key={starKey}
                      className="flex items-center gap-2 text-xs"
                    >
                      <span className="w-8 font-medium text-foreground">
                        {starKey} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-muted-foreground">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Write or Edit Review Card */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <h3 className="text-base font-semibold text-navy">
                {editing
                  ? t("Edit Your Review", "កែសម្រួលការវាយតម្លៃរបស់អ្នក")
                  : t("Write a Review", "សរសេរការវាយតម្លៃ")}
              </h3>

              {!user ? (
                <div className="mt-3 space-y-3 text-sm text-muted-foreground">
                  <p>
                    {t(
                      "Sign in to share your experience with this product.",
                      "សូមចូលគណនីដើម្បីចែករំលែកបទពិសោធន៍របស់អ្នក។"
                    )}
                  </p>
                  <Link
                    href="/account"
                    className="inline-flex rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    {t("Sign in to review", "ចូលគណនីដើម្បីវាយតម្លៃ")}
                  </Link>
                </div>
              ) : myReview && !editing ? (
                <div className="mt-3 space-y-3">
                  <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      {t("Your Review Status:", "ស្ថានភាពការវាយតម្លៃរបស់អ្នក៖")}{" "}
                      <span className="uppercase text-primary">
                        {myReview.status}
                      </span>
                    </p>
                    {myReview.is_verified_purchase ? (
                      <p className="mt-1 flex items-center gap-1 text-success">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {t("Verified Purchase", "ទិញពិតប្រាកដ")}
                      </p>
                    ) : null}
                    {myReview.title ? (
                      <p className="mt-1.5 font-medium text-foreground">
                        {myReview.title}
                      </p>
                    ) : null}
                    {myReview.rejection_reason ? (
                      <p className="mt-1 text-error">
                        {t("Note:", "មូលហេតុ៖")} {myReview.rejection_reason}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={startEditingOwn}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-xs font-semibold text-foreground hover:border-primary hover:text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t("Edit Review", "កែសម្រួលការវាយតម្លៃ")}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                  <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    {hasEligiblePurchase
                      ? t(
                          "Verified buyer detected — your review will carry a Verified Purchase badge once approved.",
                          "អ្នកបានទិញទំនិញនេះរួចហើយ — ការវាយតម្លៃរបស់អ្នកនឹងមានសញ្ញា Verified Purchase។"
                        )
                      : t(
                          "Only shoppers with a completed or paid order for this item receive a Verified Purchase badge.",
                          "អតិថិជនដែលបានទិញផលិតផលនេះប៉ុណ្ណោះដែលទទួលបានសញ្ញា Verified Purchase។"
                        )}
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-foreground">
                      {t("Rating", "ពិន្ទុផ្កាយ")} *
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          aria-label={`${value} stars`}
                          className="p-0.5 text-amber-500 transition hover:scale-110"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              value <= rating
                                ? "fill-current"
                                : "text-muted-foreground/40"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="review-title-input"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      {t("Review Title", "ចំណងជើង")} *
                    </label>
                    <input
                      id="review-title-input"
                      type="text"
                      required
                      maxLength={150}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t(
                        "Sum up your experience",
                        "សង្ខេបបទពិសោធន៍របស់អ្នក"
                      )}
                      className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="review-body-input"
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      {t("Your Review", "មតិវាយតម្លៃ")} *
                    </label>
                    <textarea
                      id="review-body-input"
                      required
                      rows={4}
                      maxLength={2000}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder={t(
                        "Share texture, scent, finish, or suitability notes...",
                        "ចែករំលែកអំពីសាច់ផលិតផល ក្លិន ឬភាពសមស្របនឹងស្បែក..."
                      )}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="review-skin-type"
                        className="mb-1 block text-xs font-medium text-foreground"
                      >
                        {t("Skin Type (Optional)", "ប្រភេទស្បែក (ជម្រើស)")}
                      </label>
                      <select
                        id="review-skin-type"
                        value={skinType}
                        onChange={(e) => setSkinType(e.target.value)}
                        className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
                      >
                        {SKIN_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.en, option.km)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {hasShadeVariants ? (
                      <div>
                        <label
                          htmlFor="review-shade-input"
                          className="mb-1 block text-xs font-medium text-foreground"
                        >
                          {t("Shade / Variant (Optional)", "ពណ៌ / ជម្រើស")}
                        </label>
                        <input
                          id="review-shade-input"
                          type="text"
                          maxLength={100}
                          value={shade}
                          onChange={(e) => setShade(e.target.value)}
                          placeholder={t("e.g. 21N Ivory", "ឧ. 21N Ivory")}
                          className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                        />
                      </div>
                    ) : null}
                  </div>

                  {formNotice ? (
                    <div
                      role="status"
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                        formNotice.tone === "success"
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-error/40 bg-error/10 text-error"
                      }`}
                    >
                      {formNotice.tone === "success" ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{formNotice.text}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {editing
                        ? t("Update Review", "រក្សាទុកការកែប្រែ")
                        : t("Submit Review", "បញ្ជូនការវាយតម្លៃ")}
                    </button>
                    {editing ? (
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground"
                      >
                        {t("Cancel", "បោះបង់")}
                      </button>
                    ) : null}
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right: Approved Reviews Feed */}
          <div>
            {reviews.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <MessageSquare className="h-8 w-8 text-muted-foreground/60" />
                <p className="mt-3 text-base font-medium text-foreground">
                  {t("No approved reviews yet", "មិនទាន់មានការវាយតម្លៃនៅឡើយទេ")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(
                    "Be the first customer to review this beauty essential.",
                    "ក្លាយជាអតិថិជនដំបូងដែលវាយតម្លៃផលិតផលនេះ។"
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-border bg-card p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, index) => (
                            <Star
                              key={index}
                              className={`h-4 w-4 ${
                                index < review.rating ? "fill-current" : ""
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-sm font-semibold text-foreground">
                          {review.author_name}
                        </span>
                        {review.is_verified_purchase ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                            <ShieldCheck className="h-3 w-3" />
                            {t("Verified Purchase", "ទិញពិតប្រាកដ")}
                          </span>
                        ) : null}
                      </div>
                      {review.created_at ? (
                        <time className="text-xs text-muted-foreground">
                          {new Date(review.created_at).toLocaleDateString()}
                        </time>
                      ) : null}
                    </div>

                    {review.title ? (
                      <h4 className="mt-2.5 text-sm font-semibold text-navy">
                        {review.title}
                      </h4>
                    ) : null}
                    {review.body ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {review.body}
                      </p>
                    ) : null}

                    {(review.skin_type || review.shade) ? (
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        {review.skin_type ? (
                          <span className="rounded-md bg-muted px-2.5 py-1 text-muted-foreground">
                            {t("Skin type:", "ប្រភេទស្បែក៖")}{" "}
                            <strong className="text-foreground">
                              {review.skin_type}
                            </strong>
                          </span>
                        ) : null}
                        {review.shade ? (
                          <span className="rounded-md bg-muted px-2.5 py-1 text-muted-foreground">
                            {t("Shade:", "ពណ៌៖")}{" "}
                            <strong className="text-foreground">
                              {review.shade}
                            </strong>
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                ))}

                {page < lastPage ? (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => {
                        setLoadingMore(true);
                        void loadPage(page + 1, true);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-xs font-semibold text-foreground hover:border-primary hover:text-primary disabled:opacity-50"
                    >
                      {loadingMore ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {t("Load more reviews", "ផ្ទុកការវាយតម្លៃបន្ថែម")}
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
