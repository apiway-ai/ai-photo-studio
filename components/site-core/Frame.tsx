/**
 * What every page of the site has around its sections: the header with the menu (an item may open a list — a
 * product's features; its button leads to the page's one form, or to sign-up on a product's site), the footer in
 * columns — NO form (rules 7–8): logo and one line, round network icons, the header's menu in full, contacts,
 * the documents; a thin line with ©, requisites and the language — the messenger button on phones, the cookie
 * banner when analytics is on, and the page's JSON-LD. What the menus hold: lib/site-core/nav.ts.
 */
import { icons, type LucideIcon } from "lucide-react";
import type React from "react";
import type { ReactNode } from "react";

import { phoneLink } from "@/lib/site-core/fields";
import { analyticsOn, legalDocs, requisitesLine } from "@/lib/site-core/legal";
import { googleMapsUrl, messengerHref, messengersOf, MESSENGER_NAMES, oneLine } from "@/lib/site-core/links";
import { formatAddress } from "@/lib/site-core/locale";
import { siteNav } from "@/lib/site-core/nav";
import { pathOf } from "@/lib/site-core/routes";
import { variantOf } from "@/lib/site-core/schema";
import { pageJsonLd } from "@/lib/site-core/seo";
import { siteUrl } from "@/lib/site-core/site";
import { slotAttrs } from "@/lib/site-core/slots";

import { Breadcrumbs, JsonLd, leadHref, Platforms, type Ctx } from "./bits";
import { Consent, CookieSettingsLink } from "./Consent";
import { NetIcon } from "./icons";
import { Lightbox } from "./Lightbox";
import { Motion } from "./Motion";
import { DetailsDismiss } from "./Popups";

/** A logo of the same tone as the site (a light one on a light site, a dark one on a dark site) sits on a plate of the text colour. */
function Logo({ ctx, slot }: { ctx: Ctx; slot: string }) {
  const b = ctx.config.business;
  return (
    <a href="/" className="flex min-h-[44px] items-center gap-2" aria-label={b.name} {...slotAttrs(slot, "box")}>
      {b.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={b.logo.src} alt={b.name} className={"h-9 w-auto max-w-[180px] object-contain" + (b.logo.tone && b.logo.tone === ctx.passport.colors.scheme ? " rounded-[8px] bg-[var(--s-text)] px-2 py-1" : "")} />
      ) : (
        <span className="text-[18px] font-semibold tracking-tight" style={{ fontFamily: "var(--s-font-heading)" }}>
          {b.name}
        </span>
      )}
    </a>
  );
}

/** A feature's sign in the «Product ▾» list: a lucide icon by its name; an unknown name draws a spark. */
function NavIcon({ name }: { name?: string }) {
  const Icon = (name ? (icons as Record<string, LucideIcon>)[name] : undefined) ?? icons.Sparkles;
  return <Icon size={18} strokeWidth={1.8} aria-hidden="true" />;
}

