# Website core (site-core)

The ready website: pages, sections, theme, form, SEO, social pictures, favicon, legal pack and the
owner's list of requests. **The agent does not edit it** — the site is configured in `site.config.ts`
(what it says) and `style.json` (how it looks); wishes go to `app/custom/`.

## Layers
- **Core** (this module): `lib/site-core/*`, `components/site-core/*`, `app/layout.tsx`, `app/page.tsx`,
  `app/[...slug]/page.tsx`, `app/admin`, `app/public/og`, `app/public/site/lead`, `app/sitemap.ts`,
  `app/robots.ts`, `app/manifest.ts`, the icon routes.
- **Config**: `site.config.ts` (schema `lib/site-core/schema.ts` → `SiteConfig`), `style.json`
  (`StylePassport`, default "Basic minimalism"). Apiway fills both from the brief and the brand.
- **Own**: `app/custom/sections.tsx` — own sections, placed with `"custom:<name>"` in `home`.
  A section is a server component: its `ctx` holds functions (`t`, `ty`), and passing `ctx` to a `"use client"`
  component makes every page answer 500. Call `ctx.t` / `ctx.ty` in the section, give the client part strings and data.
  The home page is fully composable (`homeSectionIds`, `lib/site-core/content.ts`): the hero is a section
  like the others. `home` that starts with `"custom:<name>"` and has no `"hero"` is drawn exactly as written —
  no built-in hero; the own first screen draws the page's h1 (`pageMeta(...).h1`, slot `hero.title`).
  Only a `home` with neither gets the built-in hero on top (older sites). Hiding `"hero"` in the editor hides it.

## Pages (lib/site-core/routes.ts)
Home · services list + a page per service · portfolio + a page per case · prices (only when a
service has a real amount — FAQ is a section, never a page or menu item) · contacts · legal
documents. A page exists only when it has content. Slugs: transliterated for
Cyrillic (`/uslugi/dizajn-proekt-kvartiry`), plain words for Latin languages. Breadcrumbs on every
inner page. A second language will live under `/<lang>/`.

## A product's site (`product` in site.config.ts — the Web App kit)
With `product` set the same core draws the site of a product people sign up for, not of a service business:
- **Header**: «Product ▾» — a dropdown with every feature (its lucide icon, menu name, one line; closes on a press
  outside and on Escape; on a phone the burger shows the features as a list) · «Pricing» · «Sign in» · the button
  «Start free» (sign-up; a signed-in customer lands in the cabinet). No contacts, no request button.
- **Pages** (routes.ts): `/product/<slug>` per feature, `/pricing`, `/contacts` (the only page with a form) —
  drawn by the kit's own `app/product/[slug]`, `app/pricing`, `app/contacts`; listed in the route table so the
  sitemap, the social picture (`/public/og?p=…`), breadcrumbs and per-page SEO (`seo["feature:<slug>"]`,
  `seo.pricing`) work as for any page. The home's h1 is `hero.title` or `product.slogan`.
- **Footer**: «Product» (all features) · «Company» (Pricing · Blog · Contacts); the documents in the bottom line.
- **FAQ** section and its JSON-LD read `product.faq`; the organisation's JSON-LD is `Organization`.
- Sections follow one another without a doubled gap (`.site[data-kind="product"]`); `.s-window` is the browser
  window a screenshot stands in. A generic menu item with `children` is what draws the dropdown (`nav.ts`).

## Sections (components/site-core/sections-*.tsx)
hero (photo-full / split / text) · services (cards / list) · prices (table / cards) · portfolio
(grid / large) · reviews with the rating badge (cards / quote) · steps (numbered / line) · faq
(accordion / two-column) · contacts with a map (map-side / map-below; Yandex Maps in RU/BY/KZ…,
Google Maps elsewhere, no key) · team (grid / row) · cta with the form (band / card) · offer (band /
card) · clients (row / grid) · stats — brand numbers only (row / cards) · about (split / text) ·
gallery (grid / strip) · video — file or YouTube / Rutube / VK / Vimeo (wide / split) · footer
(full / compact). The variant comes from `style.json → sections`. A section with no content of its
own is not drawn (`lib/site-core/content.ts`).

