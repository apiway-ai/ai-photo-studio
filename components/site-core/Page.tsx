/**
 * One page of the site from the route table: the frame, the page's head (its one h1), its own block
 * (a service, a case, a document) and its sections — only those with real content.
 */
import type { ComponentType } from "react";

import { customSections } from "@/app/custom/sections";
import { homeSectionIds, visibleSections } from "@/lib/site-core/content";
import { legalDocument } from "@/lib/site-core/legal";
import { formatPrice } from "@/lib/site-core/locale";
import type { SitePage } from "@/lib/site-core/routes";
import { pageMeta } from "@/lib/site-core/seo";
import { customKeyOf, sectionSlot, slotAttrs } from "@/lib/site-core/slots";

import { Arrow, ctxFor, Img, leadHref, Section, type Ctx } from "./bits";
import { SiteFrame } from "./Frame";
import { Faq, Hero, Portfolio, Prices, Reviews, Services, Steps } from "./sections-main";
import { About, Clients, Contacts, Cta, Gallery, Offer, Stats, Team, Video } from "./sections-more";

const LIBRARY: Record<string, ComponentType<{ ctx: Ctx }>> = {
  hero: Hero,
  services: Services,
  prices: Prices,
  portfolio: Portfolio,
  reviews: Reviews,
  steps: Steps,
  faq: Faq,
  contacts: Contacts,
  team: Team,
  cta: Cta,
  offer: Offer,
  clients: Clients,
  stats: Stats,
  about: About,
  gallery: Gallery,
  video: Video,
};

function PageHead({ ctx }: { ctx: Ctx }) {
  const meta = pageMeta(ctx.config, ctx.page);
  return (
    <div className="s-wrap pb-2 pt-8 md:pt-12">
      <h1 className="s-h1 max-w-[22ch]">{meta.h1}</h1>
    </div>
  );
}

