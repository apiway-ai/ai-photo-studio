import type { MetadataRoute } from "next";

import { blog } from "@/blog.config";
import { buildRoutes } from "@/lib/site-core/routes";
import { absolute, site } from "@/lib/site-core/site";

export const dynamic = "force-dynamic";

/** The site's pages — home, a page per feature, the plans, contacts, the documents (as site-core lists them) — and the blog with its articles. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...buildRoutes(site().config).map((p) => ({
      url: absolute(p.path),
      lastModified: now,
      changeFrequency: p.kind === "legal" ? ("yearly" as const) : ("monthly" as const),
      priority: p.kind === "home" ? 1 : p.kind === "feature" || p.kind === "pricing" ? 0.8 : p.kind === "legal" ? 0.2 : 0.6,
    })),
    ...(blog.posts.length ? [{ url: absolute("/blog"), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 }] : []),
    ...blog.posts.map((p) => ({ url: absolute(`/blog/${p.slug}`), lastModified: new Date(p.date), changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
