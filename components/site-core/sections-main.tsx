/**
 * The main sections: hero, services, prices, portfolio, reviews, how we work, FAQ. Each reads the
 * config through the page context and its variant from the passport; none invents content.
 */
import type React from "react";

import { formatPrice, reviewSourceName } from "@/lib/site-core/locale";
import { longestWord, pageMeta } from "@/lib/site-core/seo";
import { variantOf } from "@/lib/site-core/schema";

import { faqOf, faqSlot, hasAmount } from "@/lib/site-core/content";
import { slotAttrs as at } from "@/lib/site-core/slots";

import { Arrow, Img, keptSrc, leadHref, platformName, Section, titleOf, type Ctx } from "./bits";

export function Hero({ ctx }: { ctx: Ctx }) {
  const { config, ty, t } = ctx;
  const v = variantOf(ctx.passport, "hero");
  const meta = pageMeta(config, ctx.page);
  const sub = ty(config.hero.subtitle || config.business.whatWeDo);
  const fit = { "--s-h1-longest": longestWord(meta.h1) } as React.CSSProperties;
  const img = config.hero.image;
  // The home h1 is the hero's own title when it has one — that is what the editor changes.
  const h1Slot = ctx.page.kind === "home" ? at("hero.title", "text") : {};
  const subSlot = at("hero.subtitle", "text");
  const cta = (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <a href={leadHref(ctx)} className="s-btn" {...at("leads.cta", "button")}>
        {ty(config.leads.cta || t("Leave a request"))}
      </a>
      <RatingBadge ctx={ctx} />
    </div>
  );
  if (v === "photo-full" && img) {
    return (
      <section className="relative isolate overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={keptSrc(img.src)} alt={ty(img.alt)} fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" style={{ filter: "var(--s-img-filter)", ...(img.focus ? { objectPosition: `${img.focus.x}% ${img.focus.y}%` } : {}) }} {...at("hero.image", "image")} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/35 to-black/10" />
        <div className="s-wrap s-fit s-hero-full flex flex-col justify-end pb-12 pt-24 text-white md:pb-20">
          <h1 className="s-h1 max-w-[18ch]" style={fit} {...h1Slot}>{meta.h1}</h1>
          <p className="mt-5 max-w-[46ch] text-[18px] text-white/85 md:text-[20px]" {...subSlot}>{sub}</p>
          <div className="[&_.s-btn]:border-white [&_.s-btn]:bg-white [&_.s-btn]:text-black">{cta}</div>
        </div>
      </section>
    );
  }
  if ((v === "split" || v === "photo-full") && img) {
    return (
      <Section className="s-hero-split">
        <div className="s-hero-cols grid items-center gap-8 md:grid-cols-2 md:gap-12">
          <div className="s-fit">
            <h1 className="s-h1" style={fit} {...h1Slot}>{meta.h1}</h1>
            <p className="s-lead mt-5 max-w-[46ch]" {...subSlot}>{sub}</p>
            {cta}
          </div>
          <Img ctx={ctx} media={img} eager ratio="4/5" className="s-hero-img" slot="hero.image" />
        </div>
      </Section>
    );
  }
  return (
    <Section>
      <div className="s-fit max-w-[900px] py-6 md:py-12">
        <h1 className="s-h1" style={fit} {...h1Slot}>{meta.h1}</h1>
        <p className="s-lead mt-6 max-w-[52ch]" {...subSlot}>{sub}</p>
        {cta}
      </div>
    </Section>
  );
}

/** "4.9 ★ · 127 отзывов на Яндекс Картах" — only the brand's real numbers. */
export function RatingBadge({ ctx }: { ctx: Ctx }) {
  const r = ctx.config.business.rating;
  if (!r || !r.count) return null;
  const text = `${r.value.toFixed(1).replace(".", ctx.loc.lang === "ru" ? "," : ".")} ★ · ${r.count} ${ctx.t("reviews on")} ${reviewSourceName(r.source, ctx.loc.lang)}`;
  const inner = <span className="inline-flex min-h-[40px] items-center rounded-full border border-current/20 px-4 text-[14px]">{text}</span>;
  return r.url ? (
    <a href={r.url} target="_blank" rel="noopener noreferrer">
      {inner}
    </a>
  ) : (
    inner
  );
}

