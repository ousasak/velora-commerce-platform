import type { Metadata } from "next";
import { ActivitiesMarquee } from "@/modules/home/activities-marquee";
import { CommunityNewsletterSection } from "@/modules/home/community-newsletter-section";
import { FragranceGradesSection } from "@/modules/home/fragrance-grades-section";
import { HeroShowcase } from "@/modules/home/hero-showcase";
import { OriginStorySection } from "@/modules/home/origin-story-section";
import { SignatureScentSection } from "@/modules/home/signature-scent-section";
import { TestimonialsSection } from "@/modules/home/testimonials-section";
import { TrustBar } from "@/modules/home/trust-bar";
import { VideoBanner } from "@/modules/home/video-banner";
import { fetchCategories, fetchProducts } from "@/services/catalog";
import { fetchStoreActivities } from "@/services/site-content";
import { generateHomePageMetadata } from "@/lib/site-seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateHomePageMetadata();
}

export default async function HomePage() {
  const [featured, catalog, categories, activities] = await Promise.all([
    fetchProducts({ featured: true, perPage: 20, sort: "latest" }),
    fetchProducts({ perPage: 50, sort: "latest" }),
    fetchCategories(),
    fetchStoreActivities(),
  ]);

  const featuredIds = new Set(featured.items.map((product) => product.id));
  const popularStyles = [
    ...featured.items,
    ...catalog.items.filter((product) => !featuredIds.has(product.id)),
  ].slice(0, 20);

  return (
    <>
      <HeroShowcase
        categories={categories.error ? [] : categories.items}
        featuredProducts={catalog.error ? [] : popularStyles}
        allProducts={catalog.error ? [] : catalog.items}
        error={catalog.error}
      />
      <ActivitiesMarquee activities={activities} />
      <SignatureScentSection />
      <FragranceGradesSection />
      <TrustBar />
      <VideoBanner />
      <OriginStorySection />
      <TestimonialsSection />
      <CommunityNewsletterSection />
    </>
  );
}