function ServiceBlock({ ctx }: { ctx: Ctx }) {
  const s = ctx.config.services.find((x) => x.id === ctx.page.serviceId);
  if (!s) return null;
  const { ty, t, loc } = ctx;
  const meta = pageMeta(ctx.config, ctx.page);
  const n = `services.${ctx.config.services.indexOf(s)}`;
  return (
    <Section>
      <div className={s.image ? "grid items-start gap-8 md:grid-cols-[1.1fr_1fr] md:gap-14" : "max-w-[820px]"}>
        <div>
          <p className="mb-3 text-[14px] s-muted">{t("Service")}</p>
          <h1 className="s-h1">{meta.h1}</h1>
          {s.summary ? <p className="s-lead mt-5" {...slotAttrs(`${n}.summary`, "text")}>{ty(s.summary)}</p> : null}
          {formatPrice(s.price, loc) ? <p className="mt-6 text-[28px] font-semibold">{formatPrice(s.price, loc)}</p> : null}
          <a href={leadHref(ctx)} className="s-btn mt-6">
            {ty(ctx.config.leads.cta || t("Leave a request"))}
          </a>
        </div>
        {s.image ? <Img ctx={ctx} media={s.image} eager slot={`${n}.image`} /> : null}
      </div>
      {s.description || s.includes.length ? (
        <div className="mt-12 grid gap-10 md:grid-cols-2">
          {s.description ? (
            <div className="grid gap-4 text-[17px]" {...slotAttrs(`${n}.description`, "text")}>
              {s.description.split(/\n{2,}/).map((p, i) => (
                <p key={i}>{ty(p)}</p>
              ))}
            </div>
          ) : null}
          {s.includes.length ? (
            <div>
              <h2 className="s-h3 mb-4">{t("What is included")}</h2>
              <ul className="grid gap-3">
                {s.includes.map((x) => (
                  <li key={x} className="flex gap-3 border-b border-[var(--s-border)] pb-3">
                    <span aria-hidden="true">✓</span>
                    {ty(x)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </Section>
  );
}

function CaseBlock({ ctx }: { ctx: Ctx }) {
  const p = ctx.config.portfolio.find((x) => x.id === ctx.page.projectId);
  if (!p) return null;
  const { ty, t } = ctx;
  const meta = pageMeta(ctx.config, ctx.page);
  const services = ctx.config.services.filter((s) => p.serviceIds.includes(s.id));
  const n = `portfolio.${ctx.config.portfolio.indexOf(p)}`;
  return (
    <Section>
      <h1 className="s-h1 max-w-[22ch]">{meta.h1}</h1>
      {p.summary ? <p className="s-lead mt-5 max-w-[60ch]" {...slotAttrs(`${n}.summary`, "text")}>{ty(p.summary)}</p> : null}
      {p.images[0] ? (
        <div className="mt-10">
          <Img ctx={ctx} media={p.images[0]} eager ratio="16/9" slot={`${n}.images.0`} />
        </div>
      ) : null}
      <div className="mt-10 grid gap-10 md:grid-cols-[2fr_1fr]">
        <div className="grid gap-4 text-[17px]" {...slotAttrs(`${n}.description`, "text")}>
          {p.description.split(/\n{2,}/).filter(Boolean).map((x, i) => (
            <p key={i}>{ty(x)}</p>
          ))}
        </div>
        <aside className="grid content-start gap-4">
          {p.facts.length ? (
            <dl className="grid gap-3">
              {p.facts.map((f) => (
                <div key={f.label} className="border-b border-[var(--s-border)] pb-3">
                  <dt className="text-[14px] s-muted">{ty(f.label)}</dt>
                  <dd className="font-medium">{ty(f.value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {services.map((s) => {
            const path = ctx.routes.find((r) => r.serviceId === s.id)?.path;
            return path ? (
              <a key={s.id} href={path} className="s-card flex items-center justify-between gap-3 p-4">
                <span>
                  <span className="block text-[13px] s-muted">{t("Service")}</span>
                  {ty(s.name)}
                </span>
                <Arrow />
              </a>
            ) : null;
          })}
        </aside>
      </div>
      {p.images.length > 1 ? (
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {p.images.slice(1).map((m, i) => (
            <Img key={m.src + i} ctx={ctx} media={m} slot={`${n}.images.${i + 1}`} />
          ))}
        </div>
      ) : null}
    </Section>
  );
}

function LegalBlock({ ctx }: { ctx: Ctx }) {
  const doc = ctx.page.legalId ? legalDocument(ctx.config, ctx.page.legalId) : null;
  if (!doc) return null;
  const { ty } = ctx;
  return (
    <Section>
      <article className="max-w-[760px]">
        <h1 className="s-h2">{doc.title}</h1>
        <div className="grid gap-4 text-[16px]">
          {doc.blocks.map((b, i) =>
            b.h ? (
              <h2 key={i} className="s-h3 mt-4">
                {ty(b.h)}
              </h2>
            ) : b.ul ? (
              <ul key={i} className="grid list-disc gap-1 ps-6">
                {b.ul.map((x) => (
                  <li key={x}>{ty(x)}</li>
                ))}
              </ul>
            ) : (
              <p key={i} className={"whitespace-pre-line " + (doc.draft && i === doc.blocks.length - 1 ? "mt-6 text-[13px] s-muted" : "")}>
                {ty(b.p ?? "")}
              </p>
            ),
          )}
        </div>
      </article>
    </Section>
  );
}

function SectionView({ id, ctx }: { id: string; ctx: Ctx }) {
  if (id === "page") {
    const Block = ctx.page.kind === "service" ? ServiceBlock : ctx.page.kind === "case" ? CaseBlock : LegalBlock;
    return <Block ctx={ctx} />;
  }
  const own = customKeyOf(id);
  if (own !== null) {
    // `intro@2` is a second copy of `intro`: the same component, its own slots.
    const Own = customSections[own.split("@")[0]];
    return Own ? <Own ctx={{ ...ctx, section: id }} /> : null;
  }
  const Comp = LIBRARY[id];
  return Comp ? <Comp ctx={ctx} /> : null;
}

export function SitePageView({ page }: { page: SitePage }) {
  const ctx = ctxFor(page);
  const home = page.kind === "home";
  // Sections switched off in the editor stay in the PREVIEW (hidden), so switching them back on needs no rebuild.
  const preview = process.env.APIWAY_SLOT === "preview";
  const off = new Set(home ? ctx.config.hidden : []);
  // The hero is composed like any section (homeSectionIds), before hiding: a hero switched off stays off.
  const ids = visibleSections(ctx.config, home ? homeSectionIds(page.sections) : page.sections).filter((id) => preview || !off.has(id));
  const ownHead = page.kind === "home" || page.kind === "service" || page.kind === "case" || page.kind === "legal";
  return (
    <SiteFrame ctx={ctx}>
      {ownHead ? null : <PageHead ctx={ctx} />}
      {ids.map((id) =>
        // Home sections are the editor's blocks (lib/site-core/slots.ts): moved, hidden, duplicated by their ref.
        home ? (
          <div key={id} {...slotAttrs(sectionSlot(id), "section")} hidden={off.has(id) || undefined}>
            <SectionView id={id} ctx={ctx} />
          </div>
        ) : (
          <SectionView key={id} id={id} ctx={ctx} />
        ),
      )}
    </SiteFrame>
  );
}
