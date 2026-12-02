/**
 * YOUR OWN sections — what the person asked for that the site library does not have. Register a component
 * below and put `"custom:<name>"` into `home` in site.config.ts where it should stand. It gets the page
 * context (`ctx.config`, `ctx.t`, `ctx.ty` — the typographer, `ctx.loc`). Use the site's classes (`s-section`,
 * `s-wrap`, `s-h2`, `s-btn`, `s-card`) and CSS variables (`var(--s-primary)`…), so it follows style.json.
 *
 * The Web App template brings the home page of a PRODUCT's site — it sells sign-up, not a request form:
 *   `saas-hero` — the slogan, «Start free» + «See pricing» in ONE row, the product's screenshot in a browser window;
 *   `audience`  — the pain it removes: «was → now» of the features;
 *   `features`  — a card per feature with its screenshot, leading to the feature's page;
 *   `pricing`   — the three plans in short, with the way to the plans page (never write a price into a text);
 *   `start`     — the final call to action: a title, a line, a button. No form — the form lives on /contacts only.
 * («How to start» and the questions are the library's `steps` and `faq`; `blog` — the three newest articles — is
 * kept for a home page that wants it: by default the blog is linked from the footer only.)
 * All their words are `product` in site.config.ts, written by the spec's marketer — do not retype them here.
 */
import { icons, type LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

import { Arrow, Section, type Ctx } from "@/components/site-core/bits";
import { PricingCards } from "@/components/saas/PricingCards";
import { plans } from "@/lib/app-billing/billing";
import { planFeatureLines } from "@/lib/app-billing/gates";
import { pageMeta } from "@/lib/site-core/seo";
import { slotAttrs } from "@/lib/site-core/slots";
import { posts } from "@/lib/saas/blog";
import { featurePath, headlineOf, SIGN_UP, type ProductFeature } from "@/lib/saas/product";
import { t } from "@/lib/saas/site-t";
import { plansConfig } from "@/plans.config";

import { hasShot, ProductShot } from "./shot";

/** A feature's sign by its lucide name; an unknown name draws a spark. */
export function FeatureIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = (icons as Record<string, LucideIcon>)[name] ?? icons.Sparkles;
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />;
}

/** The window's title for a feature's screenshot: «Notewise — Summaries». */
export const shotTitle = (ctx: Ctx, f?: ProductFeature): string => (f ? `${ctx.config.business.name} — ${f.menu}` : ctx.config.business.name);

/**
 * The first screen: the promise (the page's one h1), one row of buttons — «Start free» and the plans — and the
 * product itself under them: public/shots/home.png, else the first feature's screenshot, in a browser window.
 */
