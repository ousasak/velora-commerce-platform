import type { MetadataRoute } from "next";
import { getSiteMetadataBase } from "@/lib/site-seo";
import { fetchProducts } from "@/services/catalog";
import { fetchBlogPosts } from "@/services/blog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteMetadataBase();
  const staticRoutes = ["/", "/products", "/categories", "/blog", "/contact"];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: new URL(route, siteUrl).toString(),
    changeFrequency: route === "/" ? "daily" : "weekly",
    priority: route === "/" ? 1 : 0.8,
  }));

  try {
    const [products, blog] = await Promise.all([
      fetchProducts({ perPage: 100, sort: "latest" }),
      fetchBlogPosts({ perPage: 50 }),
    ]);

    for (const product of products.items) {
      entries.push({
        url: new URL(`/products/${encodeURIComponent(product.slug)}`, siteUrl).toString(),
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }

    for (const post of blog.items) {
      entries.push({
        url: new URL(`/blog/${encodeURIComponent(post.slug)}`, siteUrl).toString(),
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  } catch {
    // Fall back to core static routes if the API is unreachable at build time.
  }

  return entries;
}
