/**
 * Variations of the trade looks (deck-looks-trade.ts): the same arrangement on another ground, in other colours and with
 * one device of its own — a second template for a trade without a second stylesheet. Pure data: `of` is the base look,
 * `map` says which of the base's colours become which (a `#hex` key also moves the colour's `rgba(r,g,b` form), `add` are
 * the variation's own rules, written like the base's (`&` — the look's root, `%C` — its cards) and placed after them.
 * A variation is named `<base>-<its own word>`: the base's rules then reach it through `[data-look|=<base>]` at no cost.
 * The type pairing is not here: fonts come from the deck's style (`--s-font-heading`, the body's family).
 */
export const VARIANT_LOOKS = ["navy-pine", "notes-kraft", "counsel-bench", "ledger-tally", "diary-scaffold", "tags-flyer", "chrome-pit", "freight-plant", "people-crew", "terminal-amber", "pop-mint", "museum-sage", "sheet-safelight", "rose-arch", "chalk-slate", "ticket-rail", "estate-stone", "course-seed", "clinic-tide", "impact-blaze", "letter-garden", "neon-marquee", "press-gazette", "cause-grove"] as const;

export type LookVariant = { of: string; map: Record<string, string>; add: string[] };

export const LOOK_VARIANTS: Record<(typeof VARIANT_LOOKS)[number], LookVariant> = {
  // a company: pine and copper; the rule under a heading is double, a card's edge runs down its left side
  "navy-pine": {
    of: "navy",
    map: { "#c8a45a": "#e0a36b", "#0e1d38": "#10302a", "rgba(9,19,40": "rgba(8,26,22" },
    add: ["& .s-deck-h::after{height:4px;background:none;border-block:1px solid #e0a36b}", "%C>*{border-top:0;border-left:3px solid #e0a36b}"],
  },
  // a workshop: kraft paper, index cards pinned straight under a strip of tape, an orange marker
  "notes-kraft": {
    of: "notes",
    map: { "#fbfaf5": "#eadfc8", "#22242a": "#2a2118", "#dbe5ef": "#d9caa8", "#f0a79f": "#5aa39a", "#fff3a8": "#fffaf0", "#ffd3dc": "#dff3e4", "#cdeeff": "#ffe2cf", "#ffe45c": "#ffb86b" },
    add: ["& .s-deck-h,%C h3,& .s-deck-stat{font-weight:400}", "%C>:nth-child(n){rotate:none;border-top:8px solid #5aa39a}"],
  },
  // chambers: bottle green and gold; clauses are numbered in Roman numerals, a double rule stands over the heading
  "counsel-bench": {
    of: "counsel",
    map: { "#7a1f2b": "#c9a86a", "#f6f1e7": "#16221e" },
    add: ['%C>*::before{content:counter(cl,upper-roman) "."}', "& .s-deck-h{padding-left:0;border-left:0;padding-top:.4em;border-top:3px double #c9a86a}"],
  },
  // a statement: green-bar paper — every other row of a table is tinted, a double red rule runs down the margin
  "ledger-tally": {
    of: "ledger",
    map: {},
    add: [
      "& .s-deck-table tbody tr:nth-child(odd){background:color-mix(in srgb,#1c6b45 9%,transparent)}",
      "& .s-deck-table thead th{border-bottom-color:#1c6b45}",
      "& .s-deck-stat{color:#1c6b45}",
      "& .s-deck-slide:not(.s-deck-media)>.s-deck-body::before{width:3px;background:none;border-inline:1px solid #c0392b;opacity:.5}",
    ],
  },
  // a building site: sand and signal blue, the barrier tape — yellow and dark — runs along the TOP of the slide
  "diary-scaffold": {
    of: "diary",
    map: { "#f26b1d": "#1456c8", "#1b1b1b": "#1c2530", "#e9e9e6": "#f3efe4" },
    add: ["& .s-deck-slide:not(.s-deck-media)::before{top:0;bottom:auto;background:repeating-linear-gradient(-45deg,#ffc400 0 14px,#1c2530 14px 28px)}"],
  },
  // a neighbourhood service: pale sky and one blue, the small line is a round badge
  "tags-flyer": {
    of: "tags",
    map: { "#fbf6ec": "#eaf3fb", "#1c1a17": "#14233a", "#e2572b": "#1d5fd1" },
    add: ["& .s-deck-kicker{align-self:flex-start;padding:.5em 1.1em;border-radius:999px;background:#1d5fd1;color:#fff;opacity:1}"],
  },
  // a race garage: midnight blue and amber, two slashes before the small line, a second bar beside the one at the foot
  "chrome-pit": {
    of: "chrome",
    map: { "#e1251b": "#ffb400" },
    add: [
      '& .s-deck-kicker::before{content:"//";width:auto;height:auto;margin-right:.5em;vertical-align:baseline;background:none;transform:none}',
      "& .s-deck-slide:not(.s-deck-media)::before{box-shadow:calc(-1 * clamp(74px,10.5vw,150px)) 0 0 0 rgba(255,180,0,.35)}",
      "& .s-deck-before h3{color:#0d1320}",
    ],
  },
  // a plant: containers in rust, steel, olive and graphite, a dotted conveyor line at the foot
  "freight-plant": {
    of: "freight",
    map: { "#15202b": "#1e2a26", "#d9542b": "#a4472a", "#1f5fa8": "#3c5a78", "#2f7d5b": "#55682f", "#8a2f2f": "#3a3f45" },
    add: ["& .s-deck-slide:not(.s-deck-media)::before{border-top:4px dotted color-mix(in srgb,var(--s-ink,#1e2a26) 35%,transparent)}"],
  },
  // a team: cool paper and indigo, every picture a soft square
  "people-crew": {
    of: "people",
    map: { "#e4572e": "#4457e6", "#ffd9c7": "#d5dcff", "#cfe6ff": "#ffe1c9", "#fbf7f1": "#f3f5fc" },
    add: ["& .s-deck-cols img,%C img,& .s-deck-team img{border-radius:30%}"],
  },
  // an amber console: blue-black and amber, a shell prompt before the heading, a hash before the small line
  "terminal-amber": {
    of: "terminal",
    map: { "#3ddc84": "#ffb454", "#33423a": "#2e3550", "#4a5e53": "#56608a", "#101612": "#12172a", "#27322b": "#232a45" },
    add: ['& .s-deck-h::before{content:"$ "}', '& .s-deck-kicker::before{content:"# "}'],
  },
  // a poster on mint: black capitals, violet marks, the cards' hard shadow is violet
  "pop-mint": {
    of: "pop",
    map: { "#ffe94a": "#b8f5d0", "#ff3d7f": "#6a35ff", "#111": "#0e2a1c" },
    add: ["%C>*{box-shadow:6px 6px 0 #6a35ff}"],
  },
  // a sage wall: the works hang in oak frames
  "museum-sage": {
    of: "museum",
    map: { "#f5f3ef": "#dfe5dc", "#e7e2da": "#c9d1c5", "#cfc9bf": "#b3bdae", "#1a1a1a": "#1d2620" },
    add: ["& .s-deck-gallery img,& .s-deck-cols img,%C img,& .s-deck-team img,& .s-deck-before img{border:clamp(4px,.5vw,7px) solid #7a5a36}"],
  },
  // a darkroom: red-black under the safelight, the chosen frame circled in yellow pencil, a print with an even border
  "sheet-safelight": {
    of: "sheet",
    map: { "#0a0a0a": "#170b0c", "#f2a33a": "#ff6a5a", "#e5372b": "#ffd23f", "#141414": "#1f1112", "#1d1d1d": "#291617" },
    add: ["& .s-deck-cols img{border-bottom-width:10px;rotate:1.5deg}"],
  },
  // an atelier: pale olive, an upright serif, pictures under an arch
  "rose-arch": {
    of: "rose",
    map: { "#b56f66": "#5f6c38", "#c98f86": "#9aa672", "#fff8f5": "#f8f9f2", "#f8ebe6": "#eceee4", "#d9b3ab": "#c3cba6", "#3b2a2a": "#2b3024" },
    add: ["& .s-deck-h{font-style:normal}", "& .s-deck-cols img,%C img{border-radius:999px 999px 0 0}"],
  },
  // a bistro's slate: blue-grey and pink chalk, a double line under the heading, cells drawn in one stroke
  "chalk-slate": {
    of: "chalk",
    map: { "#23302b": "#1f2633", "#f0c66b": "#f6a6a0", "#f3efe4": "#f1f3f6" },
    add: ["& .s-deck-h{text-decoration-style:double}", "%C>*{border-style:solid}"],
  },
  // a rail pass: pale sky and rust, square card tickets, the route is a double rail
  "ticket-rail": {
    of: "ticket",
    map: { "#f3ead9": "#e9f0f4", "#0f6e73": "#c8472d", "#1b1b1b": "#15283a" },
    add: ["%C>*{border-radius:4px}", "& .s-deck-steps>*{border-top:4px double #c8472d}"],
  },
  // a stone house: stone and terracotta, the price of a row stands in a filled tag
  "estate-stone": {
    of: "estate",
    map: { "#1f5d4c": "#9a4a2b" },
    add: ["& .s-deck-kicker::before{border-radius:50%}", "%C:has(>*>img):not(:has(>:nth-child(4)))>*>.s-deck-stat{justify-self:start;padding:.25em .6em;background:#9a4a2b;color:#fff}"],
  },
  // a seedling: mint and deep green, module numbers in soft squares on a dashed path
  "course-seed": {
    of: "course",
    map: { "#5b3df5": "#0b7d56", "#cfc5ff": "#bfe8d4", "#f3f0ff": "#eefaf2", "#ddd6ff": "#d3f0e2" },
    add: ["%C>*::before{border-radius:12px}", "%C>:not(:last-child)::after{border-top-style:dashed}"],
  },
  // a practice by the sea: white and teal, the small line is a tab with a bar, figures stand in soft tiles
  "clinic-tide": {
    of: "clinic",
    map: { "#1769e0": "#0b7f74", "#dce7f7": "#d5ece8", "#e9f1fe": "#e4f4f1", "#eef4fe": "#eaf6f4", "#cfe0fb": "#c4e6e0", "#f4f8ff": "#f2faf8", "#9fc0f3": "#8fcfc5", "#e3eefd": "#dcf1ed", "#fbfdff": "#fbfefd", "#f1f6fe": "#eef8f6", "#0d2a55": "#0c3b36" },
    add: ["& .s-deck-kicker{border-radius:6px;border-left:3px solid #0b7f74}", "%C:has(.s-deck-stat)>*{border-radius:20px}"],
  },
  // a fight gym: midnight and hot orange, a slab's edge runs down its left side
  "impact-blaze": {
    of: "impact",
    map: { "#d7ff3a": "#ff5a1f", "#0a0a0a": "#0b1020", "#161616": "#141a2e", "#1f1f1f": "#1b2238", "#333": "#2b3350", "#3a3a3a": "#343d5c" },
    add: ["%C>*{border-top:0;border-left:6px solid #ff5a1f}"],
  },
  // a garden party: pale sage and leaf green, one line of frame with an arched top
  "letter-garden": {
    of: "letter",
    map: { "#b89b5e": "#7d8f5a", "#8d7440": "#55663a", "#d9c9a3": "#c5d0b0", "#faf6ee": "#f3f6ef" },
    add: ["& .s-deck-slide:not(.s-deck-media)::before{outline:0;border-radius:clamp(60px,10vw,160px) clamp(60px,10vw,160px) 0 0}"],
  },
  // a theatre's marquee: night, amber and red, frames made of bulbs
  "neon-marquee": {
    of: "neon",
    map: { "#ff3dbd": "#ffb000", "#3df2ff": "#ff4d5a", "#0b0614": "#0a0f1c" },
    add: ["%C>*{border-style:dotted;border-width:3px}"],
  },
  // an evening paper: salmon stock, a heavy claret rule under the masthead, the small line and the drop cap in claret
  "press-gazette": {
    of: "press",
    map: { "#f4f0e6": "#fff1e5" },
    add: [
      "& .s-deck-kicker{color:#9e2f50}",
      "& .s-deck-slide:not(.s-deck-media)>.s-deck-body::before{border-top-width:4px;border-top-color:#9e2f50}",
      "& .s-deck-slide:not(.s-deck-media):not(:last-of-type):not(:has(.s-deck-cols,.s-deck-grid,.s-deck-table)) .s-deck-p::first-letter{color:#9e2f50}",
    ],
  },
  // a grove: leaf green on pale green, a full rule under every figure instead of a short bar
  "cause-grove": {
    of: "cause",
    map: { "#e8472b": "#1f7a4d", "#ffd9b8": "#cfe6d6", "#f3e3d3": "#dcebdd", "#fff8f0": "#f7fbf6", "#fff3e8": "#eef6ee" },
    add: ["%C:has(.s-deck-stat)>*::after{width:100%;height:3px;border-radius:0}"],
  },
};
