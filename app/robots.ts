import type { MetadataRoute } from "next";

import { absolute, indexable } from "@/lib/site-core/site";

export const dynamic = "force-dynamic";

/** Open to search engines — except the preview, sample content and the Apiway address of a site with its own domain. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await indexable())) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/public/site/"] }, sitemap: absolute("/sitemap.xml") };
}
