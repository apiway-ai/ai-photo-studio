/**
 * A presentation in Apiway's editor: ONE slide in its final frame (capability `slides`, lib/site-core/slots.ts).
 *
 * Without it the deck in Edit mode is a column of all its slides. With Apiway's "slide" command the deck shows the
 * chosen slide alone, 16:9, fitted to the window, every element in its place and nothing moving — «a classic
 * presentation with no animation».
 *
 * THE FINAL FRAME IS DEFINED ONCE — the class `s-deck-still` (Deck.tsx and deck-extras.ts: the print rules said by a
 * class). The PDF, the PowerPoint file, a template's cover and this frame all stand on it; nothing about how a slide
 * looks is written here. This file only says WHICH slide is shown and how large the frame is (`--s-still-w/h`, the
 * same two variables the PowerPoint export sets when it measures the deck in this window).
 *
 * The rest of the page (the site's header and footer) steps aside while a slide is in the frame: the published
 * presentation is the deck alone.
 *
 * ponytail: the frame is as wide as the preview, not 1440 px — a size in vw reads the window, and only a window 1440
 * wide gives the PDF's very pixels. A hand-made size is kept in px (tweaks.ts), so on a wider or narrower window it is
 * the same px, not the same share of the slide. If that ever matters, Apiway must show the preview in a 1440 px frame
 * scaled to fit (its side), and nothing changes here.
 */
import type { SiteToApiway } from "./slots";

const ON = "data-apiway-slide";
const NOW = "data-apiway-now";
const ASIDE = "data-apiway-aside";
/** Up to this width the deck is a phone's (tweaks.ts `PHONE_MAX`): the frame is the phone's screen, not 16:9. */
const PHONE = 767;
const AT = `html[data-apiway-editing] .s-deck[${ON}]`;
const CSS =
  // the frame stands in the middle of the window
  `${AT}{width:var(--s-still-w)!important;margin-inline:auto!important;margin-block-start:max(0px,calc((100svh - var(--s-still-h)) / 2))!important}` +
  `${AT} .s-deck-slide:not([${NOW}]){display:none!important}` +
  // a suggested slide (a blank to fill in) is left out of every still frame — here it is the thing being edited
  `${AT} .s-deck-slide[${NOW}]{display:grid!important}` +
  // a phone's slide may be taller than its screen (the story then stands as a column): nothing is cut in the frame
  `@media (max-width:${PHONE}px){${AT} .s-deck-slide[${NOW}]{height:auto!important;min-height:var(--s-still-h)!important}}` +
  `html[data-apiway-editing] [${ASIDE}]{display:none!important}`;

