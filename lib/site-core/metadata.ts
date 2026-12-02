/**
 * The full meta set of a page for Next's `generateMetadata`: title, description, canonical, robots
 * (noindex on the preview, on sample content and on the Apiway address of a site with its own
 * domain), Open Graph with an absolute og:image of the page, Twitter card, search-console tokens.
 */
import type { Metadata } from "next";

import type { SitePage } from "./routes";
import { pageMeta } from "./seo";
import { absolute, indexable, site, siteUrl } from "./site";

export function ogImagePath(page: SitePage): string {
  return `/public/og?p=${encodeURIComponent(page.path)}`;
}

export async function metadataFor(page: SitePage): Promise<Metadata> {
  const { config, loc } = site();
  const meta = pageMeta(config, page);
  const url = absolute(page.path === "/" ? "/" : page.path);
  const image = absolute(ogImagePath(page));
  const index = await indexable();
  return {
    metadataBase: new URL(siteUrl()),
    title: { absolute: meta.title },
    description: meta.description,
    alternates: { canonical: url },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      url,
      title: meta.title,
      description: meta.description,
      siteName: config.business.name,
      locale: `${loc.lang}_${loc.country}`,
      images: [{ url: image, width: 1200, height: 630, alt: meta.h1 }],
    },
    twitter: { card: "summary_large_image", title: meta.title, description: meta.description, images: [image] },
    verification: {
      google: config.verification.google,
      yandex: config.verification.yandex,
    },
  };
}