Site rules built in (docs/SITE_AGENT_FULL_PLAN_2026_09_30.md, part 2):
- **Networks as icons** (`Platforms`, `lib/site-core/links.ts`): the real brand marks (Simple Icons, CC0 —
  `components/site-core/icons.tsx`), monochrome in the site's colours, `aria-label`, new tab; one per network
  (`business.platforms`: instagram, facebook, x, youtube, tiktok, linkedin, telegram, whatsapp, github, pinterest,
  vk…), a real profile only (a network's home page or `#` is dropped), deduped by network and by address.
- **No placeholders**: a price without a number renders nothing (`formatPrice` → ""; "on request" is
  gone); a service card is one link. `publishChecks` blocks stand-ins ("on request", "TBD", "—"…).
- **Home has no classic contacts block** — contacts live on the contacts page, header and footer; the
  lead capture is `cta`, headed by `offer` (title / text / button) when there is one.
- **One form per page**: only the `cta` section holds the form (`#lead`); every CTA button (header,
  hero, offer, service) leads there, or to the contacts page's form when the page has none.
- **Footer without a form, in columns** (2026-10-02, every kit): left — logo, one line of `whatWeDo` (first
  sentence, ≤90 chars) and the ROUND network icons; then the header's menu repeated in full («Menu», and
  «Services» with a line per service page), «Contacts» (phone, email, address as a Google Maps link); a thin bottom line the frame always keeps — ©,
  requisites, the documents (Privacy · Terms · Cookies) and the site's language. Columns stack on a phone, the icons stay in a
  row; a column without links and a network without a link are not drawn. What the menus hold: `lib/site-core/nav.ts`.
- **A one-page site** (no services, portfolio or prices pages — a landing): the menu's and the footer's «Contacts»
  is an anchor to the page's own form (`/#lead`), never a second page (`nav.ts`).
- **Headings wrap by words, never inside one**: no `overflow-wrap: anywhere` / `break-all` on a heading; from 1024 px
  the hero's heading keeps the template's size and its column takes the longest word (`.s-hero-cols`). `.s-split` —
  two columns that are one when a side is missing (no empty picture column); `.s-cards` — a row of cards that wraps
  instead of running past the column.
- **Hero on the first screen**: the split visual is capped by the screen height (cover), items
  centred; photo-full = screen minus header; phones: text first, visual ≤55svh.
- **Generated pictures** are allowed on service cards and as hero / about / CTA backgrounds (marked);
  on works/cases and people they block publishing.
- **Pictures open in the viewer** (`Lightbox.tsx`, №45): a click on any `.s-media img` (or an `img` in
  `[data-lightbox]`) opens it full screen with the pictures of its section — ← →, swipe, "3 / 18",
  caption, Esc / ✕ / click outside; no download. Pictures inside links keep the link.
- **Pop-ups in the site's design** (`Popups.tsx`, №46): `Select`, `Menu`, `Modal`, `Tooltip` — the
  passport's tokens, keyboard + ARIA, bottom sheet on phones; the header's menu closes on a click
  outside / Esc (`DetailsDismiss`). No native select / alert / confirm on a site.
