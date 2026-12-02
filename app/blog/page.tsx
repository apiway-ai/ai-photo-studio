import type { Metadata } from "next";

import { Section } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { dateText } from "@/lib/i18n";
import { blogCtx, posts } from "@/lib/saas/blog";
import { absolute, indexable, site } from "@/lib/site-core/site";
import { t } from "@/lib/saas/site-t";

export async function generateMetadata(): Promise<Metadata> {
  const name = site().config.business.name;
  const index = await indexable();
  const title = `${t("Blog")} — ${name}`;
  // The social picture is the site's own (the home page's): /public/og draws it.
  return { title: { absolute: title }, description: posts().slice(0, 3).map((p) => p.title).join(" · ").slice(0, 160), alternates: { canonical: absolute("/blog") }, robots: index ? { index: true, follow: true } : { index: false, follow: false }, openGraph: { type: "website", title, siteName: name, images: [absolute("/public/og?p=%2F")] } };
}

/** The blog: every article of blog.config.ts, newest first. */
export default function BlogPage() {
  const ctx = blogCtx();
  return (
    <SiteFrame ctx={ctx}>
      <Section>
        <h1 className="s-h1">{t("Blog")}</h1>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {posts().map((p) => (
            <a key={p.slug} href={`/blog/${p.slug}`} className="s-card grid content-start gap-3 p-6">
              <span className="s-muted text-[13px]">{dateText(p.date)}</span>
              <h2 className="s-h3">{ctx.ty(p.title)}</h2>
              <p className="s-muted">{ctx.ty(p.summary)}</p>
            </a>
          ))}
        </div>
      </Section>
    </SiteFrame>
  );
}