const Chevron = () => (
  <svg className="s-drop-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function Header({ ctx }: { ctx: Ctx }) {
  const nav = siteNav(ctx.config);
  const product = !!ctx.config.product;
  const phone = product ? null : phoneLink(ctx.config.business.phone, ctx.loc.country);
  const target = nav.cta.href ?? leadHref(ctx);
  const cta = ctx.ty(nav.cta.label);
  const chats = product ? [] : messengersOf(ctx.config.business);
  const here = (path: string) => ctx.page.path === path || ctx.page.path.startsWith(path + "/");
  // `slot` — only the header's own row: the same icons inside the phone menu are not elements of the canvas.
  const chatLinks = (className: string, slot = false) =>
    chats.map((m, i) => (
      <a key={m.kind} href={messengerHref(m)} target="_blank" rel="noopener noreferrer" aria-label={MESSENGER_NAMES[m.kind]} className={"s-icon " + className} {...(slot ? slotAttrs(`frame.social.${i}`, "box") : {})}>
        <NetIcon id={m.kind} />
      </a>
    ));
  return (
    // EVERY visible piece of the header is an element of the visual editor (moved, sized, hidden by hand — tweaks), not
    // an edited text: the logo, each menu item, the phone, each messenger icon, the button, the phone menu's button.
    <header className="sticky top-0 z-40 border-b border-[var(--s-border)] bg-[var(--s-bg)]/95 backdrop-blur" {...slotAttrs("frame.header", "box")}>
      <div className="s-wrap flex h-16 items-center justify-between gap-4 md:h-[72px]">
        {/* A product's menu stands by the logo; an ordinary site's — between the logo and the phone, as it always did. */}
        <div className={product ? "flex items-center gap-8 lg:gap-10" : "contents"}>
          <Logo ctx={ctx} slot="frame.logo" />
          <nav aria-label={ctx.t("Menu")} className="hidden items-center gap-7 text-[15px] lg:flex">
            {nav.items.map((m, i) =>
              m.children?.length ? (
                // A menu item with a list under it (a product's features): opens on a press, closes on a press outside
                // and on Escape (`DetailsDismiss`), works without JavaScript.
                <details key={m.path + i} className="s-menu s-drop relative">
                  <summary className={"flex min-h-[44px] items-center gap-1.5 hover:opacity-70 " + (m.children.some((c) => here(c.path)) ? "font-semibold" : "")} {...slotAttrs(`frame.menu.${i}`, "box")}>
                    {ctx.ty(m.name)}
                    <Chevron />
                  </summary>
                  <div className="s-drop-panel">
                    <ul className={"grid gap-1 " + (m.children.length > 4 ? "grid-cols-2" : "")}>
                      {m.children.map((c) => (
                        <li key={c.path}>
                          <a href={c.path} className="s-drop-item">
                            <span className="s-drop-icon">
                              <NavIcon name={c.icon} />
                            </span>
                            <span className="grid gap-0.5">
                              <span className="whitespace-nowrap font-medium">{ctx.ty(c.name)}</span>
                              {c.line ? <span className="text-pretty text-[13px] leading-snug s-muted">{ctx.ty(c.line)}</span> : null}
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              ) : (
                <a key={m.path} href={m.path} className={"hover:opacity-70 " + (here(m.path) ? "font-semibold" : "")} {...slotAttrs(`frame.menu.${i}`, "box")}>
                  {ctx.ty(m.name)}
                </a>
              ),
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {phone ? (
            <a href={phone.href} className="hidden whitespace-nowrap text-[15px] font-medium md:inline" {...slotAttrs("frame.phone", "box")}>
              {phone.display}
            </a>
          ) : null}
          {chatLinks("hidden md:inline-flex", true)}
          {nav.signIn ? (
            <a href={nav.signIn.path} className="hidden min-h-[44px] items-center whitespace-nowrap px-2 text-[15px] hover:opacity-70 sm:inline-flex" {...slotAttrs("frame.signin", "box")}>
              {ctx.ty(nav.signIn.name)}
            </a>
          ) : null}
          <a href={target} className="s-btn hidden min-h-[42px] whitespace-nowrap px-5 text-[15px] sm:inline-flex" {...slotAttrs("frame.cta", "box")}>
            {cta}
          </a>
          <details className="s-menu relative lg:hidden">
            <summary aria-label={ctx.t("Menu")} className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--s-border)]" {...slotAttrs("frame.burger", "box")}>
              <svg className="s-menu-open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
              <svg className="s-menu-close" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </summary>
            <div className="absolute end-0 top-[52px] max-h-[calc(100svh-84px)] w-[min(88vw,340px)] overflow-y-auto rounded-[var(--s-radius)] border border-[var(--s-border)] bg-[var(--s-bg)] p-2 shadow-[0_12px_32px_rgba(0,0,0,.12)]">
              {nav.items.map((m) =>
                m.children?.length ? (
                  // On a phone the list under an item is simply shown: a heading and its lines.
                  <div key={m.path} className="pb-1">
                    <p className="px-4 pb-1 pt-3 text-[13px] s-muted">{ctx.ty(m.name)}</p>
                    {m.children.map((c) => (
                      <a key={c.path} href={c.path} className="flex min-h-[48px] items-center gap-3 rounded-[calc(var(--s-radius)/1.5)] px-4 text-[17px] hover:bg-[var(--s-surface)]">
                        <NavIcon name={c.icon} />
                        {ctx.ty(c.name)}
                      </a>
                    ))}
                  </div>
                ) : (
                  <a key={m.path} href={m.path} className="flex min-h-[48px] items-center rounded-[calc(var(--s-radius)/1.5)] px-4 text-[17px] hover:bg-[var(--s-surface)]">
                    {ctx.ty(m.name)}
                  </a>
                ),
              )}
              {nav.signIn ? (
                <a href={nav.signIn.path} className="flex min-h-[48px] items-center rounded-[calc(var(--s-radius)/1.5)] px-4 text-[17px] hover:bg-[var(--s-surface)]">
                  {ctx.ty(nav.signIn.name)}
                </a>
              ) : null}
              {phone ? (
                <a href={phone.href} className="flex min-h-[48px] items-center px-4 text-[17px] font-medium">
                  {phone.display}
                </a>
              ) : null}
              {chats.length ? <div className="flex gap-2 px-4 pb-2">{chatLinks("")}</div> : null}
              <a href={target} className="s-btn mt-1 w-full">
                {cta}
              </a>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

/**
 * The footer's own part, in columns: the logo with one line and the round network icons; then the header's menu
 * repeated in full — a product's features and «Company» (plans, blog, contacts), or an ordinary site's menu and its
 * services; the contacts. On a phone the columns stack and the icons stay in a row. An empty column is not drawn, a
 * network without a link has no icon. Restyle or rebuild it freely for the design (rule 7), keeping the `data-slot`
 * of every piece; the bottom line with ©, the documents and the language (LegalBar) is the frame's and stays
 * (rule 5 — T1's rebuilt footer lost the privacy link).
 */
function Footer({ ctx }: { ctx: Ctx }) {
  const { config, t, ty, loc } = ctx;
  const b = config.business;
  const product = config.product;
  const phone = product ? null : phoneLink(b.phone, loc.country);
  const address = product ? "" : formatAddress(b.address, loc);
  const compact = variantOf(ctx.passport, "footer") === "compact";
  const line = oneLine(ty(product?.slogan || b.whatWeDo));
  const columns = siteNav(config).columns.filter((c) => c.links.length && !(compact && c.key === "services"));
  // A product's support email lives on its contacts page; an ordinary site shows how to reach it right here.
  const contacts = !product && (phone || b.email || address);
  const count = columns.length + (contacts ? 1 : 0);
  return (
    // The footer's pieces are the editor's (moved, sized, hidden by hand); the documents stand in the frame's bottom line.
    <div className="s-wrap s-footer-grid py-12 md:py-16" style={{ "--s-foot-cols": count } as React.CSSProperties} {...slotAttrs("frame.footer", "box")}>
      <div className="s-footer-brand grid content-start gap-4">
        <Logo ctx={ctx} slot="footer.logo" />
        {line ? (
          <p className="max-w-[36ch] text-pretty s-muted" {...slotAttrs("footer.line", "box")}>
            {line}
          </p>
        ) : null}
        <Platforms ctx={ctx} messengers round slot="footer" />
      </div>
      {columns.map((col) => (
        <nav key={col.key} aria-label={ty(col.title)} className="grid content-start gap-3.5">
          <p className="s-footer-title">{ty(col.title)}</p>
          <ul className="grid text-[15px]">
            {col.links.map((m, i) => (
              <li key={m.path}>
                <a href={m.path} className="s-footer-link" {...slotAttrs(`footer.${col.key}.${i}`, "box")}>
                  {ty(m.name)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
      {contacts ? (
        <div className="grid content-start gap-3.5">
          <p className="s-footer-title">{t("Contacts")}</p>
          <div className="grid text-[15px]">
            {phone ? (
              <a href={phone.href} className="inline-flex min-h-8 items-center whitespace-nowrap text-[18px] font-semibold" {...slotAttrs("footer.phone", "box")}>
                {phone.display}
              </a>
            ) : null}
            {b.email ? (
              <a href={`mailto:${b.email}`} className="s-footer-link break-words" {...slotAttrs("footer.email", "box")}>
                {b.email}
              </a>
            ) : null}
            {address ? (
              <a href={googleMapsUrl(address)} target="_blank" rel="noopener noreferrer" className="s-footer-link text-pretty" {...slotAttrs("footer.address", "box")}>
                {ty(address)}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** "Русский", "English", "Deutsch" — the site's language in its own words. */
function languageName(lang: string): string {
  try {
    const name = new Intl.DisplayNames([lang], { type: "language" }).of(lang) ?? lang;
    return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
  } catch {
    return lang.toUpperCase();
  }
}

/**
 * The frame's thin bottom line: © year and name, the requisites, the documents (Privacy · Terms · Cookies) and the
 * site's language — on every page, whatever the footer looks like. Its pieces are elements of the visual editor too
 * (moved, sized); the documents and the requisites are what the law puts on the site — the editor never hides or
 * deletes them (slots.ts `isRequiredSlot`).
 */
function LegalBar({ ctx }: { ctx: Ctx }) {
  const { config, t } = ctx;
  const requisites = requisitesLine(config);
  return (
    <div className="s-wrap" data-site-legal="">
      <div className="flex flex-col gap-3 border-t border-[var(--s-border)] py-6 text-[13px] s-muted md:flex-row md:items-center md:justify-between md:gap-8" {...slotAttrs("frame.legal", "box")}>
        <div className="grid gap-1">
          <span {...slotAttrs("footer.copyright", "box")}>
            © {new Date().getFullYear()} {config.business.name}
          </span>
          {requisites ? <span {...slotAttrs("footer.requisites", "box")}>{requisites}</span> : null}
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-8">
          <nav aria-label={t("Documents")} className="flex flex-wrap gap-x-5" {...slotAttrs("footer.legal", "box")}>
            {legalDocs(config).map((d, i) => (
              <a key={d.id} href={`/${d.slug}`} className="s-footer-link" {...slotAttrs(`footer.legal.${i}`, "box")}>
                {d.title}
              </a>
            ))}
            {analyticsOn(config) ? (
              <span {...slotAttrs("footer.cookies", "box")}>
                <CookieSettingsLink label={t("Cookie settings")} />
              </span>
            ) : null}
          </nav>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap" {...slotAttrs("footer.language", "box")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" />
              <path d="M2.5 12h19M12 2.5c2.6 2.7 4 6 4 9.5s-1.4 6.8-4 9.5c-2.6-2.7-4-6-4-9.5s1.4-6.8 4-9.5Z" />
            </svg>
            {languageName(ctx.loc.lang)}
          </span>
        </div>
      </div>
    </div>
  );
}

/** The floating chat button on phones — the first messenger (rule 20). */
function MessengerButton({ ctx }: { ctx: Ctx }) {
  const m = messengersOf(ctx.config.business)[0];
  if (!m) return null;
  return (
    <a
      href={messengerHref(m)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${ctx.t("Write to us")}: ${MESSENGER_NAMES[m.kind]}`}
      className="fixed bottom-4 end-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--s-primary)] text-[var(--s-primary-text)] shadow-[0_8px_24px_rgba(0,0,0,.2)] md:hidden"
      {...slotAttrs("frame.chat", "box")}
    >
      <NetIcon id={m.kind} size={26} />
    </a>
  );
}

export function SiteFrame({ ctx, children }: { ctx: Ctx; children: ReactNode }) {
  const { config, t } = ctx;
  const cookies = analyticsOn(config);
  const policy = pathOf(config, "legal:cookies") ?? pathOf(config, "legal:privacy");
  return (
    <div className="site" data-kind={config.product ? "product" : "site"} data-btn={ctx.passport.shape.buttonStyle} data-reveal={ctx.passport.motion.reveal} data-zoom={ctx.passport.motion.hoverZoom ? "on" : "off"} dir={ctx.loc.lang === "ar" || ctx.loc.lang === "he" || ctx.loc.lang === "fa" ? "rtl" : "ltr"}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[var(--s-bg)] focus:px-3 focus:py-2">
        {ctx.t("Skip to content")}
      </a>
      <Header ctx={ctx} />
      <Breadcrumbs ctx={ctx} />
      <main id="main">{children}</main>
      {/* The footer's look is the site's (Footer); its legal bar is the frame's and is always there (rule 5). */}
      <footer className="border-t border-[var(--s-border)] bg-[var(--s-surface)]">
        <Footer ctx={ctx} />
        <LegalBar ctx={ctx} />
      </footer>
      <MessengerButton ctx={ctx} />
      {ctx.passport.motion.reveal !== "none" ? <Motion /> : null}
      <Lightbox text={{ close: t("Close"), prev: t("Previous picture"), next: t("Next picture"), viewer: t("Picture viewer") }} />
      <DetailsDismiss />
      {cookies ? (
        <Consent
          text={{ ask: t("We use cookies for statistics. Allow them?"), allow: t("Allow"), decline: t("Decline"), policy: t("More") }}
          metrika={config.analytics.yandexMetrika}
          ga={config.analytics.googleAnalytics}
          policyHref={policy}
        />
      ) : null}
      <JsonLd data={pageJsonLd(config, ctx.page, siteUrl())} />
      {config.example ? (
        <div className="pointer-events-none fixed bottom-3 start-3 z-30 rounded-full bg-[var(--s-text)] px-3 py-1 text-[12px] text-[var(--s-bg)] opacity-80">{t("Example content")}</div>
      ) : null}
    </div>
  );
}
