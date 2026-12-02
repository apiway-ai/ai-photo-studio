import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SitePageView } from "@/components/site-core/Page";
import { metadataFor } from "@/lib/site-core/metadata";
import { findPage } from "@/lib/site-core/routes";
import { site } from "@/lib/site-core/site";

type Props = { params: Promise<{ slug: string[] }> };

async function pageOf(props: Props) {
  const { slug } = await props.params;
  return findPage(site().config, "/" + slug.map(decodeURIComponent).join("/"));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await pageOf(props);
  return page ? metadataFor(page) : { robots: { index: false } };
}

/** Every page of the site but the home: services, cases, prices, contacts, documents (lib/site-core/routes.ts). */
export default async function SitePage(props: Props) {
  const page = await pageOf(props);
  if (!page) notFound();
  return <SitePageView page={page} />;
}