export function Services({ ctx }: { ctx: Ctx }) {
  const { config, ty, t, loc } = ctx;
  const v = variantOf(ctx.passport, "services");
  const pages = ctx.routes.filter((p) => p.kind === "service");
  const pathOf = (id: string) => pages.find((p) => p.serviceId === id)?.path ?? "#";
  const list = config.services.filter((s) => s.id !== ctx.page.serviceId);
  const n = (s: (typeof list)[number]) => `services.${config.services.indexOf(s)}`;
  return (
    <Section id="services">
      <h2 className="s-h2" {...at("titles.services", "text")}>{titleOf(ctx, "services", "Services")}</h2>
      {v === "list" ? (
        <ul className="s-line">
          {list.map((s) => (
            <li key={s.id} className="border-b border-[var(--s-border)]" {...at(n(s), "item")}>
              <a href={pathOf(s.id)} className="grid gap-2 py-6 md:grid-cols-[1fr_1.2fr_auto] md:items-center md:gap-8">
                <span className="s-h3" {...at(`${n(s)}.name`, "text")}>{ty(s.name)}</span>
                <span className="s-muted" {...at(`${n(s)}.summary`, "text")}>{ty(s.summary)}</span>
                <span className="flex items-center gap-3 whitespace-nowrap font-medium">
                  {formatPrice(s.price, loc) || null} <Arrow />
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <a key={s.id} href={pathOf(s.id)} className="s-card group flex flex-col overflow-hidden" {...at(n(s), "item")}>
              {s.image ? <Img ctx={ctx} media={s.image} className="!rounded-none" slot={`${n(s)}.image`} /> : null}
              <div className="flex flex-1 flex-col gap-3 p-5 md:p-6">
                <h3 className="s-h3" {...at(`${n(s)}.name`, "text")}>{ty(s.name)}</h3>
                <p className="s-muted" {...at(`${n(s)}.summary`, "text")}>{ty(s.summary)}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-3 font-medium">
                  {formatPrice(s.price, loc) ? <span>{formatPrice(s.price, loc)}</span> : <span />}
                  <span className="flex items-center gap-1 text-[14px] s-muted group-hover:text-[var(--s-text)]">
                    {t("More")} <Arrow />
                  </span>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </Section>
  );
}

export function Prices({ ctx }: { ctx: Ctx }) {
  const { config, ty, loc } = ctx;
  const v = variantOf(ctx.passport, "prices");
  const priced = config.services.filter((s) => hasAmount(s.price));
  const path = (id: string) => ctx.routes.find((p) => p.serviceId === id)?.path ?? "#";
  return (
    <Section id="prices" surface>
      <h2 className="s-h2" {...at("titles.prices", "text")}>{titleOf(ctx, "prices", "Prices")}</h2>
      {v === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {priced.map((s) => (
            <div key={s.id} className="flex flex-col gap-3 rounded-[var(--s-radius)] bg-[var(--s-bg)] p-6">
              <a href={path(s.id)} className="s-h3 hover:underline">
                {ty(s.name)}
              </a>
              <p className="text-[26px] font-semibold">{formatPrice(s.price, loc)}</p>
              {s.includes.length ? (
                <ul className="grid gap-1.5 text-[15px] s-muted">
                  {s.includes.map((x) => (
                    <li key={x}>— {ty(x)}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[var(--s-radius)] bg-[var(--s-bg)]">
          <table className="w-full text-start">
            <tbody>
              {priced.map((s) => (
                <tr key={s.id} className="border-b border-[var(--s-border)] last:border-0">
                  <td className="p-4 md:p-5">
                    <a href={path(s.id)} className="font-medium hover:underline">
                      {ty(s.name)}
                    </a>
                    {s.summary ? <p className="mt-1 hidden text-[14px] s-muted md:block">{ty(s.summary)}</p> : null}
                  </td>
                  <td className="whitespace-nowrap p-4 text-end font-semibold md:p-5">{formatPrice(s.price, loc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

export function Portfolio({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const v = variantOf(ctx.passport, "portfolio");
  const sid = ctx.page.serviceId;
  const list = sid ? config.portfolio.filter((p) => p.serviceIds.includes(sid)) : config.portfolio;
  if (!list.length) return null;
  const path = (id: string) => ctx.routes.find((p) => p.projectId === id)?.path ?? "#";
  const title = sid ? ctx.t("Works for this service") : titleOf(ctx, "portfolio", "Portfolio");
  const large = v === "large";
  const n = (p: (typeof list)[number]) => `portfolio.${config.portfolio.indexOf(p)}`;
  return (
    <Section id="portfolio">
      <div className="flex items-end justify-between gap-4">
        <h2 className="s-h2" {...(sid ? {} : at("titles.portfolio", "text"))}>{title}</h2>
        {ctx.page.kind !== "portfolio" ? (
          <a href={ctx.routes.find((p) => p.kind === "portfolio")?.path ?? "#"} className="mb-7 hidden items-center gap-2 whitespace-nowrap md:flex">
            {ctx.t("All projects")} <Arrow />
          </a>
        ) : null}
      </div>
      <div className={large ? "grid gap-10 md:grid-cols-2" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}>
        {list.map((p, i) =>
          p.images[0] ? (
            <a key={p.id} href={path(p.id)} className={"group grid gap-3 " + (large && i % 3 === 0 ? "md:col-span-2" : "")} {...at(n(p), "item")}>
              <Img ctx={ctx} media={p.images[0]} ratio={large && i % 3 === 0 ? "16/9" : undefined} className="transition-opacity group-hover:opacity-90" slot={`${n(p)}.images.0`} />
              <div>
                <h3 className="s-h3" {...at(`${n(p)}.title`, "text")}>{ty(p.title)}</h3>
                {p.summary ? <p className="mt-1 s-muted" {...at(`${n(p)}.summary`, "text")}>{ty(p.summary)}</p> : null}
              </div>
            </a>
          ) : (
            <a key={p.id} href={path(p.id)} className="s-card grid gap-2 p-6" {...at(n(p), "item")}>
              <h3 className="s-h3" {...at(`${n(p)}.title`, "text")}>{ty(p.title)}</h3>
              <p className="s-muted" {...at(`${n(p)}.summary`, "text")}>{ty(p.summary)}</p>
            </a>
          ),
        )}
      </div>
    </Section>
  );
}

export function Reviews({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const v = variantOf(ctx.passport, "reviews");
  const stars = (n?: number) => (n ? <span aria-label={`${n}/5`}>{"★".repeat(Math.round(n))}</span> : null);
  return (
    <Section id="reviews" surface>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <h2 className="s-h2 !mb-0" {...at("titles.reviews", "text")}>{titleOf(ctx, "reviews", "Reviews")}</h2>
        <RatingBadge ctx={ctx} />
      </div>
      {v === "quote" ? (
        <div className="grid gap-12">
          {config.reviews.slice(0, 3).map((r, i) => (
            <figure key={i} className="max-w-[60ch]" {...at(`reviews.${i}`, "item")}>
              <blockquote className="text-[22px] leading-snug md:text-[28px]">{ty(`"${r.text.replace(/^["«“]|["»”]$/g, "")}"`)}</blockquote>
              <figcaption className="mt-4 s-muted">
                <span {...at(`reviews.${i}.author`, "text")}>{r.author}</span>
                {r.source ? ` · ${platformName(r.source)}` : ""}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        // Four reviews stand two by two (three and one left a card alone in its row); cards never run past the column.
        <div className={"grid gap-4 md:grid-cols-2 " + (config.reviews.length === 4 ? "" : "lg:grid-cols-3")}>
          {config.reviews.map((r, i) => (
            <figure key={i} className="flex min-w-0 flex-col gap-4 rounded-[var(--s-radius)] bg-[var(--s-bg)] p-6" {...at(`reviews.${i}`, "item")}>
              {r.rating ? <div className="text-[var(--s-accent)]" {...at(`reviews.${i}.stars`, "box")}>{stars(r.rating)}</div> : null}
              <blockquote className="flex-1" {...at(`reviews.${i}.text`, "text")}>{ty(r.text)}</blockquote>
              <figcaption className="text-[14px] s-muted">
                <span {...at(`reviews.${i}.author`, "text")}>{r.author}</span>
                {r.source ? ` · ${platformName(r.source)}` : ""}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </Section>
  );
}

export function Steps({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const v = variantOf(ctx.passport, "steps");
  return (
    <Section id="steps">
      <h2 className="s-h2" {...at("titles.steps", "text")}>{titleOf(ctx, "steps", "How we work")}</h2>
      {v === "line" ? (
        <ol className="grid gap-0 border-s border-[var(--s-border)]">
          {config.steps.map((s, i) => (
            <li key={i} className="relative ps-8 pb-8 last:pb-0" {...at(`steps.${i}`, "item")}>
              {/* The marker is an element of the canvas too: a selection frame over the step takes it with the texts. */}
              <span className="absolute -start-[7px] top-1.5 h-3.5 w-3.5 rounded-full bg-[var(--s-primary)]" aria-hidden="true" {...at(`steps.${i}.mark`, "box")} />
              <h3 className="s-h3" {...at(`steps.${i}.title`, "text")}>{ty(s.title)}</h3>
              {s.text ? <p className="mt-1 max-w-[60ch] s-muted" {...at(`steps.${i}.text`, "text")}>{ty(s.text)}</p> : null}
            </li>
          ))}
        </ol>
      ) : (
        // Two or three steps take the whole row (three cards in a four-column grid stopped short of the right edge).
        <ol className={"grid gap-4 " + (config.steps.length === 2 ? "sm:grid-cols-2" : config.steps.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
          {config.steps.map((s, i) => (
            <li key={i} className="s-card p-6" {...at(`steps.${i}`, "item")}>
              <span className="text-[14px] font-semibold s-muted" {...at(`steps.${i}.mark`, "box")}>{String(i + 1).padStart(2, "0")}</span>
              <h3 className="s-h3 mt-3" {...at(`steps.${i}.title`, "text")}>{ty(s.title)}</h3>
              {s.text ? <p className="mt-2 text-[15px] s-muted" {...at(`steps.${i}.text`, "text")}>{ty(s.text)}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

export function Faq({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const v = variantOf(ctx.passport, "faq");
  // A product's site asks its own questions (`product.faq`); the editor's address follows where they live.
  const list = faqSlot(config);
  const items = faqOf(config).map((f, i) => (
    <details key={i} className="border-b border-[var(--s-border)]" {...at(`${list}.${i}`, "item")}>
      <summary className="flex min-h-[64px] items-center justify-between gap-6 py-4 text-[18px] font-medium">
        <span {...at(`${list}.${i}.q`, "text")}>{ty(f.q)}</span>
        <span className="s-faq-plus text-[26px] font-light leading-none" aria-hidden="true">
          +
        </span>
      </summary>
      <p className="max-w-[70ch] pb-6 s-muted" {...at(`${list}.${i}.a`, "text")}>{ty(f.a)}</p>
    </details>
  ));
  return (
    <Section id="faq">
      <div className={v === "two-column" ? "grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16" : ""}>
        <h2 className="s-h2" {...at("titles.faq", "text")}>{titleOf(ctx, "faq", "Questions")}</h2>
        <div className="s-faq s-line">{items}</div>
      </div>
    </Section>
  );
}
