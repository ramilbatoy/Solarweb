import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { LEARNING_ARTICLES } from "@/features/learning/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteConfig.url;
  const staticPages = [
    "",
    "/calculator",
    "/quick-estimate",
    "/packages",
    "/panels",
    "/batteries",
    "/inverters",
    "/roi",
    "/learn",
    "/pricing",
  ];

  return [
    ...staticPages.map((path) => ({
      url: `${base}${path}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })),
    ...LEARNING_ARTICLES.map((a) => ({
      url: `${base}/learn/${a.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