/** `changed` — the page shows other elements now (the layers are sent again). */
export function deckFrame(post: (m: SiteToApiway) => void, changed: () => void) {
  let index: number | null = null;
  let sheet: HTMLStyleElement | null = null;
  const deck = () => document.querySelector<HTMLElement>(".s-deck");
  const slidesOf = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(":scope > .s-deck-stage > .s-deck-slide"));
  /** The deck's engine (deck-runtime.ts) lays itself out again on a resize — and so do the editor's frames. */
  const refit = () => window.dispatchEvent(new Event("resize"));
  const size = (el: HTMLElement) => {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const w = vw <= PHONE ? vw : Math.min(vw, Math.floor((vh * 16) / 9));
    el.style.setProperty("--s-still-w", w + "px");
    el.style.setProperty("--s-still-h", (vw <= PHONE ? vh : Math.round((w * 9) / 16)) + "px");
  };
  /** Everything beside the deck, up to <body>: hidden while a slide is in the frame. */
  const aside = (el: HTMLElement | null) => {
    document.querySelectorAll(`[${ASIDE}]`).forEach((n) => n.removeAttribute(ASIDE));
    for (let at: HTMLElement | null = el; at && at !== document.body; at = at.parentElement)
      for (const sib of at.parentElement?.children ?? []) if (sib !== at && !/^(STYLE|SCRIPT|LINK)$/.test(sib.tagName) && !sib.hasAttribute("data-apiway-chrome")) sib.setAttribute(ASIDE, "");
  };
  const onResize = () => {
    const el = index === null ? null : deck();
    if (el) size(el);
  };
  window.addEventListener("resize", onResize);

  /* The slide in the frame, told to Apiway as markup each time it changes (a text typed, a picture replaced, an
     element moved): its row in the list of slides shows the change at once, before the next build. One slide, at
     most twice a second. */
  let told: number | undefined;
  const tell = () => {
    window.clearTimeout(told);
    told = window.setTimeout(() => {
      const el = index === null ? null : deck();
      const slide = el ? slidesOf(el)[index as number] : null;
      if (!slide) return;
      const copy = slide.cloneNode(true) as HTMLElement;
      copy.removeAttribute(NOW);
      const html = copy.outerHTML;
      if (html.length <= 600_000) post({ type: "slide-html", index: index as number, html });
    }, 500);
  };
  const watcher = typeof MutationObserver === "undefined" ? null : new MutationObserver(tell);

  /** Show slide `i` alone (clamped to the slides there are); null — the column of all slides again. */
  function show(i: number | null) {
    const el = deck();
    if (!el) return;
    const slides = slidesOf(el);
    if (i === null || !slides.length) {
      if (index === null) return;
      index = null;
      watcher?.disconnect();
      el.removeAttribute(ON);
      el.classList.remove("s-deck-still");
      el.style.removeProperty("--s-still-w");
      el.style.removeProperty("--s-still-h");
      slides.forEach((s) => s.removeAttribute(NOW));
      aside(null);
    } else {
      index = Math.max(0, Math.min(slides.length - 1, i));
      sheet ??= document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
      el.setAttribute(ON, String(index));
      el.classList.add("s-deck-still");
      slides.forEach((s, n) => s.toggleAttribute(NOW, n === index));
      size(el);
      aside(el);
      window.scrollTo(0, 0);
      post({ type: "slide", index, count: slides.length });
      watcher?.disconnect();
      watcher?.observe(slides[index], { subtree: true, childList: true, characterData: true, attributes: true });
    }
    refit();
    changed();
  }

  /** The story scrolled to slide `i` (the editor is off): its dot is the engine's own way there. */
  function watch(i: number) {
    window.setTimeout(() => {
      const el = deck();
      const slide = el ? slidesOf(el)[i] : null;
      if (!el || !slide) return;
      const dot = el.querySelectorAll<HTMLElement>(":scope > .s-deck-stage > .s-deck-dots button")[i];
      if (el.classList.contains("s-deck-on") && dot) dot.click();
      else slide.scrollIntoView({ block: "start" });
    }, 120);
  }

  /** The slide of the frame an element stands in; null — no frame, or not in a slide. */
  const slideOf = (el: Element | null): HTMLElement | null => (index === null ? null : (el?.closest<HTMLElement>(".s-deck-slide") ?? null));

  return {
    show,
    watch,
    /** The slide in the frame; null — the deck is a column. */
    at: () => index,
    slideOf,
    isSlide: (el: Element | null): boolean => index !== null && !!el?.matches(".s-deck-slide"),
    /** A press on a slide's empty ground (an invisible wrapper of the design) means the slide itself. */
    ground: (el: HTMLElement | null): HTMLElement | null => (el && !el.hasAttribute("data-slot") ? slideOf(el) : null),
    /** An element picked from outside (the layers panel) stands in another slide: that slide comes into the frame. */
    reveal(el: Element) {
      const slide = slideOf(el);
      const el0 = slide ? deck() : null;
      const i = el0 && slide ? slidesOf(el0).indexOf(slide) : -1;
      if (i >= 0 && i !== index) show(i);
    },
    stop() {
      show(null);
      watcher?.disconnect();
      window.clearTimeout(told);
      window.removeEventListener("resize", onResize);
      sheet?.remove();
    },
  };
}
