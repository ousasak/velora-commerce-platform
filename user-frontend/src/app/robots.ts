import type { MetadataRoute } from "next";
import { getSiteMetadataBase } from "@/lib/site-seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteMetadataBase();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/account/", "/checkout/", "/wishlist/"],
      },
    ],
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