- **Scroll deck** (`components/site-core/Deck.tsx`: `<Deck motion="focus|film|dive|cards|mix|none">` with `<DeckSlide>` /
  `<DeckSlide media>` / `<DeckSlide media hold={4}>`): the interactive presentation — every slide has the screen to
  itself and changes as the reader scrolls; arrows, Space and the dots move slide by slide. `motion="none"` is no
  animation: slides replace each other by a plain cut and each stands at once in its final frame, as the PDF shows
  it (for documents that inform); navigation and the PDF are the same. `<DeckReel scenes audio
  look>` is a motion film made of the page's own pictures and lines (no video file; in a held slide the reader
  scrolls through it); `<DeckCopy value href>` is a contact copied by one click; a `<video data-sound>` plays only on
  its slide and gets a sound button. "Save" (top right) gives a PDF, a PowerPoint file and ONE HTML file with the
  animation working — see "Save: PDF · PowerPoint · HTML" below.
  Its classes: `s-deck-h`, `s-deck-kicker`, `s-deck-p`, `s-deck-list`, `s-deck-grid`, `s-deck-stat`, `s-deck-table`,
  `s-deck-cols`, `s-deck-col`, `s-deck-cap`, `s-deck-note`, `s-deck-plate`, `s-deck-numbered`, `s-deck-groups` + `s-deck-rows`,
  `s-deck-gallery`, `s-deck-team`. `<Deck look="panel|glow">` is a design template's own arrangement (panels on a
  ground · a glow behind); left out, the slides are plain. With reduced motion, or a slide taller than the screen, the slides are a
  plain column.
  Looks made for a trade live in `components/site-core/deck-looks-trade.ts` (`TRADE_LOOKS`: navy, ledger, blueprint, tags,
  chrome, freight, people, terminal, pop, museum, sheet, rose, chalk, ticket, estate, course, clinic, impact, letter, neon,
  press, cause) — each its own composition; a new one is a new entry there, Deck.tsx does not grow. A picture with
  `whole: true` stands whole in a light tile (`ground` — its own plain ground colour).
- **Motion presets** (`style.json → motion`: `reveal` none / fade / fade-up, `hoverZoom`,
  `durationMs`, `easing`): sections below the first screen fade (up) in, grid items staggered
  (`Motion.tsx`, IntersectionObserver) — only for a section the visitor SCROLLED to: one that comes into view
  because the window grew (a full-page screenshot) is simply there, never caught half-transparent; linked pictures zoom 1.04 on hover; buttons lift. CSS vars
  `--s-dur --s-ease --s-shift --s-zoom`; `prefers-reduced-motion` turns all of it off; without JS
  nothing is hidden.

## Save: PDF · PowerPoint · HTML (a presentation)

The web version with its motion is the product. The PDF and the .pptx are its still outputs: every slide as its
FINAL frame, 1440×810.

- **PDF** — the browser's print (`@media print` at the end of `DECK_CSS`).
- **PowerPoint (.pptx)** — made in the browser, with no library (`savePptx` inside `mountDeck`, lib/site-core/deck-runtime.ts).
  The deck is laid out once more in a hidden frame 1440 px wide with the class `s-deck-still` (the print rules, said
  by a class — keep the two blocks of `DECK_CSS` alike). There every text, box and picture is measured and written
  as a PowerPoint object at the same place: a text box per text element (font, size, colour, bold, italic,
  letter-spacing, line height, alignment, bullets), a rectangle per background or border (fill with its
  transparency, line, round corners, an arch = `round2SameRect`), a picture per `<img>`, video poster or
  `background-image` (`object-fit: cover` is a crop, so the frame stays). Table cells are boxes with text, not a
  PowerPoint table: that draws the same in PowerPoint, Keynote and Google Slides.
- **Interactive presentation (HTML)** — one file with the animation working.

Limits of the .pptx, known and accepted:
- Not drawn: gradients (a slide's gradient ground becomes its first colour; a gradient scrim over a photo is left
  out), shadows, blur, blend modes, `clip-path` shapes other than a plain inset, inline SVG, a video without a poster
  (a dark plate stands in its place), `::before/::after` that are not `position:absolute` in a positioned element.
- Corners: all four alike, or the top pair and the bottom pair. Other mixes become the larger radius.
- Fonts are named, not carried in the file. Google Slides loads a Google font by its name; PowerPoint and Keynote use
  it when it is installed and fall back otherwise — line breaks may then differ. Each text box is as wide as its
  text was on the screen (plus a little room), so a line rarely breaks for a hair.
