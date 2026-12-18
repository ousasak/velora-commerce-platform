"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Check,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
} from "lucide-react";
import { ProductCard } from "@/modules/products/product-card";
import { ProductGallery } from "@/modules/products/product-gallery";
import { ProductReviewsSection } from "@/modules/products/product-reviews-section";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import type {
  CatalogProduct,
  ProductVariant,
} from "@/modules/catalog/catalog.types";
import { useFormatMoney } from "@/hooks/use-format-money";
import { useLocaleText } from "@/components/shared/locale-text";
import { useCartStore } from "@/stores/cart-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { getProductImageUrls } from "@/modules/products/product-images";

type ProductDetailViewProps = {
  product: CatalogProduct;
  related: CatalogProduct[];
};

const HEX_COLOR_RE = /^#[0-9a-f]{3,8}$/i;

function getVariantGroupLabel(
  variants: ProductVariant[],
  t: (en: string, km: string) => string
): string {
  const keys = new Set<string>();
  for (const variant of variants) {
    if (!variant.attributeData) continue;
    for (const key of Object.keys(variant.attributeData)) {
      keys.add(key.toLowerCase());
    }
  }

  if (keys.has("volume")) return t("Select Volume", "ជ្រើសរើសចំណុះ");
  if (keys.has("shade")) return t("Select Shade", "ជ្រើសរើសពណ៌លេខ");
  if (keys.has("edition")) return t("Select Edition", "ជ្រើសរើសឈុត");
  if (keys.has("size")) return t("Select Size", "ជ្រើសរើសទំហំ");
  if (keys.has("color")) return t("Select Color", "ជ្រើសរើសពណ៌");
  return t("Select Option", "ជ្រើសរើសជម្រើស");
}

function getValidSwatchHex(variant: ProductVariant): string | null {
  const candidate =
    variant.attributeData?.hex ?? variant.attributeData?.color_hex ?? null;
  if (typeof candidate === "string" && HEX_COLOR_RE.test(candidate.trim())) {
    return candidate.trim();
  }
  return null;
}

