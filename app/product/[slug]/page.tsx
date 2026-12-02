import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FeatureIcon, shotTitle, StartCta } from "@/app/custom/sections";
import { ProductShot } from "@/app/custom/shot";
import { Arrow, Section } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { metadataFor } from "@/lib/site-core/metadata";
import { featurePath, headlineOf, pageCtx, planNote, SIGN_UP } from "@/lib/saas/product";
import { t } from "@/lib/saas/site-t";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ctx = pageCtx(`feature:${(await params).slug}`);
  return ctx ? metadataFor(ctx.page) : { robots: { index: false } };
}

/**
 * The page of one feature (`product.features` in site.config.ts): the outcome as the headline, the pain and what
 * changes, the real screenshot of that screen with its caption, how it works in three points, «was → now», on which
 * plan it is available (derived from its `gate`), the way in and the other features. An unknown address is a 404.
 */
export default async function FeaturePage({ params }: Props) {
  const { slug } = await params;
  const ctx = pageCtx(`feature:${slug}`);
  const all = ctx?.config.product?.features ?? [];
  const i = all.findIndex((f) => f.slug === slug);
  if (!ctx || i < 0) notFound();
  const f = all[i];
  const { ty } = ctx;
  const name = ctx.config.business.name;
  const plan = await planNote(f.gate);
  const others = all.filter((x) => x.slug !== slug);
  return (
    <SiteFrame ctx={ctx}>
      <section className="s-wrap pb-[var(--s-space)] pt-8 md:pt-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div>
            <p className="mb-4 flex items-center gap-2.5 text-[15px] font-medium s-muted">
              <FeatureIcon name={f.icon} size={18} />
              <span className="whitespace-nowrap">{ty(f.menu)}</span>
            </p>
            <h1 className="text-pretty text-[clamp(30px,4.6vw,52px)] leading-[1.06]">{ty(headlineOf(f))}</h1>
            {f.text || f.line ? <p className="s-lead mt-5 max-w-[52ch]">{ty(f.text || f.line)}</p> : null}
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a href={SIGN_UP} className="s-btn">{t("Start free")}</a>
              {plan ? (
                <a href="/pricing" className="text-[14px] underline-offset-4 s-muted hover:underline">
                  {plan}
                </a>
              ) : null}
            </div>
          </div>
          <figure>
            <ProductShot src={f.shot} alt={f.shotCaption || headlineOf(f)} title={shotTitle(ctx, f)} look={i + 1} eager />
            {f.shotCaption ? <figcaption className="mt-3 text-pretty text-center text-[14px] s-muted">{ty(f.shotCaption)}</figcaption> : null}
          </figure>
        </div>
      </section>
      {f.bullets.length ? (
        <Section className="!pt-0">
          <h2 className="s-h2">{t("How it works")}</h2>
          <ol className={"grid gap-5 " + (f.bullets.length === 2 ? "md:grid-cols-2" : f.bullets.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-4")}>
            {f.bullets.map((b, n) => (
              <li key={b} className="s-card p-6 md:p-7">
                <span className="text-[14px] font-semibold s-muted">{String(n + 1).padStart(2, "0")}</span>
                <p className="mt-3 text-pretty text-[17px]">{ty(b)}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
      {f.before && f.after ? (
        <Section className="!pt-0">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-[var(--s-radius)] border border-[var(--s-border)] p-6 md:p-9">
              <p className="text-[14px] font-semibold s-muted">{t("Before")}</p>
              <p className="mt-3 text-pretty text-[clamp(18px,2vw,22px)] s-muted">{ty(f.before)}</p>
            </div>
            <div className="rounded-[var(--s-radius)] bg-[var(--s-primary)] p-6 text-[var(--s-primary-text)] md:p-9">
              <p className="text-[14px] font-semibold opacity-80">{t("Now")}</p>
              <p className="mt-3 text-pretty text-[clamp(18px,2vw,22px)] font-medium">{ty(f.after)}</p>
            </div>
          </div>
        </Section>
      ) : null}
      {others.length ? (
        <Section className="!pt-0">
          <h2 className="s-h2">{t("More of {name}", { name })}</h2>
          <div className={"grid gap-5 sm:grid-cols-2 " + (others.length % 3 === 0 ? "lg:grid-cols-3" : others.length > 3 ? "lg:grid-cols-4" : "")}>
            {others.map((o) => (
              <a key={o.slug} href={featurePath(o)} className="s-card group grid content-start gap-3 p-6">
                <FeatureIcon name={o.icon} />
                <h3 className="s-h3">{ty(o.menu)}</h3>
                {o.line ? <p className="text-pretty text-[15px] s-muted">{ty(o.line)}</p> : null}
                <span className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[14px] s-muted group-hover:text-[var(--s-text)]">
                  {t("Learn more")} <Arrow />
                </span>
              </a>
            ))}
          </div>
        </Section>
      ) : null}
      <div className="[&>section]:!pt-0">
        <StartCta ctx={ctx} />
      </div>
    </SiteFrame>
  );
}
