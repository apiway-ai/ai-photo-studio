"use client";

/**
 * Reveal on scroll (rule 24, site-core's own preset — no libraries): sections below the first screen
 * fade (up) in once, grid items one after another. Timing and shift come from the style passport
 * (`--s-dur`, `--s-ease`, `--s-shift`, theme.ts). The class `s-in` PLAYS the rise (site.css) — nothing is
 * hidden before it, so without JavaScript, without an observer, with reduced motion or in a screenshot every
 * section simply shows. It fires on the first visible pixel, before the eye reaches the section — and only for a
 * section the visitor scrolled to.
 */
import { useEffect } from "react";

export function Motion() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A section rises only when the visitor SCROLLED to it. When it comes into view any other way — the window grew,
    // a full-page screenshot stretched it over the whole page — it is simply there: a rise started for every section
    // at once was caught half-transparent and read as whole empty screens between the blocks.
    let scrolledAt = 0;
    const onScroll = () => (scrolledAt = performance.now());
    addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          if (performance.now() - scrolledAt < 500) e.target.classList.add("s-in");
          io.unobserve(e.target);
        }
      },
      { threshold: 0 },
    );
    for (const el of document.querySelectorAll<HTMLElement>(".site main section")) {
      // Already on screen: never hide what the visitor is looking at.
      if (el.getBoundingClientRect().top < innerHeight * 0.9) continue;
      el.querySelectorAll<HTMLElement>(".grid").forEach((g) => Array.from(g.children).forEach((c, i) => (c as HTMLElement).style.setProperty("--s-i", String(Math.min(i, 8)))));
      el.classList.add("s-reveal");
      io.observe(el);
    }
    return () => {
      io.disconnect();
      removeEventListener("scroll", onScroll);
    };
  }, []);
  return null;
}
