/**
 * The deck's behaviour, apart from its markup (components/site-core/Deck.tsx): no "use client", no imports — so
 * Apiway can also read this function's source on the server when it publishes a presentation as one file.
 */
/**
 * The deck's whole behaviour. SELF-CONTAINED on purpose — it reads everything from the DOM and uses no name from
 * outside its own body: its source text is the script of the saved HTML file. Returns the cleanup.
 */
export function mountDeck(el: HTMLElement): () => void {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  /** Part of a screen a slide takes to come in or go out; in a mix one move covers the whole change. */
  const EDGE = 0.34;
  const MIX_EDGE = 0.62;
  // "none" — no animation: slides replace each other by a plain cut and every slide stands in its final frame.
  const none = el.dataset.motion === "none";
  const story = !none && el.dataset.elements === "story";
  const smooth = (v: number) => v * v * (3 - 2 * v); // in and out, so a move never starts or ends with a jerk
  const stage = el.querySelector<HTMLElement>(":scope > .s-deck-stage");
  if (!stage) return () => undefined;
  const slides = Array.from(stage.children).filter((c) => c.classList.contains("s-deck-slide")) as HTMLElement[];
  const mix = el.dataset.motion === "mix";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const offs: (() => void)[] = [];
  // Never one word alone on the last line (owner, 2026-10-09): the last two words of every heading, caption and
  // paragraph are held together by a non-breaking space. CSS balancing cannot do it for three words in a narrow card
  // («Total Sizes / Required»). Done on the page, not in the stored text — the editor turns such a space back into a
  // plain one when it saves. A long last word is left alone: glued, the pair would overflow its box.
  const glue = (root: HTMLElement) => {
    root.querySelectorAll<HTMLElement>(".s-deck-h,.s-deck-p,.s-deck-aside,.s-deck-cap,.s-deck-note,.s-deck-kicker,.s-deck-grid h3,.s-deck-grid p,.s-deck-list li,.s-deck-table th,.s-deck-table td").forEach((node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let last: Text | null = null;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.textContent ?? "").trim()) last = n as Text;
      if (!last) return;
      const text = last.textContent ?? "";
      const cut = text.replace(/\s+$/, "").lastIndexOf(" ");
      if (cut < 0) return;
      if (text.slice(cut + 1).indexOf("\u00a0") >= 0) return; // the last pair is held already (a second mount, or the author's own)
      const tail = text.slice(cut + 1).trim();
      const head = text.slice(0, cut);
      // three words at least in the whole text, and a pair short enough to stand on a line of a phone
      // a short heading (four words and fewer) is left to the balancer: glued, its FIRST word would stand alone
      if (node.childNodes.length === 1 && head.trim().split(/\s+/).length < 4) return;
      const before = head.slice(head.lastIndexOf(" ") + 1);
      if (tail.length > 12 || before.length + tail.length > 18) return;
      last.textContent = `${head}\u00a0${text.slice(cut + 1)}`;
    });
  };
  glue(el);
  // A gallery follows its pictures: when most of them are upright, the tiles stand upright in one row
  // instead of cutting heads off in wide bands. Read from the pictures themselves, once they have loaded.
  el.querySelectorAll<HTMLElement>(".s-deck-gallery:not(.s-deck-strip)").forEach((g) => {
    const imgs = Array.from(g.querySelectorAll("img"));
    const read = () => {
      const known = imgs.filter((m) => m.naturalWidth > 0);
      if (known.length && known.filter((m) => m.naturalHeight > m.naturalWidth * 1.1).length * 2 > known.length) g.classList.add("s-deck-tall");
    };
    imgs.forEach((m) => (m.complete ? 0 : m.addEventListener("load", read, { once: true })));
    read();
  });
  const on = (target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn, opts);
    offs.push(() => target.removeEventListener(type, fn, opts));
  };

  // Each slide's own move: the deck's, or — in a mix — by what the slide is, in turn. `<DeckSlide motion>` wins.
  const turn = { text: 0, media: 0 };
  slides.forEach((s) => {
    const media = s.classList.contains("s-deck-media");
    const mixed = media ? ["cards", "dive"][turn.media++ % 2] : ["focus", "film"][turn.text++ % 2];
    s.dataset.m = none ? "none" : s.dataset.motion || (mix ? mixed : el.dataset.motion || "focus");
    if (none) s.style.setProperty("--q", "1");
  });
  // A slide may hold the stage for several screens of scroll (a film the reader scrolls through).
  // In the story template a slide that has a headline AND something under it stays for longer: the headline is
  // read alone first, then the rest arrives (rule 2).
  // The FIRST slide is never told part by part: it is what a person sees on opening the link, before any scroll — it
  // stands whole, as its final frame (owner, 2026-10-09: «первый слайд всегда без скролла, уже как бы финальный»).
  // A card over a photograph (layout "card") is not told either: its photograph stands first, then the card arrives.
  const told = (s: HTMLElement) => s !== slides[0] && story && !s.classList.contains("s-deck-media") && !s.classList.contains("s-deck-over") && !!s.querySelector(".s-deck-h") && !!s.querySelector(".s-deck-body :is(p, li, img, video, table, h3, .s-deck-stat):not(.s-deck-kicker)");
  const holds = slides.map((s, i) => Math.max(1, parseFloat(s.dataset.hold || "") || (told(s) ? 2.5 : story && i > 0 ? 1.6 : 1)));
  const starts: number[] = [];
  holds.reduce((sum, h, i) => ((starts[i] = sum), sum + h), 0);
  el.style.setProperty("--s-deck-n", String(holds.reduce((a, b) => a + b, 0)));
  const phase = (x: number, i: number) => {
    if (i >= slides.length) return { t: 0, o: 0 };
    // No animation: a slide is on or off — it changes where the dots do (half a screen before its start).
    if (none) return { t: i === 0 || x >= starts[i] - 0.5 ? 1 : 0, o: i < slides.length - 1 && x >= starts[i + 1] - 0.5 ? 1 : 0 };
    const edge = mix ? MIX_EDGE : EDGE;
    const end = starts[i] + holds[i];
    // In a mix the next slide arrives OVER this one (never through it), so "out" is exactly the next one's "in".
    return { t: i === 0 ? 1 : clamp((x - starts[i] + edge) / edge), o: i === slides.length - 1 ? 0 : clamp((x - end + (mix ? edge : 2 * edge)) / edge) };
  };
  // A screen is what the CSS calls one — 100svh: on a phone innerHeight grows when the address bar hides, svh does not.
  const ruler = document.createElement("i");
  ruler.className = "s-deck-ruler";
  ruler.setAttribute("aria-hidden", "true");
  ruler.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
  el.appendChild(ruler);
  offs.push(() => ruler.remove());
  const vh = () => ruler.offsetHeight || innerHeight;
  const top = () => el.getBoundingClientRect().top + scrollY;
  const go = (i: number, into = 0) => scrollTo({ top: top() + (starts[Math.max(0, Math.min(slides.length - 1, i))] + into) * vh(), behavior: none ? "auto" : "smooth" });
  /** How far into its own stretch a slide stands whole — its final frame. */
  const whole = (i: number) => Math.max(0.3, holds[i] - (holds[i] >= 2 ? 1.3 : 1));
  let current = -1;
  let live = false;

  // Films ------------------------------------------------------------------------------------------------
  type Reel = { box: HTMLElement; slide: number; scenes: HTMLElement[]; bars: HTMLElement[]; at: number; timer: number; scrub: boolean; seconds: number };
  const reels: Reel[] = Array.from(el.querySelectorAll<HTMLElement>(".s-reel")).map((box) => {
    const slide = slides.findIndex((s) => s.contains(box));
    return { box, slide, scenes: Array.from(box.querySelectorAll<HTMLElement>(".s-reel-scene")), bars: Array.from(box.querySelectorAll<HTMLElement>(".s-reel-bars button")), at: -1, timer: 0, scrub: false, seconds: parseFloat(box.dataset.seconds || "3.4") || 3.4 };
  });
  const show = (r: Reel, i: number) => {
    if (r.at === i) return;
    r.at = i;
    r.scenes.forEach((s, j) => s.classList.toggle("is-on", j === i));
    r.bars.forEach((b, j) => {
      b.classList.toggle("is-done", j < i || (r.scrub && j === i));
      b.classList.toggle("is-on", !r.scrub && j === i);
    });
  };
  const play = (r: Reel, playing: boolean) => {
    r.box.classList.toggle("s-reel-live", playing);
    clearInterval(r.timer);
    r.timer = 0;
    if (!playing) return show(r, -1);
    if (r.at < 0) show(r, 0);
    if (!r.scrub) r.timer = window.setInterval(() => show(r, (r.at + 1) % r.scenes.length), r.seconds * 1000);
  };
  reels.forEach((r) =>
    r.bars.forEach((b, j) =>
      on(b, "click", () => {
        if (r.scrub) return go(r.slide, ((j + 0.5) / r.scenes.length) * (holds[r.slide] - 1));
        show(r, -1);
        show(r, j);
      }),
    ),
  );
  offs.push(() => reels.forEach((r) => clearInterval(r.timer)));

  // Sound ------------------------------------------------------------------------------------------------
  const soundBtn = stage.querySelector<HTMLButtonElement>(":scope > .s-deck-sound");
  let sound = false;
  const setSound = (v: boolean) => {
    sound = v;
    el.querySelectorAll<HTMLMediaElement>("video[data-sound], audio[data-sound]").forEach((m) => (m.muted = !v));
    if (soundBtn) {
      soundBtn.textContent = (v ? soundBtn.dataset.on : soundBtn.dataset.off) || "";
      soundBtn.setAttribute("aria-pressed", String(v));
    }
  };
  if (soundBtn) on(soundBtn, "click", () => setSound(!sound));

  // The stage --------------------------------------------------------------------------------------------
  // A dot for every slide there is: a published file has lost its suggested slides, their dots are hidden (not
  // removed — in the preview they are React's).
  const dots = Array.from(stage.querySelectorAll<HTMLElement>(":scope > .s-deck-dots button")).filter((d, i) => !(d.hidden = i >= slides.length));
  dots.forEach((d, i) => on(d, "click", () => go(i)));
  // The contents (owner, 2026-10-09): with the pointer over the dots every slide's title stands beside its dot — the
  // nearest one larger, the rest falling off with the distance; a click on a title is a click on its dot. A slide
  // without a headline shows its caption, else its number. Shown by CSS on hover with a fine pointer only (a phone
  // never sees it), and never in a still frame or a PDF — the dots themselves are not drawn there.
  const dotsBox = dots.length ? dots[0].parentElement : null;
  if (dotsBox) {
    dots.forEach((d, i) => {
      d.querySelectorAll(".s-deck-toc").forEach((n) => n.remove()); // a saved copy carries the ones made before it
      const s = slides[i];
      const h = s ? s.querySelector<HTMLElement>(".s-deck-h") : null;
      const copy = h ? h.querySelector<HTMLElement>("button[data-value]") : null;
      const cap = s ? s.querySelector<HTMLElement>(".s-deck-cap") : null;
      const clean = (v?: string | null) => (v || "").replace(/\s+/g, " ").trim();
      const said = clean(copy ? copy.dataset.value : h ? h.textContent : "") || clean(cap ? cap.textContent : "");
      const label = document.createElement("span");
      label.className = "s-deck-toc";
      label.textContent = said ? (said.length > 56 ? said.slice(0, 55).trimEnd() + "…" : said) : String(i + 1);
      d.setAttribute("aria-label", i + 1 + " / " + dots.length);
      d.appendChild(label);
    });
    on(dotsBox, "pointermove", (ev) => {
      const y = (ev as PointerEvent).clientY;
      dots.forEach((d) => {
        const r = d.getBoundingClientRect();
        const near = Math.max(0, 1 - Math.abs(y - (r.top + r.height / 2)) / 96);
        d.style.setProperty("--z", (near * near).toFixed(3));
      });
    });
    on(dotsBox, "pointerleave", () => dots.forEach((d) => d.style.removeProperty("--z")));
    offs.push(() => dots.forEach((d) => (d.style.removeProperty("--z"), d.querySelectorAll(".s-deck-toc").forEach((n) => n.remove()))));
  }
  const now = (at: number) => {
    if (at === current) return;
    current = at;
    slides.forEach((s, i) => {
      s.toggleAttribute("data-now", i === at);
      // a clip under a Play button waits for the press; leaving its slide stops it and brings the button back
      s.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => {
        const clip = m.closest(".s-deck-clip");
        if (i === at) {
          if (!clip) void m.play().catch(() => undefined);
        } else {
          m.pause();
          clip?.removeAttribute("data-playing");
        }
      });
    });
    dots.forEach((d, i) => (i === at ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current")));
    if (soundBtn) soundBtn.hidden = !slides[at]?.querySelector("[data-sound]");
    reels.forEach((r) => play(r, r.slide === at));
  };
  // A slide taller than the screen (a long one on a phone) would be cut by the stage — then the deck stays a column,
  // where nothing is ever hidden. Measured as a column, again on every resize.
  // One slide a little taller than the screen does not turn the whole deck into a column (№20, 2026-10-09): its body
  // is set smaller — CSS zoom, so the layout itself shrinks and nothing is cut — until the slide fits. Under the floor
  // the text would be too small to read: only then the deck is a column. → the scale (1 = as it is), 0 = does not fit.
  const bodies = slides.map((s) => s.querySelector<HTMLElement>(":scope > .s-deck-body"));
  const zooms = slides.map(() => 1);
  const shrink = (s: HTMLElement, body: HTMLElement | null) => {
    if (s.scrollHeight <= vh() + 1) return 1;
    const floor = innerWidth <= 760 ? 0.9 : 0.75; // a phone's text is small already
    const cs = getComputedStyle(s);
    const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0); // the slide's own padding does not shrink
    let k = 1;
    // a picture as wide as its column does not get lower when the text does — so measured again, four times at most
    for (let n = 0; body && n < 4 && s.scrollHeight > vh() + 1; n++) {
      k = Math.floor(((k * (vh() - pad)) / Math.max(1, s.scrollHeight - pad)) * 100 - (n ? 1 : 0)) / 100;
      if (!(k >= floor)) break;
      body.style.setProperty("zoom", String(k));
    }
    if (body && k >= floor && s.scrollHeight <= vh() + 1) return k;
    if (body) body.style.removeProperty("zoom");
    return 0;
  };
  // A page copied from a reference (kind "page"): a text that outgrows its own block — taller than the block by over 30%, wider
  // than it by over 10% (another font sets the same words a little wider), or past the page — is set smaller step by step, never under 0.55 of its size.
  // Container units: the scale holds at every width and in the PDF. On a phone the page is a column (no fitting).
  const fitPages = () => {
    el.querySelectorAll<HTMLElement>(".s-deck-ptext").forEach((b) => {
      b.style.setProperty("--k", "1");
      const p = b.firstElementChild as HTMLElement | null;
      const page = b.parentElement;
      if (!p || !page || !b.clientWidth || getComputedStyle(b).position !== "absolute") return;
      for (let k = 1, n = 0; n < 12 && k > 0.55; n++) {
        const r = p.getBoundingClientRect();
        const c = page.getBoundingClientRect();
        const over = p.scrollHeight > b.clientHeight * 1.3 + 2 || p.scrollWidth > b.clientWidth * 1.1 + 2 || r.bottom > c.bottom + 1 || r.right > c.right + 1;
        if (!over) break;
        k = Math.max(0.55, k * 0.92);
        b.style.setProperty("--k", String(k));
      }
    });
  };
  const fit = () => {
    fitPages();
    el.classList.remove("s-deck-on");
    slides.forEach((s, i) => {
      bodies[i]?.style.removeProperty("zoom");
      s.removeAttribute("data-fit");
    });
    // While Apiway's editor is on (Edit mode marks the page) the deck is a column too: a pinned, overlapped slide
    // cannot be clicked, framed or dragged.
    const free = calm || document.documentElement.hasAttribute("data-apiway-editing");
    // every slide is measured (not only up to the first that fails): a slide set smaller says its scale in its own
    // data-fit, one that cannot fit says "no" — a check names it
    slides.forEach((s, i) => {
      zooms[i] = free ? 1 : shrink(s, bodies[i]);
      if (zooms[i] !== 1) s.dataset.fit = zooms[i] ? String(zooms[i]) : "no";
    });
    live = !free && zooms.every((k) => k > 0);
    // a column is read at its own size: no slide stays smaller there
    if (!live)
      slides.forEach((s, i) => {
        bodies[i]?.style.removeProperty("zoom");
        if (zooms[i]) s.removeAttribute("data-fit");
        zooms[i] = 1;
      });
    // Apiway's slide editor holds ONE slide in its final frame (editor-deck.ts: `data-apiway-slide` + .s-deck-still) —
    // the PDF's frame, so with the same classes the PDF has; nothing runs (`live` stays false).
    el.classList.toggle("s-deck-on", live || (free && el.hasAttribute("data-apiway-slide")));
    // Said on the element, so a check (and the builder) can see a deck that fell back to a column because a slide
    // does not fit this screen even at its smallest: data-fit="no".
    el.dataset.fit = live || free ? "yes" : "no";
    // The headline starts in the middle of the screen: how far that is from its own place.
    if (story && live)
      slides.forEach((s, i) => {
        const h = told(s) ? s.querySelector<HTMLElement>(".s-deck-h") : null;
        s.classList.toggle("s-deck-told", !!h);
        if (!h) return;
        h.style.setProperty("--dy", "0px");
        const a = h.getBoundingClientRect();
        const b = s.getBoundingClientRect();
        // a length inside a body set smaller is drawn smaller too — the way is said in the body's own measure
        h.style.setProperty("--dy", Math.round((b.top + b.height / 2 - (a.top + a.height / 2)) / (zooms[i] || 1)) + "px");
      });
    reels.forEach((r) => {
      r.scrub = live && r.slide >= 0 && holds[r.slide] > 1;
      r.box.classList.toggle("s-reel-scrub", r.scrub);
    });
    if (live) return;
    slides.forEach((s) => {
      s.inert = false;
      s.style.visibility = "";
      s.removeAttribute("data-now");
    });
    current = -1;
    // As a column every film simply plays.
    reels.forEach((r) => play(r, true));
    if (soundBtn) soundBtn.hidden = true;
  };
  const paint = () => {
    if (!live) return;
    const x = -el.getBoundingClientRect().top / vh();
    slides.forEach((s, i) => {
      const p = phase(x, i);
      s.style.setProperty("--t", p.t.toFixed(4));
      s.style.setProperty("--o", p.o.toFixed(4));
      // Off the stage a slide takes no clicks and is not read out.
      s.inert = p.t === 0 || p.o === 1;
      // A slide that only stepped back is gone once the next one has arrived — else it shows again under a next
      // slide that later leaves.
      s.style.visibility = p.t === 0 || (p.o === 1 && phase(x, i + 1).t === 1) ? "hidden" : "";
      // Where the scroll stands inside this slide's own stretch (0 → 1): what its elements are placed by.
      // A slide told part by part is WHOLE before the next one starts to come (owner, 2026-10-08: «должен быть момент,
      // где кадр финальный — как он на PDF будет»): its things arrive over the stretch before the last 1.3 screens —
      // 0.3 of a screen it stands finished, then the last screen is the next slide's arrival.
      // Every other slide the same (owner, 2026-10-09): it holds 1.6 screens, its things are in place 0.6 of a screen
      // in, the next one starts to arrive 0.62 (a mix) or 0.68 before the end — 0.3 of a screen in between it stands
      // as its final frame.
      if (story) s.style.setProperty("--q", i === 0 ? "1" : smooth(clamp((x - starts[i]) / whole(i))).toFixed(4));
    });
    let at = 0;
    starts.forEach((st, i) => {
      if (x >= st - 0.5) at = i;
    });
    now(at);
    // A film in a held slide follows the scroll, scene by scene.
    // A film in a held slide IS the scroll: every scene's wipe, its picture's slow push-in and its words are placed
    // by where the scroll stands inside the slide — the reader drags the film like a tape, forwards and back.
    reels.forEach((r) => {
      if (!r.scrub || r.slide !== at) return;
      const n = r.scenes.length;
      const p = clamp((x - starts[at]) / (holds[at] - 1)) * n;
      r.scenes.forEach((sc, j) => {
        const q = p - j; // < 0 not yet · 0…1 its own stretch · > 1 passed
        sc.style.setProperty("--q", q.toFixed(4));
        sc.style.setProperty("--e", (j === 0 ? 1 : clamp((q + 0.3) / 0.3)).toFixed(4));
        sc.style.setProperty("--c", clamp((q + 0.3) / 1.3).toFixed(4));
      });
      r.bars.forEach((b, j) => b.style.setProperty("--f", clamp(p - j).toFixed(4)));
      show(r, Math.min(n - 1, Math.floor(p)));
    });
  };
  fit();
  paint();
  // Pictures and web fonts arrive after the first measure and change a slide's height: measured again, once a frame,
  // the reader kept where they were (as a column the page is shorter for a moment). Never in a still frame — an export.
  let gone = false;
  offs.push(() => (gone = true));
  let due = 0;
  const refit = () => {
    if (gone || due) return;
    due = requestAnimationFrame(() => {
      due = 0;
      if (gone || el.classList.contains("s-deck-still")) return;
      const y = scrollY;
      fit();
      if (scrollY !== y) scrollTo({ top: y, behavior: "instant" });
      paint();
    });
  };
  on(el, "load", refit, { capture: true }); // a picture's load does not bubble
  if (document.fonts) void document.fonts.ready.then(refit);
  const edited = new MutationObserver(() => {
    fit();
    paint();
  });
  edited.observe(document.documentElement, { attributes: true, attributeFilter: ["data-apiway-editing"] });
  offs.push(() => edited.disconnect());
  // A scroll event comes once a frame already — painting straight from it leaves nothing to get stuck.
  on(window, "scroll", paint, { passive: true });
  on(window, "resize", () => {
    fit();
    paint();
  });

  // Analytics ---------------------------------------------------------------------------------------------
  // A published presentation is a file in a frame of apiway.ai/deck/<id> (lib/code-apps/deck-publish.ts): it tells
  // that page which slide is on the stage — and, below, which Save was clicked — and the page counts the views
  // (lib/code-apps/deck-analytics). Nothing is read back; opened on its own, the deck says nothing. As a column the
  // slide is the one under the middle of the window. "hello" — the page asks again when it started to listen late.
  let said = -1;
  const say = () => {
    if (parent === window) return;
    let at = current;
    if (!live) slides.forEach((s, i) => (at = i === 0 || s.getBoundingClientRect().top <= innerHeight / 2 ? i : at));
    if (at < 0 || at === said) return;
    said = at;
    parent.postMessage({ apiwayDeck: 1, slide: at, count: slides.length }, "*");
  };
  say();
  on(window, "scroll", say, { passive: true });
  on(window, "resize", say);
  on(window, "message", (e) => {
    if ((e as MessageEvent).source !== parent || (e as MessageEvent).data?.apiwayDeck !== "hello") return;
    said = -1;
    say();
  });
  on(window, "keydown", (ev) => {
    const e = ev as KeyboardEvent;
    if (!live || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]")) return;
    const r = el.getBoundingClientRect();
    // Only while the deck holds the screen — the rest of the page keeps its own keys.
    if (r.top > 1 || r.bottom < vh() - 1) return;
    const step = ["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key) ? -1 : 0;
    if (!step || (step > 0 && current === slides.length - 1) || (step < 0 && current === 0)) return;
    e.preventDefault();
    // A key lands on the slide's final frame — at its start the story has shown nothing yet. A film scrolled
    // through starts at its first scene.
    const to = current + step;
    go(to, story && to > 0 && !reels.some((r) => r.scrub && r.slide === to) ? whole(to) : 0);
  });

  // A wheel gesture turns ONE slide, like a presentation, not a page to scroll a screen at a time (owner, 2026-11-02:
  // «презентация не чувствительна к скроллу мышки»). One notch of a mouse or one swipe of a trackpad is enough; the
  // trackpad's inertia that follows is swallowed until the wheel goes quiet. Past the first and the last slide the
  // page scrolls as usual (a footer under the deck). A slide that holds the stage for a film keeps the wheel's own scroll.
  if (!story && matchMedia("(pointer: fine)").matches) {
    let acc = 0;
    let locked = false;
    let quiet = 0;
    let since = 0;
    let last = 0;
    // The lock opens when the wheel has been quiet for 180 ms AND the turn is 420 ms old — the end of one gesture.
    const release = () => {
      const now = Date.now();
      const wait = Math.max(180 - (now - last), 420 - (now - since));
      if (wait > 0) quiet = window.setTimeout(release, wait);
      else {
        locked = false;
        acc = 0;
      }
    };
    on(
      window,
      "wheel",
      (ev) => {
        const e = ev as WheelEvent;
        if (!live || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
        const r = el.getBoundingClientRect();
        if (r.top > 1 || r.bottom < vh() - 1) return; // the deck does not hold the screen: the page's own scroll
        if (reels.some((x) => x.scrub && x.slide === current)) return;
        const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
        const dir = d > 0 ? 1 : -1;
        if (!locked && ((dir > 0 && current === slides.length - 1) || (dir < 0 && current === 0))) return;
        e.preventDefault();
        last = Date.now();
        if (locked) return;
        acc += d;
        if (Math.abs(acc) < 24) return;
        locked = true;
        since = last;
        acc = 0;
        go(current + dir);
        clearTimeout(quiet);
        quiet = window.setTimeout(release, 420);
      },
      { passive: false },
    );
    offs.push(() => clearTimeout(quiet));
  }

  // The heavy wheel (rule 3): on a desktop the page takes a part of every wheel move and eases into it. The
  // keyboard, the scrollbar and touch stay the browser's own.
  if (story && !calm && matchMedia("(min-width: 1024px) and (pointer: fine)").matches) {
    const GEAR = 0.6;
    let target = scrollY;
    let cur = scrollY;
    let run = 0;
    const step = () => {
      cur += (target - cur) * 0.11;
      if (Math.abs(target - cur) < 0.5) cur = target;
      scrollTo(0, cur);
      run = cur === target ? 0 : requestAnimationFrame(step);
    };
    on(
      window,
      "wheel",
      (ev) => {
        const e = ev as WheelEvent;
        if (!live || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        const max = document.documentElement.scrollHeight - innerHeight;
        const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
        target = Math.max(0, Math.min(max, (run ? target : scrollY) + d * GEAR));
        if (!run) {
          cur = scrollY;
          run = requestAnimationFrame(step);
        }
      },
      { passive: false },
    );
    offs.push(() => cancelAnimationFrame(run));
  }

  // A clip beside the words: Play starts it without sound; a click on the playing clip pauses it again.
  on(el, "click", (e) => {
    const clip = (e.target as HTMLElement).closest<HTMLElement>(".s-deck-clip");
    const video = clip?.querySelector("video");
    if (!clip || !video) return;
    if (video.paused) {
      video.muted = true;
      void video.play().then(() => clip.setAttribute("data-playing", ""), () => undefined);
    } else {
      video.pause();
      clip.removeAttribute("data-playing");
    }
  });

  // A contact copied by one click --------------------------------------------------------------------------
  on(el, "click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>(".s-deck-copy button");
    const mark = btn?.querySelector<HTMLElement>(".s-deck-copy-mark");
    if (!btn || !mark || mark.dataset.busy || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(btn.dataset.value || "")
      .then(() => {
        const was = mark.innerHTML;
        mark.dataset.busy = "1";
        mark.textContent = btn.dataset.copied || "Copied";
        setTimeout(() => {
          mark.innerHTML = was;
          delete mark.dataset.busy;
        }, 1600);
      })
      .catch(() => undefined); // no clipboard here (a frame without permission): the text stays selectable
  });

  // Save: a PDF (print) or one HTML file ---------------------------------------------------------------------
  const menu = stage.querySelector<HTMLElement>(":scope > .s-deck-save > .s-deck-save-menu");
  const saveBtn = stage.querySelector<HTMLElement>(":scope > .s-deck-save > button");
  if (menu && saveBtn) {
    const inline = (url: string): Promise<string> =>
      !url || url.startsWith("data:")
        ? Promise.resolve(url)
        : fetch(url)
            .then((r) => (r.ok ? r.blob() : null))
            .then(
              (blob) =>
                // ponytail: a file over 6 MB (a long track, a video) stays a link — it plays with internet, and the
                // HTML stays small enough to send by mail. Carry it inside when someone needs sound offline.
                blob && blob.size <= 6 * 1024 * 1024
                  ? new Promise<string>((ok) => {
                      const f = new FileReader();
                      f.onload = () => ok(String(f.result));
                      f.readAsDataURL(blob);
                    })
                  : url,
              () => url,
            );
    const down = (blob: Blob, ext: string) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = ((document.title || el.querySelector(".s-deck-h")?.textContent || "presentation").replace(/[^A-Za-z0-9À-￿]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "presentation") + "." + ext;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };

    // PowerPoint -------------------------------------------------------------------------------------------
    // The .pptx is every slide's FINAL frame (the PDF's), rebuilt from what the browser drew: the deck is laid out
    // once more in a hidden 1440×810 frame with the class s-deck-still (Deck.tsx — the print rules, said by a class),
    // every text, box and picture is measured there and written as an editable PowerPoint object at the same place.
    // The model's units are PowerPoint's own: EMU for places (1440 px = 12192000), hundredths of a point for type.
    type Fill = [string, number]; // "RRGGBB", alpha 0…1
    type Geo = [string, number, number]; // preset shape, its one or two corner values
    type Run = { t: string; br?: 1; sz: number; c: Fill; b?: boolean; i?: boolean; u?: boolean; f?: string; pf?: number; sp?: number };
    type Shape = { k: "rect" | "text" | "pic"; x: number; y: number; w: number; h: number; z?: number; geo?: Geo; fill?: Fill; line?: [string, number, number]; runs?: Run[]; al?: string; ls?: number; nowrap?: boolean; rtl?: boolean; bu?: number[]; img?: number; crop?: number[] };
    type Sheet = { bg: string; shapes: Shape[] };
    type Media = { ext: string; data: Uint8Array };

    /** A zip without compression: enough for a .pptx, and nothing to carry. */
    const zip = (files: [string, Uint8Array][]): Uint8Array => {
      const table: number[] = [];
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
      }
      const pack = (sizes: number[], vals: number[]) => {
        const b = new Uint8Array(sizes.reduce((a, n) => a + n, 0));
        const v = new DataView(b.buffer);
        let o = 0;
        sizes.forEach((n, i) => {
          if (n === 2) v.setUint16(o, vals[i], true);
          else v.setUint32(o, vals[i], true);
          o += n;
        });
        return b;
      };
      const parts: Uint8Array[] = [];
      const index: Uint8Array[] = [];
      let at = 0;
      files.forEach((f) => {
        const name = new TextEncoder().encode(f[0]);
        let crc = -1;
        for (let i = 0; i < f[1].length; i++) crc = table[(crc ^ f[1][i]) & 255] ^ (crc >>> 8);
        crc = (crc ^ -1) >>> 0;
        const n = f[1].length;
        parts.push(pack([4, 2, 2, 2, 2, 2, 4, 4, 4, 2, 2], [0x04034b50, 20, 0, 0, 0, 33, crc, n, n, name.length, 0]), name, f[1]);
        index.push(pack([4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 2, 2, 2, 2, 2, 4, 4], [0x02014b50, 20, 20, 0, 0, 0, 33, crc, n, n, name.length, 0, 0, 0, 0, 0, at]), name);
        at += 30 + name.length + n;
      });
      const size = index.reduce((a, b) => a + b.length, 0);
      const all = parts.concat(index, [pack([4, 2, 2, 2, 2, 4, 4, 2], [0x06054b50, 0, 0, files.length, files.length, size, at, 0])]);
      const out = new Uint8Array(at + size + 22);
      let o = 0;
      all.forEach((b) => {
        out.set(b, o);
        o += b.length;
      });
      return out;
    };

    /** The .pptx package: the least PowerPoint, Keynote and Google Slides all open without a word. */
    const pptx = (sheets: Sheet[], media: Media[], title: string): Uint8Array => {
      const O = "http://schemas.openxmlformats.org/";
      const NS = ' xmlns:a="' + O + 'drawingml/2006/main" xmlns:r="' + O + 'officeDocument/2006/relationships" xmlns:p="' + O + 'presentationml/2006/main"';
      const T = "application/vnd.openxmlformats-officedocument.";
      const R = "officeDocument/2006/relationships/";
      // eslint-disable-next-line no-control-regex
      const esc = (s: string) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const files: [string, Uint8Array][] = [];
      const add = (name: string, xml: string) => files.push([name, new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + xml)]);
      const rels = (name: string, list: string[][]) => add(name, '<Relationships xmlns="' + O + 'package/2006/relationships">' + list.map((r, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + O + r[0] + '" Target="' + r[1] + '"/>').join("") + "</Relationships>");
      const fill = (c?: Fill) => (c && c[1] > 0 ? '<a:solidFill><a:srgbClr val="' + (/^[0-9a-fA-F]{6}$/.test(c[0]) ? c[0] : "000000") + '">' + (c[1] < 1 ? '<a:alpha val="' + Math.round(c[1] * 100000) + '"/>' : "") + "</a:srgbClr></a:solidFill>" : "<a:noFill/>");
      const gd = (name: string, v: number) => '<a:gd name="' + name + '" fmla="val ' + Math.max(0, Math.min(50000, Math.round(v))) + '"/>';
      const tree = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
      const ground = (hex: string) => "<p:bg><p:bgPr>" + fill([hex, 1]) + "<a:effectLst/></p:bgPr></p:bg>";
      const map = "<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>";
      const three = (s: string) => s + s + s;
      const ph = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
      const face = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
      const list = sheets.length ? sheets : [{ bg: "FFFFFF", shapes: [] }];

      add(
        "[Content_Types].xml",
        '<Types xmlns="' + O + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>' +
          [["ppt/presentation.xml", "presentationml.presentation.main"], ["ppt/slideMasters/slideMaster1.xml", "presentationml.slideMaster"], ["ppt/slideLayouts/slideLayout1.xml", "presentationml.slideLayout"], ["ppt/theme/theme1.xml", "theme"], ["docProps/app.xml", "extended-properties"]]
            .concat(list.map((_, n) => ["ppt/slides/slide" + (n + 1) + ".xml", "presentationml.slide"]))
            .map((p) => '<Override PartName="/' + p[0] + '" ContentType="' + T + p[1] + '+xml"/>')
            .join("") +
          '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
      );
      rels("_rels/.rels", [[R + "officeDocument", "ppt/presentation.xml"], ["package/2006/relationships/metadata/core-properties", "docProps/core.xml"], [R + "extended-properties", "docProps/app.xml"]]);
      const day = new Date().toISOString().slice(0, 19) + "Z";
      add("docProps/core.xml", '<cp:coreProperties xmlns:cp="' + O + 'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + esc(title) + '</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">' + day + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + day + "</dcterms:modified></cp:coreProperties>");
      add("docProps/app.xml", '<Properties xmlns="' + O + 'officeDocument/2006/extended-properties"><Application>Apiway</Application><Slides>' + list.length + "</Slides></Properties>");
      add("ppt/presentation.xml", "<p:presentation" + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + list.map((_, n) => '<p:sldId id="' + (256 + n) + '" r:id="rId' + (n + 3) + '"/>').join("") + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
      rels("ppt/_rels/presentation.xml.rels", [[R + "slideMaster", "slideMasters/slideMaster1.xml"], [R + "theme", "theme/theme1.xml"]].concat(list.map((_, n) => [R + "slide", "slides/slide" + (n + 1) + ".xml"])));
      add(
        "ppt/theme/theme1.xml",
        '<a:theme xmlns:a="' + O + 'drawingml/2006/main" name="Deck"><a:themeElements><a:clrScheme name="Deck">' +
          "dk1 lt1 dk2 lt2 accent1 accent2 accent3 accent4 accent5 accent6 hlink folHlink".split(" ").map((n, i) => "<a:" + n + '><a:srgbClr val="' + (i % 2 ? "FFFFFF" : "111111") + '"/></a:' + n + ">").join("") +
          '</a:clrScheme><a:fontScheme name="Deck"><a:majorFont>' + face + "</a:majorFont><a:minorFont>" + face + '</a:minorFont></a:fontScheme><a:fmtScheme name="Deck"><a:fillStyleLst>' + three(ph) + "</a:fillStyleLst><a:lnStyleLst>" + three('<a:ln w="9525">' + ph + "</a:ln>") + "</a:lnStyleLst><a:effectStyleLst>" + three("<a:effectStyle><a:effectLst/></a:effectStyle>") + "</a:effectStyleLst><a:bgFillStyleLst>" + three(ph) + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>",
      );
      add("ppt/slideMasters/slideMaster1.xml", "<p:sldMaster" + NS + "><p:cSld>" + ground("FFFFFF") + "<p:spTree>" + tree + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>');
      rels("ppt/slideMasters/_rels/slideMaster1.xml.rels", [[R + "slideLayout", "../slideLayouts/slideLayout1.xml"], [R + "theme", "../theme/theme1.xml"]]);
      add("ppt/slideLayouts/slideLayout1.xml", "<p:sldLayout" + NS + ' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>' + tree + "</p:spTree></p:cSld>" + map + "</p:sldLayout>");
      rels("ppt/slideLayouts/_rels/slideLayout1.xml.rels", [[R + "slideMaster", "../slideMasters/slideMaster1.xml"]]);

      list.forEach((sheet, n) => {
        const links: string[][] = [[R + "slideLayout", "../slideLayouts/slideLayout1.xml"]];
        const used: Record<number, number> = {};
        let id = 1;
        const body = sheet.shapes.map((s) => {
          const m = s.k === "pic" ? media[s.img ?? -1] : undefined;
          if (s.k === "pic" && !m) return "";
          id++;
          const g = s.geo;
          const sp = '<p:spPr><a:xfrm><a:off x="' + Math.round(s.x) + '" y="' + Math.round(s.y) + '"/><a:ext cx="' + Math.max(0, Math.round(s.w)) + '" cy="' + Math.max(0, Math.round(s.h)) + '"/></a:xfrm><a:prstGeom prst="' + (g ? g[0] : "rect") + '"><a:avLst>' + (g && (g[0] === "roundRect" || g[0] === "round1Rect") ? gd("adj", g[1]) : g && g[0] === "round2SameRect" ? gd("adj1", g[1]) + gd("adj2", g[2]) : "") + "</a:avLst></a:prstGeom>";
          if (m) {
            const img = s.img ?? 0;
            const rid = used[img] || (used[img] = links.push([R + "image", "../media/image" + (img + 1) + "." + m.ext]));
            const c = s.crop;
            return '<p:pic><p:nvPicPr><p:cNvPr id="' + id + '" name="Picture ' + id + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId' + rid + '"/>' + (c && c.some((v) => v > 0) ? '<a:srcRect l="' + c[0] + '" t="' + c[1] + '" r="' + c[2] + '" b="' + c[3] + '"/>' : "") + "<a:stretch><a:fillRect/></a:stretch></p:blipFill>" + sp + "</p:spPr></p:pic>";
          }
          const text = s.k === "text";
          const head = '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + (text ? "Text " : "Shape ") + id + '"/><p:cNvSpPr' + (text ? ' txBox="1"' : "") + "/><p:nvPr/></p:nvSpPr>" + sp;
          if (!text) return head + fill(s.fill) + (s.line ? '<a:ln w="' + Math.max(1, Math.round(s.line[2])) + '">' + fill([s.line[0], s.line[1]]) : "<a:ln><a:noFill/>") + "</a:ln></p:spPr></p:sp>";
          const bu = s.bu;
          const runs = (s.runs || []).map((r) => {
            const pr = ' sz="' + Math.max(100, Math.min(400000, Math.round(r.sz))) + '"' + (r.b ? ' b="1"' : "") + (r.i ? ' i="1"' : "") + (r.u ? ' u="sng"' : "") + (r.sp ? ' spc="' + Math.max(-400000, Math.min(400000, Math.round(r.sp))) + '"' : "");
            const font = r.f ? ' typeface="' + esc(r.f) + '"' + (r.pf ? ' pitchFamily="' + r.pf + '" charset="0"' : "") + "/>" : "";
            return r.br ? "<a:br><a:rPr" + pr + "/></a:br>" : "<a:r><a:rPr" + pr + ' dirty="0">' + fill(r.c) + (font ? "<a:latin" + font + "<a:ea" + font + "<a:cs" + font : "") + "</a:rPr><a:t>" + esc(r.t) + "</a:t></a:r>";
          });
          return (
            head + '<a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="' + (s.nowrap ? "none" : "square") + '" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="' + (s.al || "l") + '"' + (bu ? ' marL="' + bu[0] + '" indent="-' + bu[0] + '"' : "") + (s.rtl ? ' rtl="1"' : "") + ">" +
            (s.ls ? '<a:lnSpc><a:spcPts val="' + Math.max(100, Math.min(158400, Math.round(s.ls))) + '"/></a:lnSpc>' : "") + (bu ? (bu[1] ? '<a:buAutoNum type="arabicPeriod" startAt="' + Math.min(32767, bu[1]) + '"/>' : '<a:buFont typeface="Arial"/><a:buChar char="•"/>') : "<a:buNone/>") + "</a:pPr>" + runs.join("") + "</a:p></p:txBody></p:sp>"
          );
        });
        add("ppt/slides/slide" + (n + 1) + ".xml", "<p:sld" + NS + "><p:cSld>" + ground(sheet.bg) + "<p:spTree>" + tree + body.join("") + "</p:spTree></p:cSld>" + map + "</p:sld>");
        rels("ppt/slides/_rels/slide" + (n + 1) + ".xml.rels", links);
      });
      media.forEach((m, i) => files.push(["ppt/media/image" + (i + 1) + "." + m.ext, m.data]));
      return zip(files);
    };

    /** Measure a deck that stands still (s-deck-still) and build the file from what is on the screen. */
    const capture = (root: HTMLElement): Promise<Uint8Array> => {
      type Box = number[]; // left, top, right, bottom — the screen's px
      const cv = document.createElement("canvas");
      cv.width = cv.height = 1;
      const pen = cv.getContext("2d", { willReadFrequently: true });
      const tints: Record<string, Fill> = {};
      // Any CSS colour (rgb, oklch, color-mix…) → what PowerPoint takes: the canvas turns it into sRGB.
      const tint = (css: string): Fill => {
        if (tints[css]) return tints[css];
        if (!pen || !css) return ["000000", css ? 1 : 0];
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = "#000";
        pen.fillStyle = css;
        pen.fillRect(0, 0, 1, 1);
        const d = pen.getImageData(0, 0, 1, 1).data;
        return (tints[css] = [((1 << 24) | (d[0] << 16) | (d[1] << 8) | d[2]).toString(16).slice(1).toUpperCase(), Math.round((d[3] / 255) * 100) / 100]);
      };
      const px = (v: string) => parseFloat(v) || 0;
      const cut = (a: Box, b: Box): Box | null => {
        const c = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
        return c[2] - c[0] > 0.2 && c[3] - c[1] > 0.2 ? c : null;
      };
      // Rounded corners as PowerPoint's own shapes: all four alike, or the top pair and the bottom pair (an arch).
      const round = (cs: CSSStyleDeclaration, w: number, h: number): Geo | undefined => {
        const m = Math.min(w, h);
        const r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(m / 2, v.indexOf("%") > 0 ? (parseFloat(v) / 100) * m : px(v)));
        const top = Math.max(r[0], r[1]);
        const foot = Math.max(r[2], r[3]);
        if (top + foot < 0.5) return undefined;
        // one corner only, the top right (a card over a photograph): PowerPoint's own shape for it
        if (r[1] > 0.5 && r[0] + r[2] + r[3] < 0.5) return ["round1Rect", (r[1] / m) * 100000, 0];
        if (parseFloat(cs.borderTopLeftRadius) >= 50 && cs.borderTopLeftRadius.indexOf("%") > 0 && top === foot) return ["ellipse", 0, 0];
        return Math.abs(top - foot) < 0.5 ? ["roundRect", (top / m) * 100000, 0] : ["round2SameRect", (top / m) * 100000, (foot / m) * 100000];
      };
      const faces: Record<string, string> = {};
      // The first family of the stack, without the build's own marks; a generic name → a font every program has.
      const face = (stack: string) => {
        if (faces[stack]) return faces[stack];
        const f = stack.split(",")[0].trim().replace(/^["']|["']$/g, "").replace(/^__/, "").replace(/_(Fallback_)?[0-9a-f]{6}$/i, "").replace(/_/g, " ");
        return (faces[stack] = /^(ui-)?monospace$/.test(f) ? "Courier New" : /^(ui-)?serif$/.test(f) ? "Georgia" : /^(sans-serif|system-ui|ui-sans-serif|ui-rounded|-apple-system|BlinkMacSystemFont|cursive|fantasy|)$/.test(f) ? "Arial" : f);
      };

      // Pictures: the file's own bytes when they are a PNG or a JPEG of a sane size, else drawn again.
      const media: Media[] = [];
      const pool: Record<string, Promise<number[]>> = {}; // → [its number, width, height]
      const keep = (data: ArrayBuffer, ext: string, w: number, h: number) => [media.push({ ext, data: new Uint8Array(data) }) - 1, w, h];
      const bake = (im: HTMLImageElement, blob: Blob | null, mul?: boolean): Promise<number[]> => {
        const w = im.naturalWidth || 1200;
        const h = im.naturalHeight || 1200;
        if (!mul && blob && /^image\/(png|jpe?g)$/.test(blob.type) && blob.size < 4e6) return blob.arrayBuffer().then((b) => keep(b, blob.type === "image/png" ? "png" : "jpeg", w, h));
        const q = Math.min(1, (mul ? 1600 : 2400) / Math.max(w, h));
        const c = document.createElement("canvas");
        c.width = Math.round(w * q);
        c.height = Math.round(h * q);
        const probe = document.createElement("canvas");
        probe.width = probe.height = 48;
        const g = c.getContext("2d");
        const pg = probe.getContext("2d");
        if (!g || !pg) return Promise.reject();
        g.drawImage(im, 0, 0, c.width, c.height);
        if (mul) {
          // a picture laid on the slide by "multiply" (a thing shot on white, standing on the slide's colour): a slide file
          // has no blend modes, so its white becomes clear — each dot keeps its darkness as opacity
          const px = g.getImageData(0, 0, c.width, c.height);
          const d = px.data;
          for (let i = 0; i < d.length; i += 4) {
            const m = Math.min(d[i], d[i + 1], d[i + 2]) / 255;
            const a = 1 - m;
            if (a < 0.02) d[i + 3] = 0;
            else {
              d[i] = ((d[i] / 255 - m) / a) * 255;
              d[i + 1] = ((d[i + 1] / 255 - m) / a) * 255;
              d[i + 2] = ((d[i + 2] / 255 - m) / a) * 255;
              d[i + 3] = a * d[i + 3];
            }
          }
          g.putImageData(px, 0, 0);
        }
        pg.drawImage(c, 0, 0, 48, 48);
        const dots = pg.getImageData(0, 0, 48, 48).data; // a foreign picture without CORS throws here — it is left out
        let clear = false;
        for (let i = 3; i < dots.length; i += 4) if (dots[i] < 250) clear = true;
        return new Promise<Blob | null>((ok) => c.toBlob(ok, clear ? "image/png" : "image/jpeg", 0.9)).then((out) => (out ? out.arrayBuffer() : Promise.reject())).then((b) => keep(b, clear ? "png" : "jpeg", w, h));
      };
      const load = (url: string, node?: HTMLImageElement, mul = !!node && getComputedStyle(node).mixBlendMode === "multiply", key = url + (mul ? "*" : "")) =>
        pool[key] ||
        (pool[key] = fetch(url)
          .then((r) => (r.ok ? r.blob() : Promise.reject()))
          .then(
            (blob) => {
              const src = URL.createObjectURL(blob);
              const free = () => URL.revokeObjectURL(src);
              const job = new Promise<HTMLImageElement>((ok, no) => {
                const im = new Image();
                im.onload = () => ok(im);
                im.onerror = no;
                im.src = src;
              }).then((im) => bake(im, blob, mul));
              job.then(free, free);
              return job;
            },
            () => (node && node.naturalWidth ? bake(node, null, mul) : Promise.reject()),
          ));

      const jobs: Promise<unknown>[] = [];
      const sheets: Sheet[] = Array.from(root.querySelectorAll<HTMLElement>(":scope > .s-deck-stage > .s-deck-slide:not([data-suggested])")).map((slide) => {
        const frame = slide.getBoundingClientRect();
        const k = 12192000 / (frame.width || 1440); // EMU in one px of this slide
        const pt = (v: number) => Math.round((v * k) / 127); // px → hundredths of a point
        const shapes: Shape[] = [];
        const put = (s: Shape, b: Box) => {
          s.x = Math.round((b[0] - frame.left) * k);
          s.y = Math.round((b[1] - frame.top) * k);
          s.w = Math.round((b[2] - b[0]) * k);
          s.h = Math.round((b[3] - b[1]) * k);
          return s;
        };
        const pic = (url: string, node: HTMLImageElement | undefined, b: Box, fit: string, pos: string, geo: Geo | undefined, clip: Box, hole: Geo | undefined, z: number) => {
          const s: Shape = { k: "pic", x: 0, y: 0, w: 0, h: 0, z, img: -1 };
          shapes.push(s);
          jobs.push(
            load(new URL(url, document.baseURI).href, node).then(
              (m) => {
                const at = pos.split(" ").map((v) => (v.indexOf("%") > 0 ? parseFloat(v) / 100 : 0.5));
                let l = b[0];
                let t = b[1];
                let w = b[2] - b[0];
                let h = b[3] - b[1];
                let sx = 0;
                let sy = 0;
                let sw = m[1];
                let sh = m[2];
                if (fit === "cover") {
                  // object-fit: cover = a crop of the file, the frame stays
                  const q = Math.max(w / sw, h / sh);
                  sw = w / q;
                  sh = h / q;
                  sx = (m[1] - sw) * at[0];
                  sy = (m[2] - sh) * (at[1] ?? 0.5);
                } else if (fit !== "fill") {
                  const q = Math.min(w / sw, h / sh);
                  l += (w - sw * q) * at[0];
                  t += (h - sh * q) * (at[1] ?? 0.5);
                  w = sw * q;
                  h = sh * q;
                }
                // what a frame around it (overflow: hidden, the slide's edge) cuts off is cropped too
                const c = cut([l, t, l + w, t + h], clip);
                if (!c) return;
                const whole = c[2] - c[0] > w - 1 && c[3] - c[1] > h - 1;
                sx += ((c[0] - l) / w) * sw;
                sy += ((c[1] - t) / h) * sh;
                sw *= (c[2] - c[0]) / w;
                sh *= (c[3] - c[1]) / h;
                put(s, c).img = m[0];
                s.crop = [sx / m[1], sy / m[2], 1 - (sx + sw) / m[1], 1 - (sy + sh) / m[2]].map((v) => Math.max(0, Math.round(v * 100000)));
                s.geo = whole ? geo : c.join() === clip.join() ? hole : undefined;
              },
              () => undefined,
            ),
          );
        };
        // One run of text in the look its element gives it; null when it cannot be seen.
        const ink = (s: CSSStyleDeclaration, t: string): Run | null => {
          let c = tint(s.getPropertyValue("-webkit-text-fill-color") || s.color);
          if (c[1] < 0.05) {
            // outlined or gradient letters: the outline's colour, or the gradient's first
            const stroke = tint(s.getPropertyValue("-webkit-text-stroke-color"));
            const first = /(rgba?|hsla?|color|oklch|oklab)\([^)]+\)/.exec(s.backgroundImage);
            c = px(s.getPropertyValue("-webkit-text-stroke-width")) > 0 && stroke[1] > 0.05 ? stroke : first ? tint(first[0]) : c;
          }
          const up = s.textTransform;
          return c[1] < 0.05 ? null : { t: up === "uppercase" ? t.toUpperCase() : up === "lowercase" ? t.toLowerCase() : t, sz: pt(px(s.fontSize)), c, b: (parseFloat(s.fontWeight) || 400) >= 600, i: s.fontStyle !== "normal", u: /underline/.test(s.textDecorationLine), f: face(s.fontFamily), pf: /monospace/i.test(s.fontFamily) ? 49 : /sans-serif|system-ui/i.test(s.fontFamily) ? 34 : /cursive/i.test(s.fontFamily) ? 66 : /serif/i.test(s.fontFamily) ? 18 : 34, sp: pt(px(s.letterSpacing)) };
        };
        const align = (s: CSSStyleDeclaration) => (/center/.test(s.textAlign) ? "ctr" : /right/.test(s.textAlign) || s.textAlign === (s.direction === "rtl" ? "start" : "end") ? "r" : s.textAlign === "justify" ? "just" : "l");
        // One text box for an element that holds text itself; what is inline inside it becomes its runs.
        const words = (e: HTMLElement, cs: CSSStyleDeclaration, clip: Box, z: number) => {
          const runs: Run[] = [];
          const size = px(cs.fontSize);
          const br = (): Run => ({ t: "", br: 1, sz: pt(size), c: ["000000", 1] });
          const pre = /^pre/.test(cs.whiteSpace);
          let gap = true; // at a line's start: its spaces are not drawn
          let lead: Text | null = null;
          const each = (n: Node) => {
            if (n.nodeType === 1) {
              const c = n as HTMLElement;
              const s = getComputedStyle(c);
              if (s.display === "none" || s.visibility === "hidden") return;
              const block = !/^(inline|contents)/.test(s.display);
              if (c.tagName === "BR" || (block && runs.length && !runs[runs.length - 1].br)) runs.push(br());
              if (block || c.tagName === "BR") gap = true;
              Array.from(c.childNodes).forEach(each);
              if (block && runs.length && !runs[runs.length - 1].br) runs.push(br());
              return;
            }
            if (n.nodeType !== 3 || !n.parentElement) return;
            let t = n.textContent || "";
            if (!pre) t = t.replace(/[ \t\n\r\f]+/g, " ");
            if (!pre && gap) t = t.replace(/^ /, "");
            if (!t) return;
            const s = n.parentElement === e ? cs : getComputedStyle(n.parentElement);
            t.split("\n").forEach((part, i) => {
              if (i) runs.push(br());
              const run = part ? ink(s, part) : null;
              if (run) runs.push(run);
            });
            lead = lead || (n as Text);
            gap = / $/.test(t);
          };
          Array.from(e.childNodes).forEach(each);
          while (runs.length && (runs[runs.length - 1].br || !runs[runs.length - 1].t.trim())) runs.pop();
          const head = lead as Text | null;
          if (!runs.length || !head) return;
          runs[runs.length - 1].t = runs[runs.length - 1].t.replace(/ +$/, "");
          // Where the letters really stand (a button centres its word, a balanced heading is narrower than its box).
          const range = document.createRange();
          range.selectNodeContents(e);
          const all = range.getBoundingClientRect();
          range.selectNodeContents(head);
          const first = range.getClientRects()[0];
          if (!first || all.width < 0.5) return;
          const lh = px(cs.lineHeight) || first.height;
          const lines = Math.max(1, Math.round((all.height - first.height) / lh) + 1);
          const top = first.top - (lh - first.height) / 2;
          const al = align(cs);
          // Room for another program's letter widths: a line never breaks for a hair, a paragraph keeps its breaks.
          const more = lines > 1 ? size * 0.12 + all.width * 0.01 : size + all.width * 0.15;
          const item = cs.display === "list-item" && cs.listStyleType !== "none";
          const b: Box = [all.left - (al === "l" || al === "just" ? (item ? size * 1.3 : 0) : more), top, all.right + (al === "r" ? 0 : more), top + lines * lh];
          if (!cut(b, clip)) return;
          shapes.push(put({ k: "text", x: 0, y: 0, w: 0, h: 0, z, runs, al, ls: px(cs.lineHeight) ? pt(lh) : undefined, nowrap: lines === 1, rtl: cs.direction === "rtl", bu: item ? [Math.round(size * 1.3 * k), e.parentElement && e.parentElement.tagName === "OL" ? Array.from(e.parentElement.children).indexOf(e) + 1 : 0] : undefined }, b));
        };
        const walk = (node: Element, clip: Box, hole: Geo | undefined, z: number) => {
          if (!(node instanceof HTMLElement)) return; // an inline SVG is not carried over
          const e = node;
          const cs = getComputedStyle(e);
          if (cs.display === "none") return;
          const r = e.getBoundingClientRect();
          const box: Box = [r.left, r.top, r.right, r.bottom];
          const seen = cs.visibility !== "hidden" && r.width > 0.5 && r.height > 0.5;
          if (cs.position !== "static" && cs.zIndex !== "auto") z = parseFloat(cs.zIndex) || 0;
          // clip-path: a plain inset is a smaller frame, a circle of nothing hides (a film's later scenes); other paths are not drawn
          const inset = /^inset\(([^)]*?)( round .*)?\)$/.exec(cs.clipPath);
          if (/^circle\(0(px|%)? /.test(cs.clipPath)) return;
          if (inset) {
            const v = inset[1].split(" ");
            const part = (s: string | undefined, m: number) => (s && s.indexOf("%") > 0 ? (parseFloat(s) / 100) * m : px(s || "0"));
            const c = cut([box[0] + part(v[3] ?? v[1] ?? v[0], r.width), box[1] + part(v[0], r.height), box[2] - part(v[1] ?? v[0], r.width), box[3] - part(v[2] ?? v[0], r.height)], clip);
            if (!c) return;
            clip = c;
            hole = undefined;
          }
          const geo = round(cs, r.width, r.height);
          const whole = cut(box, clip);
          const exact = !!whole && whole.join() === box.join();
          // ::before / ::after that stand on their own place: a plate, a line, a logo, a footer's words
          const ghost = (name: string) => {
            const p = getComputedStyle(e, name);
            if (!seen || p.content === "none" || p.content === "normal" || p.display === "none" || p.position !== "absolute" || cs.position === "static" || p.left === "auto" || p.top === "auto") return;
            const l = box[0] + e.clientLeft + px(p.left);
            const t = box[1] + e.clientTop + px(p.top);
            const pb: Box = [l, t, l + px(p.width), t + px(p.height)];
            const c = cut(pb, clip);
            const pz = p.zIndex === "auto" ? z : parseFloat(p.zIndex) || 0;
            const dim = Math.min(1, parseFloat(p.opacity) || 0);
            const paint = tint(p.backgroundColor);
            if (!c || !dim) return;
            if (paint[1] * dim > 0.02) shapes.push(put({ k: "rect", x: 0, y: 0, w: 0, h: 0, z: pz, fill: [paint[0], paint[1] * dim], geo: c.join() === pb.join() ? round(p, pb[2] - pb[0], pb[3] - pb[1]) : undefined }, c));
            const art = /url\(["']?(.+?)["']?\)/.exec(p.backgroundImage);
            if (art && /^(cover|contain|100% 100%)$/.test(p.backgroundSize)) pic(art[1], undefined, pb, p.backgroundSize === "cover" ? "cover" : p.backgroundSize === "contain" ? "contain" : "fill", p.backgroundPosition, undefined, clip, undefined, pz);
            const said = /^"([\s\S]*)"$/.exec(p.content);
            const run = said && said[1].trim() ? ink(p, said[1].replace(/\\(.)/g, "$1")) : null;
            if (run) shapes.push(put({ k: "text", x: 0, y: 0, w: 0, h: 0, z: pz, runs: [run], al: align(p), nowrap: true }, [pb[0] + px(p.paddingLeft), pb[1] + px(p.paddingTop), pb[2] - px(p.paddingRight), pb[3] - px(p.paddingBottom)]));
          };
          if (seen && e !== slide) {
            const paint = tint(cs.backgroundColor);
            const names = ["top", "right", "bottom", "left"];
            const lineOf = names.map((n) => tint(cs.getPropertyValue("border-" + n + "-color")));
            const thick = names.map((n, i) => (cs.getPropertyValue("border-" + n + "-style") === "none" || lineOf[i][1] < 0.03 ? 0 : px(cs.getPropertyValue("border-" + n + "-width"))));
            const even = thick[0] > 0 && thick.every((v, i) => v === thick[0] && lineOf[i][0] === lineOf[0][0]);
            const lettered = cs.getPropertyValue("-webkit-background-clip") === "text" || cs.backgroundClip === "text";
            if (whole && !lettered && (paint[1] > 0.02 || even)) {
              const half = even ? thick[0] / 2 : 0; // a CSS border is inside its box, PowerPoint's line sits on the edge
              shapes.push(put({ k: "rect", x: 0, y: 0, w: 0, h: 0, z, fill: paint[1] > 0.02 ? paint : undefined, line: even ? [lineOf[0][0], lineOf[0][1], Math.max(1, Math.round(thick[0] * k))] : undefined, geo: exact ? geo : undefined }, [whole[0] + half, whole[1] + half, whole[2] - half, whole[3] - half]));
            }
            // a border on some sides only (a rule under a row, a line beside a quote): a thin plate each
            if (!even)
              thick.forEach((v, i) => {
                const side = v > 0 ? cut([i === 1 ? box[2] - v : box[0], i === 2 ? box[3] - v : box[1], i === 3 ? box[0] + v : box[2], i === 0 ? box[1] + v : box[3]], clip) : null;
                if (side) shapes.push(put({ k: "rect", x: 0, y: 0, w: 0, h: 0, z, fill: lineOf[i] }, side));
              });
            const art = /url\(["']?(.+?)["']?\)/.exec(cs.backgroundImage);
            if (art && !lettered && /^(cover|contain|100% 100%)$/.test(cs.backgroundSize)) pic(art[1], undefined, box, cs.backgroundSize === "cover" ? "cover" : cs.backgroundSize === "contain" ? "contain" : "fill", cs.backgroundPosition, geo, clip, hole, z);
          }
          const inner: Box = [box[0] + px(cs.paddingLeft) + px(cs.borderLeftWidth), box[1] + px(cs.paddingTop) + px(cs.borderTopWidth), box[2] - px(cs.paddingRight) - px(cs.borderRightWidth), box[3] - px(cs.paddingBottom) - px(cs.borderBottomWidth)];
          if (e.tagName === "IMG" || e.tagName === "VIDEO") {
            const url = e.tagName === "IMG" ? (e as HTMLImageElement).currentSrc || (e as HTMLImageElement).src : (e as HTMLVideoElement).poster;
            if (seen && url) pic(url, e.tagName === "IMG" ? (e as HTMLImageElement) : undefined, inner, cs.objectFit, cs.objectPosition, geo, clip, hole, z);
            // a video without a poster: a dark plate, so the light words over it stay readable
            else if (seen && whole) shapes.push(put({ k: "rect", x: 0, y: 0, w: 0, h: 0, z, fill: ["111111", 1], geo: exact ? geo : undefined }, whole));
            return;
          }
          ghost("::before");
          if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
            if (!whole) return;
            hole = exact ? geo : undefined;
            clip = whole;
          }
          // Text of its own, or only plain inline pieces inside (a word in <em>, letters in <span>s): one text box.
          const inside = Array.from(e.querySelectorAll("*"));
          const plain = inside.length > 0 && !!(e.textContent || "").trim() && inside.every((c) => c instanceof HTMLElement && c.tagName !== "IMG" && /^inline/.test(getComputedStyle(c).display) && tint(getComputedStyle(c).backgroundColor)[1] < 0.03);
          if (seen && (plain || Array.from(e.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim()))) words(e, cs, clip, z);
          else Array.from(e.children).forEach((c) => walk(c, clip, hole, z));
          ghost("::after");
        };
        walk(slide, [frame.left, frame.top, frame.right, frame.bottom], undefined, 0);
        // The ground is one flat colour: of a gradient its first colour is taken.
        const cs = getComputedStyle(slide);
        const flat = tint(cs.backgroundColor);
        const first = /(rgba?|hsla?|color|oklch|oklab)\([^)]+\)/.exec(cs.backgroundImage);
        const under = tint(getComputedStyle(root).backgroundColor);
        return { bg: flat[1] > 0.5 ? flat[0] : first ? tint(first[0])[0] : under[1] > 0.5 ? under[0] : "FFFFFF", shapes };
      });
      return Promise.all(jobs).then(() => {
        // z-index decides what lies over what; the page's own order otherwise
        sheets.forEach((s) => (s.shapes = s.shapes.filter((x) => x.k !== "pic" || (x.img ?? -1) >= 0).sort((a, b) => (a.z || 0) - (b.z || 0))));
        return pptx(sheets, media, document.title || root.querySelector(".s-deck-h")?.textContent || "Presentation");
      });
    };
    const settle = () => {
      const imgs = Array.from(el.querySelectorAll("img"));
      imgs.forEach((i) => (i.loading = "eager"));
      reels.forEach((r) => play(r, false)); // a film stands on its first scene, as in the PDF
      return Promise.all(imgs.map((i) => Promise.race([i.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 4000))])));
    };
    // The frame's side: this very script, started on the still copy, measures it and hands the file to the page.
    if (el.classList.contains("s-deck-still") && parent !== window) {
      parent.postMessage({ deckPptx: 1 }, "*");
      let ran = false;
      const run = () => {
        if (ran) return;
        ran = true;
        el.classList.add("s-deck-on");
        void el.offsetHeight; // the layout asks for the fonts — only then can they be waited for
        Promise.all([settle(), document.fonts ? document.fonts.ready : null])
          .then(() => new Promise((ok) => setTimeout(ok, 80)))
          .then(() => capture(el))
          .then(
            (bytes) => parent.postMessage({ deckPptx: bytes }, "*", [bytes.buffer as ArrayBuffer]),
            (err) => parent.postMessage({ deckPptx: 0, why: String(err) }, "*"),
          );
      };
      if (document.readyState === "complete") run();
      else addEventListener("load", run, { once: true });
      setTimeout(run, 12000); // a file that never ends loading must not hold the export
    }
    /** The deck inside its parents' empty shells: fonts and colours are often said on them. */
    const shelled = (html: string) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const shell = (p.cloneNode(false) as HTMLElement).outerHTML;
        const end = shell.lastIndexOf("</");
        html = shell.slice(0, end) + html + shell.slice(end);
      }
      return html;
    };
    /** The still copy in a hidden frame 1440 px wide — its own viewport, so every vw, svh and screen rule is the wide screen's. */
    const still = () =>
      new Promise<Uint8Array>((ok, no) => {
        const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
        const attrs = (n: Element) => Array.from(n.attributes).map((a) => (/^data-apiway/.test(a.name) ? "" : " " + a.name + '="' + esc(a.value) + '"')).join("");
        const copy = el.cloneNode(true) as HTMLElement;
        copy.classList.add("s-deck-still");
        copy.querySelectorAll("img").forEach((i) => i.removeAttribute("loading"));
        // a place for a photo is the preview's own frame, never a file's; the copy's own mount makes its ruler
        copy.querySelectorAll("[data-slot-empty], .s-deck-ruler").forEach((n) => n.remove());
        const html = shelled(copy.outerHTML);
        const styles = Array.from(document.querySelectorAll('link[rel~="stylesheet"],style')).map((n) => (el.contains(n) ? "" : n.outerHTML)).join("");
        const frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden", "true");
        frame.tabIndex = -1;
        // on the screen but unseen: a frame moved off the screen is not laid out by every browser
        frame.style.cssText = "position:fixed;left:0;top:0;width:1440px;height:810px;border:0;opacity:0;pointer-events:none;z-index:-1";
        let heard = false;
        let timer = 0;
        const end = (then: () => void) => {
          removeEventListener("message", hear);
          clearTimeout(timer);
          frame.remove();
          then();
        };
        const hear = (e: MessageEvent) => {
          const v = e.source === frame.contentWindow && e.data ? e.data.deckPptx : undefined;
          if (v === 1) heard = true;
          else if (v !== undefined) end(() => (v ? ok(v) : no(e.data.why)));
        };
        addEventListener("message", hear);
        frame.onload = () => setTimeout(() => (heard ? 0 : end(() => no("frame"))), 1500);
        timer = window.setTimeout(() => end(() => no("time")), 90000);
        frame.srcdoc = "<!doctype html><html" + attrs(document.documentElement) + '><head><meta charset="utf-8"><base href="' + esc(document.baseURI) + '"><title>' + esc(document.title) + "</title>" + styles + "<style>html,body{margin:0!important;overflow:hidden!important}</style></head><body" + attrs(document.body) + ">" + html + "<script>(" + mountDeck.toString() + ')(document.querySelector(".s-deck-still"))</' + "script></body></html>";
        document.body.appendChild(frame);
      });
    // ponytail: where a frame cannot be made (a page that forbids inline frames) the deck itself stands still for a
    // moment, at the window's own width — sizes follow this window, not the 1440 px frame.
    const stillHere = () => {
      const y = scrollY;
      const w = Math.max(innerWidth, 1024);
      el.style.setProperty("--s-still-w", w + "px");
      el.style.setProperty("--s-still-h", Math.round((w * 9) / 16) + "px");
      el.classList.add("s-deck-still");
      const back = () => {
        el.classList.remove("s-deck-still");
        el.style.removeProperty("--s-still-w");
        el.style.removeProperty("--s-still-h");
        fit();
        current = -1;
        paint();
        scrollTo(0, y);
      };
      return settle()
        .then(() => capture(el))
        .then(
          (bytes) => (back(), bytes),
          (err) => {
            back();
            throw err;
          },
        );
    };
    /** `probe` is for a check: `{ test: true }` keeps the file on window.__deckPptx instead of downloading it; `slides` (+ `media`) builds a file from a ready model. */
    const savePptx = (probe?: { test?: boolean; slides?: Sheet[]; media?: Media[] }) =>
      (probe && probe.slides ? Promise.resolve(pptx(probe.slides, probe.media || [], document.title)) : still().catch(stillHere)).then((bytes) => {
        if (probe && probe.test) (window as unknown as { __deckPptx?: Uint8Array }).__deckPptx = bytes;
        else down(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }), "pptx");
        return bytes;
      });
    on(el, "s-deck-pptx", (e) => {
      const d = ((e as CustomEvent).detail || {}) as { test?: boolean; slides?: Sheet[]; media?: Media[]; result?: Promise<Uint8Array> };
      d.result = savePptx(d);
    });

    const saveHtml = () => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.classList.remove("s-deck-on");
      // A suggested slide (a blank the person has not filled in) and a place for a photo stay in the preview — never
      // in the saved file.
      copy.querySelectorAll(".s-deck-slide[data-suggested], [data-slot-empty]").forEach((n) => n.remove());
      copy.querySelectorAll<HTMLElement>(".s-deck-slide").forEach((s) => {
        s.removeAttribute("style");
        s.removeAttribute("inert");
        s.removeAttribute("data-now");
      });
      copy.querySelectorAll(".is-on, .is-done, .s-reel-live").forEach((n) => n.classList.remove("is-on", "is-done", "s-reel-live"));
      copy.querySelectorAll<HTMLElement>(".s-deck-slide > .s-deck-body").forEach((b) => b.style.removeProperty("zoom"));
      copy.querySelectorAll(".s-deck-slide[data-fit]").forEach((n) => n.removeAttribute("data-fit"));
      copy.querySelectorAll(".s-deck-save-hint, .s-deck-toc, .s-deck-ruler").forEach((n) => n.remove());
      copy.querySelectorAll("[aria-busy]").forEach((n) => n.removeAttribute("aria-busy")); // Save is busy right now — not in the file
      const m = copy.querySelector(".s-deck-save-menu");
      if (m) m.setAttribute("hidden", "");
      const jobs: Promise<void>[] = [];
      copy.querySelectorAll<HTMLElement>("img, video, audio, source").forEach((n) => {
        n.removeAttribute("srcset");
        n.removeAttribute("loading");
        ["src", "poster"].forEach((a) => {
          const v = n.getAttribute(a);
          if (v) jobs.push(inline(new URL(v, location.href).href).then((data) => n.setAttribute(a, data)));
        });
      });
      // the logo is a picture too, said in CSS on the deck itself
      const logo = /url\((["']?)(.*)\1\)/.exec(copy.style.getPropertyValue("--s-deck-logo"));
      if (logo) jobs.push(inline(new URL(logo[2], location.href).href).then((data) => copy.style.setProperty("--s-deck-logo", 'url("' + data + '")')));
      return Promise.all(jobs).then(() => {
        const look = getComputedStyle(el);
        const body = "margin:0;font-family:" + look.fontFamily + ";--s-bg:" + (look.getPropertyValue("--s-bg") || "#fff") + ";--s-ink:" + (look.getPropertyValue("--s-ink") || "#111") + ";background:var(--s-bg);color:var(--s-ink)";
        const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
        // The page's own sheets written inside it come along (the theme, the hand-made changes; in a published file
        // every sheet is one) — a linked sheet cannot work without internet, the body's line above stands for it.
        // A sheet's own files (fonts, a picture said in CSS) are named by their full address: relative, they pointed
        // into the saved file's folder and the file opened in the system's fonts.
        const far = (css: string) =>
          css.replace(/url\((["']?)(?!data:|blob:|https?:|#)([^"')]+)\1\)/g, (all, q: string, u: string) => {
            try {
              return "url(" + q + new URL(u, location.href).href + q + ")";
            } catch {
              return all;
            }
          });
        const styles = Array.from(document.querySelectorAll("style")).map((n) => (el.contains(n) ? "" : far(n.outerHTML))).join("");
        // ponytail: web fonts are linked, not carried — with no internet the file falls back to the system's; embed them when asked.
        const html =
          '<!doctype html><html lang="' + (document.documentElement.lang || "en") + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(document.title) + "</title>" + styles + '</head><body style="' + esc(body) + '">' + shelled(copy.outerHTML) + "<script>(" + mountDeck.toString() + ')(document.querySelector(".s-deck"))</' + "script></body></html>";
        down(new Blob([html], { type: "text/html" }), "html");
      });
    };
    const savePdf = () => {
      // Every picture must be there before the page is printed — a lazy one below the fold would print empty.
      const imgs = Array.from(el.querySelectorAll("img"));
      imgs.forEach((i) => (i.loading = "eager"));
      return Promise.all(imgs.map((i) => Promise.race([i.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 4000))]))).then(() => print());
    };
    on(saveBtn, "click", () => {
      menu.parentElement?.querySelectorAll(".s-deck-save-hint").forEach((n) => n.remove());
      menu.hidden = !menu.hidden;
    });
    on(menu, "click", (e) => {
      const item = (e.target as HTMLElement).closest<HTMLElement>("[data-save]");
      if (!item) return;
      menu.hidden = true;
      saveBtn.setAttribute("aria-busy", "true");
      const done = () => saveBtn.removeAttribute("aria-busy");
      // "Google Slides" is the same .pptx — Google Slides opens it; one line says how, for a few seconds
      const hint = () => {
        const words = item.dataset.hint;
        const box = menu.parentElement;
        if (!words || !box) return;
        box.querySelectorAll(".s-deck-save-hint").forEach((n) => n.remove());
        const note = document.createElement("div");
        note.className = "s-deck-save-hint";
        note.setAttribute("role", "status");
        note.textContent = words;
        box.appendChild(note);
        setTimeout(() => note.remove(), 9000);
      };
      const kind = item.dataset.save;
      if (parent !== window) parent.postMessage({ apiwayDeck: 1, save: kind }, "*");
      (kind === "pdf" ? savePdf() : kind === "pptx" || kind === "gslides" ? savePptx().then(hint) : saveHtml()).then(done, done);
    });
    // Apiway's editor asks for a file from its own Download button (owner, 2026-11-01): the same saves as this menu.
    on(window, "message", (e) => {
      const kind = (e as MessageEvent).source === parent && parent !== window ? ((e as MessageEvent).data || {}).apiwayDeckSave : undefined;
      if (kind === "pdf") void savePdf();
      else if (kind === "pptx") void savePptx();
      else if (kind === "html") void saveHtml();
    });
    // A menu closes by a click past it and by Escape.
    on(document, "mousedown", (e) => {
      if (!menu.hidden && !(e.target as HTMLElement).closest(".s-deck-save")) menu.hidden = true;
    });
    on(document, "keydown", (e) => {
      if ((e as KeyboardEvent).key === "Escape") menu.hidden = true;
    });
  }

  return () => {
    offs.forEach((off) => off());
    el.classList.remove("s-deck-on");
  };
}
