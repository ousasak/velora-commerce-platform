"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { type CatalogProduct } from "@/modules/catalog/catalog.types";
import { useFormatMoney } from "@/hooks/use-format-money";
import { useCartStore } from "@/stores/cart-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { ProductImage } from "@/components/shared/product-image";
import { getProductImageUrls } from "@/modules/products/product-images";
import { useLocaleText } from "@/components/shared/locale-text";

type ProductCardProps = {
  product: CatalogProduct;
  priority?: boolean;
};

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const t = useLocaleText();
  const formatMoney = useFormatMoney();
  const addItem = useCartStore((state) => state.addItem);
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);
  const productImages = getProductImageUrls(product);
  const wishlisted = useWishlistStore((state) =>
    state.items.some((item) => item.id === product.id)
  );

  const activeVariants = (product.variants ?? []).filter((variant) => variant.isActive);
  const defaultVariant =
    activeVariants.find((variant) => variant.stockQuantity > 0) ??
    activeVariants[0] ??
    null;

  const displayPrice = defaultVariant ? defaultVariant.price : product.price;
  const displayCompareAtPrice = defaultVariant
    ? defaultVariant.compareAtPrice
    : product.compareAtPrice;
  const displayStock = defaultVariant
    ? defaultVariant.stockQuantity
    : product.stockLeft;
  const lowThreshold =
    defaultVariant?.lowStockThreshold ?? product.lowStockThreshold ?? 5;
  const isOutOfStock =
    activeVariants.length > 0
      ? activeVariants.every((variant) => variant.stockQuantity <= 0)
      : typeof displayStock === "number" && displayStock <= 0;

  const discount =
    displayCompareAtPrice && displayCompareAtPrice > displayPrice
      ? Math.round(((displayCompareAtPrice - displayPrice) / displayCompareAtPrice) * 100)
      : null;

  const subtitleLabel =
    product.category?.trim().replace(/-/g, " ") || product.brand?.trim() || null;
  const ratingValue =
    typeof product.rating === "number" && Number.isFinite(product.rating) && product.rating > 0
      ? Math.min(5, Math.max(0, product.rating))
      : null;
  const filledStars = ratingValue ? Math.round(ratingValue) : 0;

  return (
    <article className="card-lux group flex h-full flex-col overflow-hidden">
      <div className="relative overflow-hidden bg-ivory">
        <Link href={`/products/${product.slug}`} className="relative block aspect-[4/5] w-full">
          <ProductImage
            src={productImages[0]}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
            priority={priority}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        {discount ? (
          <span className="absolute left-3 top-3 rounded-full border border-gold/40 bg-[#141414]/90 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gold-champagne">
            -{discount}%
          </span>
        ) : null}

        <button
          type="button"
          aria-label={
            wishlisted
              ? t(`Remove ${product.name} from wishlist`, `ដក ${product.name} ចេញពីបញ្ជីចំណូលចិត្ត`)
              : t(`Save ${product.name} to wishlist`, `រក្សាទុក ${product.name} ក្នុងបញ្ជីចំណូលចិត្ត`)
          }
          aria-pressed={wishlisted}
          onClick={(event) => {
            event.preventDefault();
            toggleWishlist(product);
          }}
          className={`absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border bg-white transition duration-200 hover:scale-110 hover:border-gold hover:text-gold active:scale-95 ${
            wishlisted ? "border-gold text-gold" : "border-line text-ink"
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {subtitleLabel ? (
          <p className="label-caps truncate capitalize text-lux-gold-text/80">
            {subtitleLabel}
          </p>
        ) : null}

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-serif text-base leading-snug text-lux-ink transition hover:text-gold sm:text-lg"
        >
          {product.name}
        </Link>

        {ratingValue ? (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className="stars" aria-hidden="true">
              {"★".repeat(filledStars)}
              {filledStars < 5 ? (
                <span className="text-lux-subtle/40">{"★".repeat(5 - filledStars)}</span>
              ) : null}
            </span>
            <span className="text-lux-subtle">{ratingValue.toFixed(1)}</span>
          </div>
        ) : null}

        {isOutOfStock ? (
          <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-gold/25 bg-lux-panel px-2.5 py-0.5 text-[11px] font-medium text-lux-muted">
            {t("Out of stock", "អស់ពីស្តុក")}
          </span>
        ) : typeof displayStock === "number" && displayStock <= lowThreshold ? (
          <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-lux-gold-text">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            {t(`Only ${displayStock} left`, `នៅសល់តែ ${displayStock} មុខ`)}
          </span>
        ) : null}

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-lg font-semibold text-lux-gold-text">
              {formatMoney(displayPrice)}
            </span>
            {displayCompareAtPrice && displayCompareAtPrice > displayPrice ? (
              <span className="text-xs text-lux-subtle line-through">
                {formatMoney(displayCompareAtPrice)}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => addItem(product, 1, defaultVariant)}
          className="btn-gold mt-4 w-full px-3 py-2 text-[12px] sm:px-7 sm:py-3.5 sm:text-[14px]"
        >
          {isOutOfStock ? t("Out of stock", "អស់ពីស្តុក") : t("Add to Cart", "បន្ថែមទៅកន្ត្រក")}
        </button>
      </div>
    </article>
  );
}