export function ProductDetailView({ product, related }: ProductDetailViewProps) {
  const t = useLocaleText();
  const formatMoney = useFormatMoney();
  const addItem = useCartStore((state) => state.addItem);
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);
  const wishlisted = useWishlistStore((state) =>
    state.items.some((item) => item.id === product.id)
  );

  const activeVariants = (product.variants ?? []).filter((variant) => variant.isActive);
  const hasVariants = activeVariants.length > 0;
  const defaultVariant =
    activeVariants.find((variant) => variant.stockQuantity > 0) ??
    activeVariants[0] ??
    null;

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    defaultVariant ? defaultVariant.id : null
  );
  const [quantity, setQuantity] = useState(1);
  const [quantityInput, setQuantityInput] = useState("1");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedVariant = hasVariants
    ? activeVariants.find((variant) => variant.id === selectedVariantId) ??
      defaultVariant
    : null;

  const activePrice = selectedVariant ? selectedVariant.price : product.price;
  const activeCompareAtPrice = selectedVariant
    ? selectedVariant.compareAtPrice
    : product.compareAtPrice;
  const activeStock = selectedVariant
    ? selectedVariant.stockQuantity
    : product.stockLeft;
  const activeLowThreshold =
    selectedVariant?.lowStockThreshold ?? product.lowStockThreshold ?? 5;
  const activeSku = selectedVariant ? selectedVariant.sku : product.sku;

  const isUnavailable =
    (hasVariants && !selectedVariant) ||
    (typeof activeStock === "number" && activeStock <= 0);

  const discount =
    activeCompareAtPrice && activeCompareAtPrice > activePrice
      ? Math.round(
          ((activeCompareAtPrice - activePrice) / activeCompareAtPrice) * 100
        )
      : null;

  const galleryImages = getProductImageUrls(product);

  const maxQuantity =
    typeof activeStock === "number" && activeStock > 0 ? activeStock : 999;

  const clampQuantity = (value: number) =>
    Math.min(maxQuantity, Math.max(1, Math.floor(value)));

  const applyQuantity = (value: number) => {
    const next = clampQuantity(value);
    setQuantity(next);
    setQuantityInput(String(next));
  };

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant.id);
    setFeedback(null);
    const nextMax = variant.stockQuantity > 0 ? variant.stockQuantity : 1;
    const clamped = Math.min(nextMax, Math.max(1, quantity));
    setQuantity(clamped);
    setQuantityInput(String(clamped));
  };

  const handleAddToCart = () => {
    if (hasVariants && !selectedVariant) {
      setFeedback({
        type: "error",
        text: t("Please select an option first.", "សូមជ្រើសរើសជម្រើសជាមុនសិន។"),
      });
      return;
    }

    if (typeof activeStock === "number" && quantity > activeStock) {
      setFeedback({
        type: "error",
        text: t(
          `Only ${activeStock} units available in stock.`,
          `មានក្នុងស្តុកតែ ${activeStock} មុខប៉ុណ្ណោះ។`
        ),
      });
      return;
    }

    const result = addItem(product, quantity, selectedVariant);
    if (!result.ok) {
      setFeedback({
        type: "error",
        text:
          result.reason === "out_of_stock"
            ? t("This option is currently out of stock.", "ជម្រើសនេះអស់ពីស្តុកហើយ។")
            : t("This option is currently unavailable.", "ជម្រើសនេះមិនអាចប្រើបានទេ។"),
      });
      return;
    }

    const label = selectedVariant
      ? `${product.name} (${selectedVariant.name})`
      : product.name;
    setFeedback({
      type: "success",
      text: t(`Added ${label} to cart.`, `បានបន្ថែម ${label} ទៅកន្ត្រក។`),
    });
  };

  return (
    <div className="apple-reveal mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
      <nav className="apple-reveal__item mb-4 truncate text-xs text-muted-foreground sm:mb-6 sm:text-sm">
        <Link href="/" className="hover:text-foreground">
          {t("Home", "ទំព័រដើម")}
        </Link>
        <span className="mx-2">/</span>
        <Link href="/products" className="hover:text-foreground">
          {t("Products", "ទំនិញ")}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="apple-reveal__item apple-reveal__item--2 mb-4 sm:mb-6">
        {product.brand ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {product.brand}
          </p>
        ) : null}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy sm:mt-2 sm:text-4xl">
          {product.name}
        </h1>
        {activeSku ? (
          <p className="mt-1 text-xs font-mono text-muted-foreground">
            {t("SKU:", "កូដទំនិញ៖")} {activeSku}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <div className="apple-reveal__hero">
          <ProductGallery images={galleryImages} alt={product.name} discount={discount} />
        </div>

        <div className="apple-reveal__item apple-reveal__item--4 space-y-4 sm:space-y-5">
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:rounded-2xl sm:p-5">
            <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
              <span className="text-2xl font-bold sm:text-3xl">
                {formatMoney(activePrice)}
              </span>
              {activeCompareAtPrice && activeCompareAtPrice > activePrice ? (
                <span className="text-base text-muted-foreground line-through sm:text-lg">
                  {formatMoney(activeCompareAtPrice)}
                </span>
              ) : null}
            </div>

            <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-0.5 text-amber-500">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    className={`h-4 w-4 ${index < Math.round(product.rating ?? 0) ? "fill-current" : ""}`}
                  />
                ))}
              </div>
              <span>
                {t(
                  `${product.rating?.toFixed(1) ?? "0.0"} rating`,
                  `${product.rating?.toFixed(1) ?? "0.0"} ពិន្ទុ`
                )}
              </span>
            </div>

            {typeof activeStock === "number" ? (
              <p
                className={`mt-3 text-sm font-medium ${
                  activeStock <= 0
                    ? "text-error"
                    : activeStock <= activeLowThreshold
                      ? "text-accent"
                      : "text-success"
                }`}
              >
                {activeStock <= 0
                  ? t("Out of stock", "អស់ពីស្តុក")
                  : activeStock <= activeLowThreshold
                    ? t(
                        `Low stock — only ${activeStock} left`,
                        `ស្តុកជិតអស់ — នៅសល់តែ ${activeStock} មុខ`
                      )
                    : t(
                        `In stock (${activeStock} available)`,
                        `មានក្នុងស្តុក (នៅសល់ ${activeStock} មុខ)`
                      )}
              </p>
            ) : null}

            {hasVariants ? (
              <div className="mt-5 border-t border-border pt-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {getVariantGroupLabel(activeVariants, t)}
                  </span>
                  {selectedVariant ? (
                    <span className="text-xs font-semibold text-primary">
                      {selectedVariant.name}
                    </span>
                  ) : null}
                </div>
                <div
                  role="radiogroup"
                  aria-label={getVariantGroupLabel(activeVariants, t)}
                  className="flex flex-wrap gap-2"
                >
                  {activeVariants.map((variant) => {
                    const isSelected = selectedVariant?.id === variant.id;
                    const variantOutOfStock = variant.stockQuantity <= 0;
                    const swatchHex = getValidSwatchHex(variant);

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectVariant(variant)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                          isSelected
                            ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                            : variantOutOfStock
                              ? "border-border bg-muted/60 text-muted-foreground opacity-75 hover:opacity-100"
                              : "border-border bg-background text-foreground hover:border-primary/60"
                        }`}
                      >
                        {swatchHex ? (
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: swatchHex }}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className={variantOutOfStock ? "line-through" : ""}>
                          {variant.name}
                        </span>
                        {variantOutOfStock ? (
                          <span className="text-[11px] font-normal">
                            ({t("Sold out", "អស់")})
                          </span>
                        ) : isSelected ? (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="mt-5">
              <label className="mb-2 block text-sm font-medium" htmlFor="qty">
                {t("Quantity", "ចំនួន")}
              </label>
              <div className="inline-flex items-center rounded-lg border border-border">
                <button
                  type="button"
                  className="px-3 py-2 disabled:opacity-40"
                  aria-label={t("Decrease quantity", "បន្ថយចំនួន")}
                  disabled={isUnavailable || quantity <= 1}
                  onClick={() => applyQuantity(quantity - 1)}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxQuantity}
                  disabled={isUnavailable}
                  value={quantityInput}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setQuantityInput(raw);
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed) && parsed >= 1) {
                      setQuantity(clampQuantity(parsed));
                    }
                  }}
                  onBlur={() => {
                    const parsed = Number(quantityInput);
                    applyQuantity(Number.isFinite(parsed) ? parsed : quantity);
                  }}
                  className="w-14 border-x border-border bg-transparent py-2 text-center text-sm outline-none disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  className="px-3 py-2 disabled:opacity-40"
                  aria-label={t("Increase quantity", "បង្កើនចំនួន")}
                  disabled={isUnavailable || quantity >= maxQuantity}
                  onClick={() => applyQuantity(quantity + 1)}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {feedback ? (
              <p
                role="status"
                className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
                  feedback.type === "error"
                    ? "bg-error/10 text-error"
                    : "bg-success/10 text-success"
                }`}
              >
                {feedback.text}
              </p>
            ) : null}

            <button
              type="button"
              disabled={isUnavailable}
              onClick={handleAddToCart}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-foreground bg-card px-4 py-3 text-sm font-semibold uppercase tracking-wide transition hover:bg-foreground hover:text-background disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:hover:bg-card"
            >
              <ShoppingCart className="h-4 w-4" />
              {isUnavailable
                ? t("Out of stock", "អស់ពីស្តុក")
                : t("Add to Cart", "បន្ថែមទៅកន្ត្រក")}
            </button>

            <button
              type="button"
              disabled={isUnavailable}
              onClick={handleAddToCart}
              className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-[#FFC439] px-4 py-3 text-sm font-semibold text-[#003087] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("Buy Now", "ទិញឥឡូវនេះ")}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-pressed={wishlisted}
              className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition hover:bg-muted ${
                wishlisted
                  ? "font-medium text-error"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
              {wishlisted
                ? t("Saved to Wishlist", "បានរក្សាទុកក្នុងបញ្ជីចំណូលចិត្ត")
                : t("Add to Wishlist", "បន្ថែមទៅបញ្ជីចំណូលចិត្ត")}
            </button>

            <p className="mt-4 text-sm font-medium text-foreground">
              {t(
                "Free shipping on qualifying orders",
                "ដឹកជញ្ជូនឥតគិតថ្លៃសម្រាប់ការបញ្ជាទិញដែលមានលក្ខខណ្ឌ"
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-5 w-5 text-primary" />
              {t("Shop safely", "ទិញទំនិញដោយសុវត្ថិភាព")}
            </div>
            <p className="text-sm text-muted-foreground">
              {t(
                "Secure your shopping experience with trusted payment methods and easy returns on eligible items.",
                "ទិញទំនិញដោយមានសុវត្ថិភាពតាមរយៈវិធីបង់ប្រាក់ដែលគួរឱ្យទុកចិត្ត និងអាចប្រគល់ទំនិញវិញបានយ៉ាងងាយស្រួលតាមលក្ខខណ្ឌ។"
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                {
                  label: "KHQR",
                  src: "/assets/payments/khqr.webp",
                },
                {
                  label: "ABA PayWay",
                  src: "/assets/payments/aba-payway.svg",
                },
              ].map((method) => (
                <span
                  key={method.label}
                  className="inline-flex h-8 items-center rounded border border-border bg-background px-2"
                  title={method.label}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={method.src}
                    alt={method.label}
                    className="h-5 w-auto object-contain"
                  />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ScrollReveal as="section" variant="apple" className="mt-12 max-w-3xl space-y-8">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
            {product.name}
          </h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
            {product.description ||
              (product.brand
                ? t(
                    `Experience premium quality with the ${product.name} from ${product.brand}. Designed for everyday beauty routines with a refined finish and reliable formula.`,
                    `ស្វែងយល់ពីគុណភាពល្អរបស់ ${product.name} ពី ${product.brand}។ រចនាឡើងសម្រាប់ការថែរក្សាសម្រស់ប្រចាំថ្ងៃ ជាមួយនឹងគុណភាពជឿទុកចិត្តបាន។`
                  )
                : t(
                    `Experience premium quality with the ${product.name}. Designed for everyday beauty routines with a refined finish and reliable formula.`,
                    `ស្វែងយល់ពីគុណភាពល្អរបស់ ${product.name}។ រចនាឡើងសម្រាប់ការថែរក្សាសម្រស់ប្រចាំថ្ងៃ ជាមួយនឹងគុណភាពជឿទុកចិត្តបាន។`
                  ))}
          </p>
        </div>

        <div className="border-t border-border pt-8">
          <h3 className="text-xl font-semibold text-navy">
            {t("Highlights", "ចំណុចសំខាន់ៗ")}
          </h3>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            {product.brand ? (
              <li>
                <strong className="text-foreground">
                  {t("Trusted brand:", "ម៉ាកដែលគួរឱ្យទុកចិត្ត៖")}
                </strong>{" "}
                {product.brand}
              </li>
            ) : null}
            <li>
              <strong className="text-foreground">
                {t("Customer rating:", "ការវាយតម្លៃពីអតិថិជន៖")}
              </strong>{" "}
              {product.rating?.toFixed(1) ?? t("N/A", "មិនមានទិន្នន័យ")} / 5
            </li>
            <li>
              <strong className="text-foreground">
                {t("Fast delivery options", "ជម្រើសដឹកជញ្ជូនរហ័ស")}
              </strong>{" "}
              {t("available at checkout", "មាននៅពេលទូទាត់")}
            </li>
            <li>
              <strong className="text-foreground">
                {t("Easy returns", "ការប្រគល់ទំនិញវិញងាយស្រួល")}
              </strong>{" "}
              {t("on eligible purchases", "សម្រាប់ការទិញដែលមានលក្ខខណ្ឌ")}
            </li>
          </ul>
        </div>
      </ScrollReveal>

      <ProductReviewsSection
        productSlug={product.slug}
        initialRating={product.rating ?? 0}
        hasShadeVariants={activeVariants.some((variant) =>
          Boolean(
            variant.attributeData?.shade ||
              variant.attributeData?.color ||
              product.category.includes("cosmetics")
          )
        )}
      />

      {related.length > 0 ? (
        <section className="mt-14">
          <ScrollReveal variant="apple">
            <h2 className="mb-6 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
              {t("You might also like", "អ្នកប្រហែលជាចូលចិត្តទំនិញទាំងនេះផងដែរ")}
            </h2>
          </ScrollReveal>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((item, index) => (
              <ScrollReveal key={item.id} variant="apple" delay={(index % 4) * 90}>
                <ProductCard product={item} />
              </ScrollReveal>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
