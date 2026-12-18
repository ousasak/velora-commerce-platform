import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { fetchBlogPosts } from "@/services/blog";
import { LocaleText } from "@/components/shared/locale-text";

export const metadata: Metadata = {
  title: "Beauty Journal & Skincare Guides",
  description:
    "Skincare, cosmetics, and fragrance guides tailored for everyday beauty routines in Cambodia.",
};

const BLOG_CATEGORIES = [
  { key: "", en: "All Topics", km: "ទាំងអស់" },
  { key: "Skincare", en: "Skincare", km: "ថែរក្សាស្បែក" },
  { key: "Cosmetics & Makeup", en: "Cosmetics & Makeup", km: "គ្រឿងសម្អាង" },
  { key: "Perfume & Fragrance", en: "Perfume & Fragrance", km: "ទឹកអប់" },
  { key: "Product Education", en: "Product Education", km: "ចំណេះដឹងផលិតផល" },
] as const;

type BlogPageProps = {
  searchParams: Promise<{ page?: string; category?: string }>;
};

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const category = (params.category ?? "").trim();
  const catalog = await fetchBlogPosts({
    page,
    perPage: 12,
    category: category || undefined,
  });
  const currentPage = Math.min(page, catalog.lastPage);

  function buildHref(nextPage: number, nextCategory = category) {
    const query = new URLSearchParams();
    if (nextCategory) query.set("category", nextCategory);
    if (nextPage > 1) query.set("page", String(nextPage));
    const qs = query.toString();
    return qs ? `/blog?${qs}` : "/blog";
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <ScrollReveal>
        <nav className="mb-4 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            <LocaleText en="Home" km="ទំព័រដើម" />
          </Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">
            <LocaleText en="Beauty Journal" km="អត្ថបទសម្រស់" />
          </span>
        </nav>
      </ScrollReveal>

      <ScrollReveal delay={40}>
        <h1 className="text-3xl font-semibold tracking-tight text-navy">
          <LocaleText en="Beauty Journal & Guides" km="អត្ថបទថែរក្សាសម្រស់ និងការណែនាំ" />
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          <LocaleText
            en="Skincare routines, shade matching, and fragrance tips — curated for everyday confidence."
            km="គន្លឹះថែរក្សាស្បែក ការជ្រើសរើសគ្រឿងសម្អាង និងទឹកអប់ ដើម្បីភាពស្រស់ស្អាតប្រចាំថ្ងៃ។"
          />
          {catalog.total > 0
            ? (
                <>
                  {" "}
                  <LocaleText
                    en={`${catalog.total.toLocaleString()} articles · Page ${currentPage} of ${catalog.lastPage}`}
                    km={`អត្ថបទ ${catalog.total.toLocaleString()} · ទំព័រ ${currentPage} នៃ ${catalog.lastPage}`}
                  />
                </>
              )
            : ""}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {BLOG_CATEGORIES.map((item) => {
            const active = category === item.key;
            return (
              <Link
                key={item.key || "all"}
                href={buildHref(1, item.key)}
                className={`inline-flex items-center rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/60"
                }`}
              >
                <LocaleText en={item.en} km={item.km} />
              </Link>
            );
          })}
        </div>
      </ScrollReveal>

      {catalog.items.length === 0 ? (
        <ScrollReveal delay={90} className="mt-10">
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <p className="text-lg font-medium">
              <LocaleText en="Articles coming soon" km="អត្ថបទនឹងមានក្នុងពេលឆាប់ៗនេះ" />
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              <LocaleText
                en="Blog posts will appear here after seeding the catalog API."
                km="អត្ថបទនឹងបង្ហាញនៅទីនេះនៅពេលមានការបញ្ចូលទិន្នន័យ។"
              />
            </p>
          </div>
        </ScrollReveal>
      ) : (
        <>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.items.map((post, index) => (
              <ScrollReveal key={post.id} delay={(index % 3) * 80}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                    <Image
                      src={post.coverImage}
                      alt={post.title}
                      fill
                      unoptimized
                      className="object-cover transition duration-500 group-hover:scale-105"
                      sizes="(max-width: 1024px) 50vw, 33vw"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                      {post.category ? <span>{post.category}</span> : null}
                      {post.publishedAt ? (
                        <>
                          <span aria-hidden>·</span>
                          <time dateTime={post.publishedAt}>
                            {new Date(post.publishedAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </time>
                        </>
                      ) : null}
                    </div>
                    <h2 className="mt-2 text-lg font-semibold leading-snug text-navy group-hover:text-primary">
                      {post.title}
                    </h2>
                    {post.excerpt ? (
                      <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                        {post.excerpt}
                      </p>
                    ) : null}
                    <p className="mt-auto pt-4 text-xs text-muted-foreground">
                      <LocaleText en={`By ${post.authorName}`} km={`ដោយ ${post.authorName}`} />
                    </p>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>

          {catalog.lastPage > 1 ? (
            <ScrollReveal className="mt-10">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentPage > 1 ? (
                  <Link
                    href={buildHref(currentPage - 1)}
                    className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
                  >
                    <LocaleText en="Previous" km="មុន" />
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm text-muted-foreground opacity-50">
                    <LocaleText en="Previous" km="មុន" />
                  </span>
                )}
                <span className="px-3 text-sm text-muted-foreground">
                  <LocaleText
                    en={`Page ${currentPage} / ${catalog.lastPage}`}
                    km={`ទំព័រ ${currentPage} / ${catalog.lastPage}`}
                  />
                </span>
                {currentPage < catalog.lastPage ? (
                  <Link
                    href={buildHref(currentPage + 1)}
                    className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
                  >
                    <LocaleText en="Next" km="បន្ទាប់" />
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm text-muted-foreground opacity-50">
                    <LocaleText en="Next" km="បន្ទាប់" />
                  </span>
                )}
              </div>
            </ScrollReveal>
          ) : null}
        </>
      )}
    </div>
  );
}
