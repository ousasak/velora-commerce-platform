import Link from "next/link";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { fetchCategories } from "@/services/catalog";
import { CatalogErrorMessage } from "@/modules/catalog/catalog-error-message";
import { ProductImage } from "@/components/shared/product-image";
import { LocaleText } from "@/components/shared/locale-text";

export async function CategoryGrid() {
  const result = await fetchCategories();

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
      <ScrollReveal>
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              <LocaleText en="Shop by category" km="ស្វែងរកដោយប្រភេទ" />
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">
              <LocaleText en="Beauty categories" km="ប្រភេទផលិតផលសម្រស់" />
            </h2>
          </div>
          <Link
            href="/categories"
            className="text-sm font-medium text-primary hover:underline"
          >
            <LocaleText en="View all" km="មើលទាំងអស់" />
          </Link>
        </div>
      </ScrollReveal>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {result.error ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <CatalogErrorMessage />
          </div>
        ) : result.items.map((category, index) => (
          <ScrollReveal key={category.id} delay={(index % 3) * 90}>
            <Link
              href={`/products?category=${category.slug}`}
              className="group block overflow-hidden rounded-2xl"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <ProductImage
                  src={category.image}
                  alt={category.name}
                  fill
                  sizes="(max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                {category.image.trim() ? (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <h3 className="text-xl font-semibold">{category.name}</h3>
                      <p className="mt-1 text-sm text-white/80">
                        <LocaleText
                          en={`${category.productCount} products`}
                          km={`${category.productCount} មុខ`}
                        />
                      </p>
                    </div>
                  </>
                ) : null}
              </div>
              {!category.image.trim() ? (
                <div className="border border-t-0 border-slate-200 bg-card p-4">
                  <h3 className="text-lg font-semibold">{category.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <LocaleText
                      en={`${category.productCount} products`}
                      km={`${category.productCount} មុខ`}
                    />
                  </p>
                </div>
              ) : null}
            </Link>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
