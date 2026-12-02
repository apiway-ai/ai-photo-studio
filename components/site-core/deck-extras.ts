/**
 * The deck's later rules, kept apart from Deck.tsx so that file does not grow: `DECK_EXTRA_CSS` joins `DECK_CSS` in
 * `<DeckStyles />` (after it and after the looks — what is here holds in every look). Plain strings only.
 *
 * - layout "card" (DeckSlides.tsx): the photograph fills the slide, the words lie over it on a card with ONE large
 *   rounded corner (the top right), set in from the edges. The card is the slide's own ground and ink (`--s-bg`,
 *   `--s-ink`) — so the words read in every look, a dark one too.
 * - the contents: titles beside the dots while the pointer is over them (deck-runtime.ts writes the titles and `--z`,
 *   how near the pointer is; a fine pointer only — a phone never sees it).
 * - a slide set smaller to fit a low screen (deck-runtime.ts, `shrink`) stands at its own size in the PDF and in the
 *   still frame the PowerPoint file is measured in.
 * - the line under "Save" after "Google Slides".
 */
const OVER = ".s-deck .s-deck-slide.s-deck-over";
const STORY = ".s-deck-on[data-elements=story] .s-deck-slide.s-deck-over";
const FILL = "position:absolute!important;inset:0!important;z-index:0;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;box-shadow:none!important";
/** The final frame: the card in its place, the photograph at rest (the PDF, and the same under .s-deck-still). */
const still = (root: string) => `${root} .s-deck-slide>.s-deck-body{zoom:1!important}${root} .s-deck-over .s-deck-card,${root} .s-deck-over>.s-deck-body>:first-child:not(.s-deck-card){opacity:1!important;transform:none!important}`;

export const DECK_EXTRA_CSS = [
  // layout "card"
  `${OVER}{padding:0!important}`,
  `${OVER}>.s-deck-body{position:relative!important;display:flex!important;flex-direction:column!important;justify-content:flex-end!important;align-items:flex-start!important;align-self:stretch;box-sizing:border-box;width:100%;max-width:none!important;height:100%;min-height:100svh;margin:0!important;padding:clamp(20px,4vw,60px)!important}`,
  `.s-deck-on .s-deck-slide.s-deck-over>.s-deck-body{min-height:0}`,
  `${OVER}>.s-deck-body::after{content:none!important}`,
  `${OVER}>.s-deck-body>:first-child:not(.s-deck-card){${FILL}}`,
  `${OVER}>.s-deck-body>img:first-child,${OVER}>.s-deck-body>picture:first-child>img{object-fit:cover;user-select:none;-webkit-user-select:none;-webkit-user-drag:none}`,
  `${OVER}>.s-deck-body>picture:first-child>img{width:100%;height:100%}`,
  `${OVER} .s-deck-card{position:relative;z-index:1;box-sizing:border-box;display:flex;flex-direction:column;gap:clamp(10px,1.3vw,18px);width:min(100%,clamp(320px,42vw,600px));padding:clamp(22px,3vw,46px);padding-right:clamp(30px,4.4vw,66px);background:var(--s-bg,#fff);color:var(--s-ink,#111);border-radius:0 clamp(52px,7.5vw,112px) 0 0;text-align:left}`,
  `${OVER} .s-deck-card .s-deck-h{font-size:clamp(24px,2.8vw,42px)!important;line-height:1.08;max-width:none}`,
  `${OVER} .s-deck-card .s-deck-p{font-size:clamp(15px,1.25vw,19px)!important;max-width:none}`,
  `${OVER} .s-deck-card .s-deck-list{font-size:clamp(14px,1.15vw,17px)}`,
  // the story: the photograph stands first (a slow push-in), then the card rises into its place
  `${STORY}>.s-deck-body>:first-child:not(.s-deck-card){transform:scale(calc(1.1 - var(--q) * .1))}`,
  `${STORY} .s-deck-card{--e:clamp(0,(var(--q) - .14) / .7,1);opacity:clamp(0,var(--e) * 2.5,1);transform:translateY(calc((1 - var(--e)) * 44%))}`,
  // a phone: the photograph above, the card across the foot
  `@media screen and (max-width:760px){${OVER}>.s-deck-body{padding:12px!important}${OVER} .s-deck-card{width:100%;padding:20px 28px 20px 18px;border-radius:0 44px 0 0}}`,

  // the contents beside the dots
  `.s-deck-toc{display:none}`,
  `@media (hover:hover) and (pointer:fine){`,
  // the dots lose their blend while the contents are open: a dark plate under them and under every title instead
  `.s-deck-on .s-deck-dots:is(:hover,:has(:focus-visible)){mix-blend-mode:normal;border-radius:6px;background:rgba(18,18,18,.84);box-shadow:0 0 0 8px rgba(18,18,18,.84)}`,
  `.s-deck-on .s-deck-dots:is(:hover,:has(:focus-visible)) .s-deck-toc{display:block;position:absolute;right:calc(100% + 8px);top:50%;transform:translateY(-50%);max-width:min(44vw,420px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 10px 2px;border-radius:6px;background:rgba(18,18,18,.84);color:#fff;font:500 calc(12px + var(--z,0) * 4px)/1.25 system-ui,sans-serif;letter-spacing:0;text-align:right;opacity:calc(.5 + var(--z,0) * .5);cursor:pointer}`,
  // a dot's own dimness would dim its title too: said by its colour while the contents are open
  `.s-deck-on .s-deck-dots:is(:hover,:has(:focus-visible)) button{opacity:1;background:rgba(255,255,255,.4)}`,
  `.s-deck-on .s-deck-dots:is(:hover,:has(:focus-visible)) button[aria-current]{background:#fff}`,
  `.s-deck-on .s-deck-dots button:is(:hover,[aria-current]) .s-deck-toc{opacity:1}`,
  `.s-deck-on .s-deck-dots button[aria-current] .s-deck-toc{font-weight:700}`,
  // the title under the pointer lies over its neighbours
  `.s-deck-on .s-deck-dots button:hover{z-index:1}`,
  `}`,

  // the line after "Google Slides"
  `.s-deck-save-hint{position:absolute;top:48px;right:0;width:max-content;max-width:min(340px,calc(100vw - 32px));padding:10px 14px;border-radius:12px;background:#111;color:#fff;font:500 13px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.28)}`,

  // the PDF and the still frame
  `@media print{${still(".s-deck")}.s-deck-save-hint{display:none!important}}`,
  still(".s-deck-still"),
  `.s-deck-still .s-deck-save-hint{display:none!important}`,
].join("\n");
