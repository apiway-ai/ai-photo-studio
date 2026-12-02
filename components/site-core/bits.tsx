/**
 * Small pieces every section uses: the page context, a picture (with the "generated" mark), a
 * section title, breadcrumbs, network icon links, where CTAs lead, JSON-LD.
 */
import type { ReactNode } from "react";

import { visibleSections } from "@/lib/site-core/content";
import { messengerHref, messengersOf, MESSENGER_NAMES, socialLinks } from "@/lib/site-core/links";
import { keptSrc } from "@/lib/site-core/kept-src";
import { buildRoutes, type SitePage } from "@/lib/site-core/routes";
import type { Media, SectionId } from "@/lib/site-core/schema";
import { site } from "@/lib/site-core/site";
import { slotAttrs } from "@/lib/site-core/slots";

import { NetIcon } from "./icons";

export { keptSrc };

/** `section` — the home ref being drawn (`custom:intro`), set for own sections: their Slot* helpers address `slots["intro"]`. */
export type Ctx = ReturnType<typeof site> & { page: SitePage; routes: SitePage[]; section?: string };

export function ctxFor(page: SitePage): Ctx {
  const s = site();
  return { ...s, page, routes: buildRoutes(s.config) };
}

/** The section's heading: the person's own title from the config, else the library's. */
export function titleOf(ctx: Ctx, id: SectionId | string, fallback: string): string {
  return ctx.ty(ctx.config.titles[id] ?? ctx.t(fallback));
}

/** `slot` — where the picture lives in the config ("hero.image", "services.2.image"): the editor replaces it there. */
export function Img({ ctx, media, className = "", eager = false, ratio, slot: at }: { ctx: Ctx; media: Media; className?: string; eager?: boolean; ratio?: string; slot?: string }) {
  const style = { ...(ratio ? { aspectRatio: ratio } : {}), ...(media.focus ? { objectPosition: `${media.focus.x}% ${media.focus.y}%` } : {}) };
  return (
    <div className="s-media" {...(at ? slotAttrs(at, "image") : {})}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={keptSrc(media.src)}
        alt={ctx.ty(media.alt)}
        width={media.width}
        height={media.height}
        loading={eager ? "eager" : "lazy"}
        // the first screen's picture is what the visitor waits for: ahead of the scripts and the other pictures
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        className={"s-img " + className}
        style={Object.keys(style).length ? style : undefined}
      />
      {/* No «Generated image» badge on the picture (owner, 2026-10-05); `origin` stays in the data — the editor reads it. */}
    </div>
  );
}

export function Section({ id, children, surface = false, className = "" }: { id?: string; children: ReactNode; surface?: boolean; className?: string }) {
  return (
    <section id={id} className={"s-section " + (surface ? "s-surface " : "") + className}>
      <div className="s-wrap">{children}</div>
    </section>
  );
}

export function Breadcrumbs({ ctx }: { ctx: Ctx }) {
  const crumbs = ctx.page.crumbs;
  if (crumbs.length < 2) return null;
  return (
    <nav aria-label="breadcrumbs" className="s-wrap pt-6 text-[14px] s-muted" {...slotAttrs("frame.crumbs", "box")}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {crumbs.map((c, i) => (
          <li key={c.path} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {i < crumbs.length - 1 ? (
              <a href={c.path} className="hover:underline">
                {ctx.ty(c.name)}
              </a>
            ) : (
              <span aria-current="page">{ctx.ty(c.name)}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const PLATFORM_NAMES: Record<string, string> = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  vk: "VK",
  instagram: "Instagram",
  youtube: "YouTube",
  rutube: "Rutube",
  dzen: "Дзен",
  "yandex-maps": "Яндекс Карты",
  "2gis": "2ГИС",
  "google-maps": "Google Maps",
  avito: "Авито",
  "profi-ru": "Профи.ру",
  facebook: "Facebook",
  pinterest: "Pinterest",
  behance: "Behance",
  houzz: "Houzz",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  x: "X",
  github: "GitHub",
  viber: "Viber",
  clutch: "Clutch",
  threads: "Threads",
  dribbble: "Dribbble",
};

export function platformName(id: string): string {
  return PLATFORM_NAMES[id] ?? id.replace(/(^|-)\w/g, (m) => m.replace("-", " ").toUpperCase());
}

/**
 * The person's networks as icon links (rule 1): one per network, a real profile each, the site's colours.
 * `messengers` puts the chat links first (rule 20) and drops the same networks from the socials.
 */
/**
 * `slot` — where the row stands ("footer", "contacts"): the row is an element of the visual editor (`<slot>.socials`,
 * picked whole by the first click — `data-slot-group`), and so is each icon (`<slot>.social.<i>`).
 */
export function Platforms({ ctx, className = "", messengers = false, round = false, slot }: { ctx: Ctx; className?: string; messengers?: boolean; round?: boolean; slot?: string }) {
  const chats = messengers ? messengersOf(ctx.config.business) : [];
  const links = [
    ...chats.map((m) => ({ id: m.kind, url: messengerHref(m), label: MESSENGER_NAMES[m.kind] })),
    ...socialLinks(ctx.config.business.platforms, chats.map((m) => m.kind)).map((p) => ({ ...p, label: platformName(p.id) })),
  ];
  if (!links.length) return null;
  return (
    <ul className={"s-icons flex flex-wrap gap-2 " + className} {...(slot ? { ...slotAttrs(`${slot}.socials`, "box"), "data-slot-group": "" } : {})}>
      {links.map((p, i) => (
        <li key={p.id}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={p.label} title={p.label} className={round ? "s-icon s-icon-round" : "s-icon"} {...(slot ? slotAttrs(`${slot}.social.${i}`, "box") : {})}>
            <NetIcon id={p.id} size={18} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Where a CTA button leads (rule 8): the page's own form, else the contacts page's form. (A product's buttons lead to sign-up — nav.ts.) */
export function leadHref(ctx: Ctx): string {
  if (visibleSections(ctx.config, ctx.page.sections).includes("cta")) return "#lead";
  const contacts = ctx.routes.find((p) => p.kind === "contacts")?.path;
  return `${contacts ?? "/"}#lead`;
}

export function JsonLd({ data }: { data: Record<string, unknown>[] }) {
  return (
    <>
      {data.map((d, i) => (
        // JSON.stringify never closes the script tag: "<" is escaped.
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />
      ))}
    </>
  );
}

export function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rtl:-scale-x-100">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
