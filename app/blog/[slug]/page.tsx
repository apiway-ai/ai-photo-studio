import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JsonLd, Section } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { dateText } from "@/lib/i18n";
import { blogCtx, Body, posts } from "@/lib/saas/blog";
import { absolute, indexable, site } from "@/lib/site-core/site";
import { SIGN_UP } from "@/lib/saas/product";
import { t } from "@/lib/saas/site-t";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = posts().find((p) => p.slug === slug);
  if (!post) return { robots: { index: false } };
  const index = await indexable();
  return {
    title: { absolute: `${post.title} — ${site().config.business.name}` },
    description: post.summary,
    alternates: { canonical: absolute(`/blog/${post.slug}`) },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { type: "article", title: post.title, description: post.summary, publishedTime: post.date, images: [absolute("/public/og?p=%2F")] },
  };
}

/** One article, in the site's frame, with the way to the product under it. */
export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = posts().find((p) => p.slug === slug);
  if (!post) notFound();
  const ctx = blogCtx(post);
  return (
    <SiteFrame ctx={ctx}>
      <Section>
        <article className="max-w-[720px]">
          <p className="s-muted mb-3 text-[14px]">{dateText(post.date)}</p>
          <h1 className="s-h1">{ctx.ty(post.title)}</h1>
          <p className="s-lead mt-5">{ctx.ty(post.summary)}</p>
          <div className="mt-8 grid gap-4 text-[17px]">
            <Body ctx={ctx} text={post.body} />
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <a href={SIGN_UP} className="s-btn">{t("Start free")}</a>
            <a href="/blog" className="s-btn s-btn-ghost">{t("All articles")}</a>
          </div>
        </article>
      </Section>
      <JsonLd data={[{ "@context": "https://schema.org", "@type": "Article", headline: post.title, description: post.summary, datePublished: post.date, mainEntityOfPage: absolute(`/blog/${post.slug}`) }]} />
    </SiteFrame>
  );
}
