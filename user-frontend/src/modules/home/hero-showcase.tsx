"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductCard } from "@/modules/products/product-card";
import { CatalogErrorMessage } from "@/modules/catalog/catalog-error-message";
import { useLocaleText } from "@/components/shared/locale-text";
import type { CatalogCategory, CatalogProduct } from "@/modules/catalog/catalog.types";

type HeroShowcaseProps = {
  categories: CatalogCategory[];
  featuredProducts: CatalogProduct[];
  allProducts: CatalogProduct[];
  error?: boolean;
};

const INITIAL_VISIBLE_COUNT = 12;

export function HeroShowcase({
  categories,
  featuredProducts,
  allProducts,
  error = false,
}: HeroShowcaseProps) {
  const t = useLocaleText();
  const [selectedSlug, setSelectedSlug] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_VISIBLE_COUNT);

  function selectCategory(slug: string) {
    setSelectedSlug(slug);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }

  const activeCategory = useMemo(
    () => categories.find((category) => category.slug === selectedSlug) ?? null,
    [categories, selectedSlug]
  );

  const visibleProducts = useMemo(() => {
    if (selectedSlug === "all") {
      return featuredProducts;
    }

    return allProducts.filter(
      (product) => product.category.toLowerCase() === selectedSlug.toLowerCase()
    );
  }, [allProducts, featuredProducts, selectedSlug]);

  const displayedProducts = useMemo(
    () => visibleProducts.slice(0, visibleCount),
    [visibleProducts, visibleCount]
  );

  const hasMore = visibleProducts.length > visibleCount;

  const viewMoreHref =
    selectedSlug === "all"
      ? "/products"
      : `/products?category=${encodeURIComponent(selectedSlug)}`;

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-noir">
        <div className="smoke-layer smoke-1" aria-hidden="true" />
        <div className="smoke-layer smoke-2" aria-hidden="true" />
        <div className="smoke-layer smoke-3" aria-hidden="true" />

        <div className="container-lux relative z-10 py-10 lg:py-14">
          <div className="text-center">
            <p
              className="text-3xl font-bold leading-relaxed text-gradient-gold sm:text-4xl lg:text-5xl"
              lang="km"
            >
              វេឡូរ៉ា ស្ទ័រ
            </p>
            <h1 className="mt-2 whitespace-nowrap font-serif text-[clamp(0.9rem,4.5vw,1.5rem)] uppercase tracking-[0.08em] text-[#7D5A1C] dark:text-gold-champagne sm:text-3xl sm:tracking-[0.12em] lg:text-4xl">
              Velora Store &amp; Perfume
            </h1>
            <div className="gold-divider" />
          </div>

          <div
            className="-mx-4 mt-8 overflow-x-auto px-4 sm:mx-0 sm:px-0"
            role="tablist"
            aria-label={t("Product categories", "ប្រភេទផលិតផល")}
          >
            <div className="flex min-w-max justify-start gap-2 sm:min-w-0 sm:flex-wrap sm:justify-center sm:gap-3">
              <button
                type="button"
                role="tab"
                aria-selected={selectedSlug === "all"}
                onClick={() => selectCategory("all")}
                className={`cursor-pointer rounded-full border-2 px-5 py-2 text-sm font-semibold tracking-wide whitespace-nowrap transition sm:text-base ${
                  selectedSlug === "all"
                    ? "border-gold bg-gold text-white dark:text-noir"
                    : "border-gold/40 bg-white/75 text-[#855E17] hover:border-gold hover:text-gold dark:bg-transparent dark:text-gold-champagne dark:hover:text-gold"
                }`}
              >
                {t("All", "ទាំងអស់")}
              </button>

              {categories.map((category) => {
                const isSelected = selectedSlug === category.slug;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => selectCategory(category.slug)}
                    className={`cursor-pointer rounded-full border-2 px-5 py-2 text-sm font-semibold tracking-wide whitespace-nowrap transition sm:text-base ${
                      isSelected
                        ? "border-gold bg-gold text-white dark:text-noir"
                        : "border-gold/40 bg-white/75 text-[#855E17] hover:border-gold hover:text-gold dark:bg-transparent dark:text-gold-champagne dark:hover:text-gold"
                    }`}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        className="border-t border-gold/15 bg-lux-surface-alt py-10 transition-colors duration-300 lg:py-14"
        role="tabpanel"
        aria-label={activeCategory ? activeCategory.name : t("Popular Picks", "ផលិតផលពេញនិយម")}
      >
        <div className="container-lux">
          <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {error ? (
              <div className="col-span-full">
                <CatalogErrorMessage />
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="col-span-full rounded-xl border border-gold/20 bg-lux-card px-6 py-12 text-center text-sm text-lux-muted">
                {t(
                  "No products available in this category yet.",
                  "មិនទាន់មានផលិតផលក្នុងប្រភេទនេះនៅឡើយទេ។"
                )}
              </div>
            ) : (
              displayedProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  priority={index < 4}
                />
              ))
            )}
          </div>

          {!error && visibleProducts.length > 0 ? (
            <div className="mt-8 text-center">
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + INITIAL_VISIBLE_COUNT)}
                  className="btn-outline"
                >
                  {t("Show more", "មើលបន្ថែម")}
                </button>
              ) : (
                <Link href={viewMoreHref} className="btn-outline">
                  {t("Show more", "មើលបន្ថែម")}
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