- A picture from another site without CORS cannot be read by the page and is left out. Pictures other than PNG and
  JPEG (webp, avif, svg) and files over 4 MB are drawn again as PNG (when see-through) or JPEG.
- On a page that cannot run the hidden frame, the deck itself stands still for a moment and is measured at the
  window's width.
- A check without a download: `const d = { test: true }; deck.dispatchEvent(new CustomEvent("s-deck-pptx", { detail: d })); await d.result`
  — the bytes (also on `window.__deckPptx`). Test: lib/code-apps/deck-pptx.test.ts in Apiway.

## Visual editor (slots)
Every element the site draws carries `data-slot="<id>"` + `data-slot-kind` (text · image · button · item
· section), and the id is where its content lives in `site.config.ts` (`lib/site-core/slots.ts`):
`hero.title`, `titles.faq`, `services.2.image`, `business.stats.0.value`, `slots.<section>.<key>`, and
`section:<home ref>` for each home section (wrapped in a `div`). Own sections read their content from
`slots["<name>"]` through `components/site-core/slots.tsx` (`SlotText`, `SlotImage`, `SlotButton`,
`slotItems`, `slotItemAttrs`); `custom:<name>@2` is a copy with its own slots. **A key under `slots` — a section's name and each of its keys —
is lowercase Latin letters, digits and dashes, starting with a letter (`^[a-z][a-z0-9-]*$`): `photo-note`, never
`photoNote`; anything else fails the schema, and Apiway refuses such an update before the build, naming the key.**
A picture not given yet is `<SlotImage … placeholder />` with the key left out: in the preview a picture's place
(«Place for a photo — replace with your own», in the site's language; `data-slot-empty`, the words are the frame's,
not a text) that takes a dropped file, «Upload a picture» or «Generate» in the editor; the published site draws
nothing there. Never a block with a text in its place. A marker of a list row (a dash, a dot, a number, a small
icon) stands in the same row as its ONE text — the editor treats the row as one element (`editor.ts` `markerRow`);
the library's own markers that stand beside several texts are elements too (`steps.<i>.mark`, `reviews.<i>.stars`).
`hidden` lists home
sections switched off: not drawn on the published site, drawn with `hidden` in the preview. A picture
may carry `focus: { x, y }` (%) — its `object-position`.
In the PREVIEW, for the app's owner only (the gate's `x-apiway-user-id` = `APIWAY_OWNER_ID`), the
layout's `PreviewBridge` loads `lib/site-core/editor.ts`: hover / select / text in place / a
picture dropped on a picture / drag of a card or section, talking by `postMessage` to Apiway's origin
(from `APIWAY_HOME_URL`) only, both ways checked. Apiway draws the frame and toolbar and saves each
change as a new version of `site.config.ts`. The published site never loads it. The same bridge, for any
viewer of the preview, hands an image pasted in the frame and a file dragged over it to Apiway's «Правки».
**Screenshots for edits.** The bridge answers Apiway's "view?" with the page, the scroll, the window, the
title, every `data-slot` element inside the window and the page's sections in order — the shot's «where»,
so the agent is told which element a mark points at and where it lives in `site.config.ts`. In the owner's
own preview tab (no Apiway around it) ONE floating group stands bottom right, always as two round icon buttons
with their names as hover hints: the camera («Screenshot for an edit», also Alt+Shift+4) and the pencil («Edit page»). The camera shoots the window (Apiway's server; the tab itself
only as a fallback — asked once, kept while the tab is open) and opens Apiway's own screenshot editor in a
frame over the page (`<Apiway>/code-apps/shot`) — never an editor of the site's own. Ctrl/Cmd+V of a picture
is an edit at once; the toast says «the edit is in the pool» with a link to it. A key pressed with Ctrl, Cmd or Alt
held inside the frame is handed to Apiway's page ("chord"), which compares it with the person's own screenshot
shortcut — plain typing is never sent. A new visible piece of a
section ships with its `data-slot`, or the shot cannot name it.

