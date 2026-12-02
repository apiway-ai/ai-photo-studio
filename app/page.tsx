import type { Metadata } from "next";

import { SitePageView } from "@/components/site-core/Page";
import { metadataFor } from "@/lib/site-core/metadata";
import { buildRoutes } from "@/lib/site-core/routes";
import { site } from "@/lib/site-core/site";

function home() {
  return buildRoutes(site().config)[0];
}

export async function generateMetadata(): Promise<Metadata> {
  return metadataFor(home());
}

export default function Home() {
  return <SitePageView page={home()} />;
}