function SaasHero({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const p = config.product;
  const meta = pageMeta(config, ctx.page);
  const sub = config.hero.subtitle || p?.sub || config.business.whatWeDo;
  const first = p?.features[0];
  return (
    <section className="s-wrap pb-[var(--s-space)] pt-12 text-center md:pt-20 lg:pb-[var(--s-space-lg)]">
      {plansConfig.trialDays > 0 ? (
        <p className="mx-auto mb-6 inline-flex rounded-full border border-[var(--s-border)] px-4 py-1.5 text-[13px]">{t("{n}-day free trial on every plan", { n: plansConfig.trialDays })}</p>
      ) : null}
      <h1 className="s-h1 mx-auto max-w-[20ch]" {...slotAttrs(config.hero.title.trim() ? "hero.title" : "product.slogan", "text")}>{meta.h1}</h1>
      <p className="s-lead mx-auto mt-5 max-w-[58ch]" {...slotAttrs(config.hero.subtitle ? "hero.subtitle" : "product.sub", "text")}>{ty(sub)}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <a href={SIGN_UP} className="s-btn">{t("Start free")}</a>
        <a href="/pricing" className="s-btn s-btn-ghost">{t("See pricing")}</a>
      </div>
      <p className="s-muted mt-4 text-[14px]">
        {t("Already have an account?")} <a href="/login" className="underline underline-offset-4">{t("Sign in")}</a>
      </p>
      <ProductShot
        src={hasShot("/shots/home.png") ? "/shots/home.png" : first?.shot}
        alt={first?.shotCaption || meta.h1}
        title={shotTitle(ctx)}
        eager
        className="mx-auto mt-12 max-w-[1160px] text-start md:mt-16"
      />
    </section>
  );
}

/**
 * The pain the product removes, as «was → now»: the features that carry `before` / `after`. Without such pairs —
 * the features' own «pain → what changes» texts. One or two free-licence photos of the niche (`product.photos`)
 * may stand above it; nothing is drawn when the product's texts are not written yet.
 */
function Audience({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const p = config.product;
  if (!p) return null;
  const name = config.business.name;
  const pairs = p.features.filter((f) => f.before && f.after).slice(0, 4);
  const texts = pairs.length ? [] : p.features.filter((f) => f.text.trim()).slice(0, 3);
  if (!pairs.length && !texts.length) return null;
  // The line «who it is for» is already under the h1 unless the hero has a subtitle of its own.
  const lead = config.hero.subtitle && p.sub ? p.sub : "";
  const mark = (ok: boolean) => (
    <svg className="mt-[5px] shrink-0" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ok ? <path d="M4 10l4 4 8-8" /> : <path d="M5 5l10 10M15 5L5 15" />}
    </svg>
  );
  return (
    <Section id="why">
      <h2 className="s-h2 max-w-[24ch]" {...slotAttrs("titles.audience", "text")}>{ty(config.titles.audience ?? t("What changes with {name}", { name }))}</h2>
      {lead ? <p className="s-lead -mt-3 mb-8 max-w-[62ch]" {...slotAttrs("product.sub", "text")}>{ty(lead)}</p> : null}
      {p.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.photos[0]} alt="" loading="lazy" decoding="async" className="mb-5 aspect-[21/8] w-full rounded-[var(--s-img-radius)] object-cover" style={{ filter: "var(--s-img-filter)" }} />
      ) : null}
      {pairs.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-[var(--s-radius)] border border-[var(--s-border)] p-6 md:p-9">
            <p className="s-muted text-[14px] font-semibold">{t("Before")}</p>
            <ul className="mt-5 grid gap-4 text-[17px] s-muted">
              {pairs.map((f) => (
                <li key={f.slug} className="flex gap-3">
                  {mark(false)}
                  <span className="text-pretty" {...slotAttrs(`product.features.${p.features.indexOf(f)}.before`, "text")}>{ty(f.before!)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[var(--s-radius)] bg-[var(--s-primary)] p-6 text-[var(--s-primary-text)] md:p-9">
            <p className="text-[14px] font-semibold opacity-80">{t("With {name}", { name })}</p>
            <ul className="mt-5 grid gap-4 text-[17px] font-medium">
              {pairs.map((f) => (
                <li key={f.slug} className="flex gap-3">
                  {mark(true)}
                  <span className="text-pretty" {...slotAttrs(`product.features.${p.features.indexOf(f)}.after`, "text")}>{ty(f.after!)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className={"grid gap-5 " + (texts.length === 3 ? "md:grid-cols-3" : texts.length === 2 ? "md:grid-cols-2" : "")}>
          {texts.map((f) => (
            <div key={f.slug} className="s-card grid content-start gap-3 p-6">
              <FeatureIcon name={f.icon} />
              <p className="text-pretty" {...slotAttrs(`product.features.${p.features.indexOf(f)}.text`, "text")}>{ty(f.text)}</p>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/**
 * What the product does: a card per feature — its sign and menu name, the headline (the outcome), one line, and its
 * screenshot cut by the card's lower edge. The whole card leads to the feature's page. Two in a row; with an odd
 * number the first one takes the whole row, so the grid always reaches the right edge.
 */
function Features({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const list = config.product?.features ?? [];
  if (!list.length) return null;
  const odd = list.length % 2 === 1;
  return (
    <Section id="features">
      <h2 className="s-h2 max-w-[24ch]" {...slotAttrs("titles.features", "text")}>{ty(config.titles.features ?? t("What {name} does", { name: config.business.name }))}</h2>
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((f, i) => {
          const wide = odd && i === 0;
          const n = `product.features.${i}`;
          return (
            <a
              key={f.slug}
              href={featurePath(f)}
              className={"s-card group flex flex-col gap-8 overflow-hidden px-6 pt-6 md:px-9 md:pt-9 " + (wide ? "md:col-span-2 lg:grid lg:grid-cols-[1fr_1.25fr] lg:items-end lg:gap-10" : "")}
              {...slotAttrs(n, "item")}
            >
              <div className={"grid content-start gap-3 " + (wide ? "lg:self-center lg:pb-9" : "")}>
                <span className="flex items-center gap-2.5 text-[14px] font-medium s-muted">
                  <FeatureIcon name={f.icon} size={18} />
                  <span className="whitespace-nowrap" {...slotAttrs(`${n}.menu`, "text")}>{ty(f.menu)}</span>
                </span>
                <h3 className="text-pretty text-[clamp(22px,2.4vw,28px)] leading-[1.15]" {...slotAttrs(`${n}.headline`, "text")}>{ty(headlineOf(f))}</h3>
                {f.line ? <p className="text-pretty s-muted" {...slotAttrs(`${n}.line`, "text")}>{ty(f.line)}</p> : null}
                <span className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[15px] font-medium">
                  {t("Learn more")} <Arrow />
                </span>
              </div>
              <ProductShot src={f.shot} alt={f.shotCaption || headlineOf(f)} title={shotTitle(ctx, f)} look={i + 1} className="mt-auto !rounded-b-none !border-b-0 transition-transform duration-300 group-hover:-translate-y-1" />
            </a>
          );
        })}
      </div>
    </Section>
  );
}

/** The plans in short — the same cards as on the plans page — and the way to the full comparison. */
async function Pricing({ ctx }: { ctx: Ctx }) {
  const shown = (await plans()).filter((p) => !p.hidden);
  if (!shown.length) return null;
  const lines = Object.fromEntries(await Promise.all(shown.map(async (p) => [p.id, await planFeatureLines(p.id)] as const)));
  return (
    <Section id="pricing">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 className="s-h2 !mb-0" {...slotAttrs("titles.pricing", "text")}>{ctx.ty(ctx.config.titles.pricing ?? t("Pricing"))}</h2>
        <a href="/pricing" className="flex min-h-8 items-center gap-1.5 whitespace-nowrap font-medium underline-offset-4 hover:underline">
          {t("Compare plans in detail")} <Arrow />
        </a>
      </div>
      <PricingCards plans={shown} lines={lines} currency={plansConfig.currency} locale={ctx.loc.lang} trialDays={plansConfig.trialDays} />
    </Section>
  );
}

/**
 * The last block of every page of the product's site: a title, a line and ONE button — sign-up. No form, no fields:
 * the cabinet with example data is the demo. A second photo of the niche (`product.photos[1]`) may lie under it.
 */
export function StartCta({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const cta = config.product?.cta;
  const name = config.business.name;
  const photo = config.product?.photos[1];
  return (
    <section className="s-section">
      <div className="s-wrap">
        <div className="relative isolate overflow-hidden rounded-[var(--s-radius)] bg-[var(--s-primary)] px-6 py-12 text-center text-[var(--s-primary-text)] md:px-12 md:py-20">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
          ) : null}
          <h2 className="mx-auto max-w-[22ch] text-[clamp(26px,4.2vw,46px)] leading-[1.1]" {...slotAttrs("product.cta.title", "text")}>{ty(cta?.title || t("Try {name} free", { name }))}</h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-pretty text-[clamp(17px,2vw,20px)] opacity-80" {...slotAttrs("product.cta.text", "text")}>
            {ty(cta?.text || t("Sign up and see it on example data — it takes a minute."))}
          </p>
          <a href={SIGN_UP} className="s-btn mt-8 !border-[var(--s-primary-text)] !bg-[var(--s-primary-text)] !text-[var(--s-primary)]" {...slotAttrs("product.cta.button", "text")}>
            {ty(cta?.button || t("Start free"))}
          </a>
        </div>
      </div>
    </section>
  );
}

/** The three newest articles of blog.config.ts, each a card to its page. */
function BlogTeasers({ ctx }: { ctx: Ctx }) {
  const latest = posts().slice(0, 3);
  if (!latest.length) return null;
  return (
    <Section id="blog">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <h2 className="s-h2 !mb-0">{ctx.ty(ctx.config.titles.blog ?? t("Blog"))}</h2>
        <a href="/blog" className="whitespace-nowrap underline underline-offset-4">{t("All articles")}</a>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {latest.map((p) => (
          <a key={p.slug} href={`/blog/${p.slug}`} className="s-card grid content-start gap-3 p-6">
            <h3 className="s-h3">{ctx.ty(p.title)}</h3>
            <p className="s-muted">{ctx.ty(p.summary)}</p>
          </a>
        ))}
      </div>
    </Section>
  );
}

export const customSections: Record<string, ComponentType<{ ctx: Ctx }>> = { "saas-hero": SaasHero, audience: Audience, features: Features, pricing: Pricing, start: StartCta, blog: BlogTeasers };