**Hand-made changes (tweaks).** In edit mode ANY selected element can be moved (drag its body — margins change,
the neighbours make room; the editor measures which margin really moves the element in its box), sized (its edges and
corners: a picture keeps its proportions at a corner and is cropped, never stretched; a text's corner scales its font,
a side its width), nudged by the arrow keys (1 px, Shift — 10), and a block (`data-slot-kind="block"`, e.g. the form's
fields `leads.form`) split into 1–3 columns from the toolbar. Each change is `tweaks.<desktop|phone>.<slot>` in
site.config.ts (`Tweak` in schema.ts) for the width the frame shows (phone ≤ 767 px) — over the design, never in a
section's code, so the agent's rebuild keeps it; "Back to the design" drops it. The layout draws them as one sheet
(`lib/site-core/tweaks.ts`, `#site-tweaks`); the editor redraws that sheet live. A picture replaced (toolbar, a file
dropped on it, or Ctrl/Cmd+V while it is selected) keeps its frame — the size in the config stays, the new picture is
cropped to it. The form's fields are the list `leads.fields` — dragged to another place like cards.

**The frame is the canvas too (2026-10-02).** EVERY visible piece of the header, the footer and the form is an
element (`data-slot-kind="box"` — moved, sized, hidden; its text is the business data, not edited here): `frame.logo`,
`frame.menu.<i>`, `frame.phone`, `frame.social.<i>`, `frame.cta`, `frame.burger`, `frame.crumbs`, `frame.chat`;
`footer.logo`, `footer.line`, `footer.socials` + `footer.social.<i>`, `footer.phone`, `footer.email`, `footer.address`,
`footer.menu.<i>` (and `footer.services.<i>`; a product's `footer.product.<i>`, `footer.company.<i>`); the bottom line
`frame.legal` with `footer.copyright`, `footer.requisites`, `footer.legal` + `footer.legal.<i>`, `footer.language`; a product's header also has `frame.signin`; `leads.consent`, `leads.marketing`, `leads.submit`. If you rebuild the header or the footer for a
design, KEEP these attributes on the pieces you draw — a piece without one cannot be picked on the canvas. A row that
should be picked whole by the first click (the network icons) also carries `data-slot-group`; a click inside the
picked row goes to the one icon. What the law puts on the site — `footer.legal*`, `footer.requisites`, `frame.legal`,
`leads.consent` (`isRequiredSlot`) — is moved and sized but never hidden or deleted.

**The canvas's gestures.** A drag from any empty place (a background, an invisible wrapper, the header, the footer)
draws a selection frame that picks what it touches; a click on an empty place — a background, an invisible wrapper,
a section's empty space — and Escape CLEAR the selection (with nothing selected the click picks that container; the
level above is Apiway's «↑» button and the layers panel); several picked elements are one object — moved by any of them and
sized by the handles of their common frame (`scaleRects`). Delete / Backspace deletes the selection: the element is
hidden at BOTH widths (`tweaks.desktop` and `tweaks.phone` → `hidden`), its neighbours take the place, the content
stays in site.config.ts. The frames follow their elements live (measured every animation frame). The editor's "ready"
names what this copy of the core can take (`EDITOR_CAPS`: `tweaks`, `group`, `style`, `theme`, `place`) — Apiway never sends or
saves anything else; a site whose core says nothing gets text and picture edits only.

**Content and panels (2026-10-02).** A text is ONE plain string in site.config.ts — there is no bold word inside a
sentence. What the editor's panels set is the look of the WHOLE element, as a tweak (capability `style`): `bold`,
`italic`, `ink` (text colour), `fill` (background), `round` (corner radius, px), `whole` (a picture shown whole, not
cropped). The space between two home sections is the lower section's top margin (`mt` of `section:<ref>`). A picture
file dropped on a picture is not shown until the person says what it is for (replace it / a new one beside it in a
gallery / the section's backdrop). Cmd/Ctrl+C, V, D and the right button are only SAID to Apiway — its clipboard lives
across the site's pages. The whole site's colours and fonts (style.json → `colors.light|dark.*`,
`fonts.heading|body.family`) are shown live by the "theme" command (capability `theme`): colours as the theme's CSS
variables, fonts by the faces the page already has (`fontStacks`, written into `#site-tweaks[data-fonts]` for the
owner's preview only), and saved into style.json as a version.

## Form and requests
≤4 fields from `leads.fields` (default all four: name, phone, email, message — the message an
optional textarea); with both phone and email on the form either one is enough. Phone → E.164 by
the site's country (libphonenumber-js), email → format + MX. Consent tick — ticked by default, still
required — with a link to the consent document (RU: the separate consent; elsewhere the privacy
policy); a separate "news and offers" tick, ticked by default (owner's decision, 2026-10-01, every country) and not
required — the visitor can untick it; posted as `marketing`. Honeypot, 8 per visitor / 60 per site in 10 minutes.
In the browser (2026-11-20): a field left wrong turns red (`:user-invalid`), a phone is checked by `pattern`
before sending, the button waits after one press. Analytics on → the footer carries «Cookie settings», which
opens the banner again; «Decline» after «Allow» reloads the page without the counter. First page + UTM tags of the visit go with the request. Posts to `/public/site/lead` (plain HTML post,
works without JS). Stored in `site_requests` (`db/migrations/150_site_requests.sql`), delivered by
`leads.to` (default telegram + email): `telegram` → `apiway.notify`, `email` → `apiway.email.send` to
`leads.email`, `app` → event `site.request` (the integrations module wires it to a CRM). Every
request with an email also goes to the owner's email marketing — `apiway.email.subscribe` → list
"Website requests — <app>", deduped by email; subscribed with the "news and offers" tick (the default),
stored as `pending` (never mailed) when the visitor unticked it. The privacy policy says the tick is pre-set and how
to undo it; every campaign letter carries an unsubscribe link. Every request also goes to the app's Leads in App Factory —
`apiway.leads.create` (statuses, the owner's Google Sheet; Telegram from there only when `leads.to` has no
`telegram`). A failure of any channel never blocks the request —
`site_requests.delivered` records it. `/admin` — the owner's list with statuses, the "Own content: N%"
card and the publish check. Messengers — `business.messengers` (whatsapp / telegram / viber; the old
single `messenger` is still read): icon links by the phone in the header / mobile menu, footer and
contacts; the first one is the floating button on phones.

## Fonts (lib/site-core/fonts-table.ts, fonts.ts)
The passport's families are self-hosted by next/font: the table's own, plus any other Google Fonts family in
`lib/site-core/fonts-extra.ts` — Apiway writes that file at assembly whenever it writes `style.json` (the website
brief, and a ready style put on a Web App). A site in a Cyrillic language gets a family that has the letters: the
family itself, its `companion` (Instrument Serif → Playfair Display — the same pair the inside themes use), or the
fallback of its kind (sans → Manrope, serif → PT Serif, display → Unbounded).

## Locale (lib/site-core/locale.ts)
`typograph(text, lang)` — every text goes through it (`ctx.ty`). `formatPrice`, `formatDate`,
`formatArea`, `formatAddress`, `servicesFor(country)` (map, analytics, webmaster, messenger, reviews
by `markets`). `<html lang>` = language-COUNTRY.

## Legal pack (lib/site-core/legal.ts)
Every site: privacy policy + terms; a cookie policy and the cookie banner only with analytics; footer links
Privacy · Terms · (Cookies); the form's consent tick links to the privacy policy. A country's laws are
named ONLY when the country is confirmed (`locale.countryConfirmed`, the brief) — never from the language:
RU — 152-ФЗ policy, a separate consent, offer and returns for `shop: true`; EU/UK — GDPR, Impressum for
DE/AT; US — CCPA; UA — the Ukrainian law's name in the short texts. Otherwise the NEUTRAL one-screen
texts (en / ru / uk): who we are, what the form collects, why, not shared, retention, how to delete,
the date (`legal.updated`). The original site's own legal pages (`legal.imported`, content import —
`legalIdOf` recognises them) are shown verbatim. Templates end with "Template — not legal advice".
Missing RU requisites or an unconfirmed country → `legalWarnings()`.

## SEO and pictures
Per page: title, description, one h1 (main query + city), canonical, robots, Open Graph + Twitter
with an absolute `og:image` (`/public/og?p=<path>`, 1200×630, next/og, Cyrillic font passed
explicitly), JSON-LD (LocalBusiness + AggregateRating, Service + Offer, FAQPage, BreadcrumbList).
`sitemap.xml`, `robots.txt`. Icons: `/favicon.ico`, `/icon.svg`, `/icon` (512), `/apple-icon`
(180), `/icon-192.png`, `/icon-maskable.png`, manifest.

The site's address is read only from `APIWAY_APP_DOMAIN` (set by Apiway when the own domain is
active; `APIWAY_CUSTOM_DOMAIN` — old alias), `domain` in site.config.ts, or `APP_URL`. With a custom domain, the Apiway address
answers `noindex` (the platform adds the 301). The preview and `example: true` are always `noindex`.

## For Apiway (import as data, no runtime)
- `lib/site-core/schema.ts` — `SiteConfig`, `StylePassport` (zod), `BASIC_MINIMALISM`,
  `renderSiteConfigSource(config)`; only imports `zod`.
- `lib/site-core/checks.ts` — `publishChecks(config)` → `{ ok, blocking, warnings, ownContentPercent }`.
- `lib/site-core/content.ts` — `contentShare`, `findPlaceholders`, `hasContent`.
- `lib/site-core/legal.ts` — `jurisdiction`, `legalDocs`, `legalWarnings`.
- `lib/site-core/fonts-table.ts` — `FONT_TABLE`, `resolveFont(family, lang, google?)` (with a Google Fonts lookup any
  free Google family resolves to itself; Apiway then writes `lib/site-core/fonts-extra.ts`, which self-hosts it
  through next/font like the table's families).

## Env
`APIWAY_APP_DOMAIN` (optional, set by Apiway; alias `APIWAY_CUSTOM_DOMAIN`), `APP_URL` through `publishedUrl()`, `APIWAY_SLOT`.

## The first screen opens at once

A site is opened from a link or an ad: its first screen must stand in a fraction of a second.

- **No loading screen over a visitor's page.** The app has no `app/loading.tsx` (this module's `drops` takes the
  starter's out); only `/admin` has one. Behind a loading screen the page's content stands hidden until its end
  arrived. Never add a `loading.tsx` or a `<Suspense>` above a public page.
- **The first screen's picture comes first**: `eager` on `Img` gives `fetchPriority="high"`. One picture per page.
- **Pictures are kept by the CDN.** On the published site a `/content/…` picture carries `?v=<server start>`
  (`lib/site-core/kept-src.ts`), and `next.config.ts` answers it as unchanging. Draw a picture through `Img`, or
  pass its address through `keptSrc`.
- Nothing on the first screen waits for a script or an animation: reveal starts below the first screen (`Motion.tsx`).

## Without its keys

On Apiway nothing to set: the platform signs the owner in before `/admin`. A production copy hosted WITHOUT
Apiway (an open-source copy) has no such gate: `/admin` then asks for the browser password `ADMIN_PASSWORD`
(`ADMIN_USER`, default `admin`) in `proxy.ts` and stays closed while it is not set. In `npm run dev` it is open.
