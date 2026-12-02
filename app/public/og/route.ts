import { ogImage } from "@/lib/site-core/images";
import { buildRoutes, findPage } from "@/lib/site-core/routes";
import { pageMeta } from "@/lib/site-core/seo";
import { site } from "@/lib/site-core/site";

/** The social picture of a page: /public/og?p=/uslugi/… (open without sign-in, so messengers can fetch it). */
export async function GET(request: Request) {
  const { config } = site();
  const p = new URL(request.url).searchParams.get("p") ?? "/";
  const page = findPage(config, p) ?? buildRoutes(config)[0];
  const meta = pageMeta(config, page);
  return ogImage(meta, meta.h1);
}
