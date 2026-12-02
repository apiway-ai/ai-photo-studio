"use client";

/**
 * Every picture of the site opens in this viewer (owner's rule №45) — never as a bare file. One instance in
 * the frame listens to clicks on the site's pictures (`.s-media img` — what `Img` / `SlotImage` draw — and
 * any `img` inside `[data-lightbox]`) and pages through the pictures of the same block (`[data-lightbox]`,
 * else the `section`, else the page). Behaves like Apiway's Drive viewer: full screen, ← → keys, swipe on
 * phones, "3 / 18", the caption (figcaption or alt), Esc / ✕ / a click outside the picture closes it.
 * NO download and no "full size" link. A picture inside a link or a button keeps its link. In the preview's
 * edit mode the editor owns clicks (it stops them first), so this stays idle there.
 * Part of the site core — do not edit.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { counterLabel, stepTo, swipeStep } from "@/lib/site-core/lightbox";

type Shot = { src: string; alt: string; caption: string };

const PICK = ".s-media img, [data-lightbox] img";

function shotOf(img: HTMLImageElement): Shot {
  const caption = img.closest("figure")?.querySelector("figcaption")?.textContent?.trim() || img.dataset.caption || img.alt || "";
  return { src: img.currentSrc || img.src, alt: img.alt, caption };
}

const usable = (img: HTMLImageElement) => !img.closest("a, button, [data-no-lightbox]") && img.getClientRects().length > 0;

export function Lightbox({ text }: { text: { close: string; prev: string; next: string; viewer: string } }) {
  const [list, setList] = useState<Shot[] | null>(null);
  const [i, setI] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (document.documentElement.hasAttribute("data-apiway-editing")) return;
      const img = (e.target as Element | null)?.closest?.("img");
      if (!(img instanceof HTMLImageElement) || !img.matches(PICK) || !usable(img)) return;
      const group = img.closest("[data-lightbox]") ?? img.closest("section") ?? img.closest("main") ?? document.body;
      const imgs = [...group.querySelectorAll<HTMLImageElement>(PICK)].filter(usable);
      e.preventDefault();
      opener.current = img;
      setList(imgs.map(shotOf));
      setI(Math.max(0, imgs.indexOf(img)));
    };
    // Pictures are not buttons for screen readers or the keyboard: give them the role while the viewer is there.
    const mark = () =>
      document.querySelectorAll<HTMLImageElement>(PICK).forEach((img) => {
        if (!usable(img) || img.hasAttribute("tabindex")) return;
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        // Not in the preview's edit mode: there a picture is an element of the canvas, never a viewer (owner, 2026-10-01).
        if (!document.documentElement.hasAttribute("data-apiway-editing")) img.style.cursor = "zoom-in";
      });
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLImageElement && e.target.matches(PICK)) {
        e.preventDefault();
        e.target.click();
      }
    };
    mark();
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (list && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    if (!list && d.open) d.close();
  }, [list]);

  const close = useCallback(() => {
    setList(null);
    document.documentElement.style.overflow = "";
    opener.current?.focus({ preventScroll: true });
  }, []);
  const go = useCallback((d: number) => setI((x) => stepTo(x, d, list?.length ?? 0)), [list]);

  const shot = list?.[i];
  const n = list?.length ?? 0;
  return (
    <dialog
      ref={dialog}
      className="s-lightbox"
      aria-label={text.viewer}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        else if (e.key === "ArrowRight") go(1);
      }}
      // A click anywhere but the picture and the controls closes — the same as ✕.
      onClick={(e) => {
        if (!(e.target as Element).closest("img, button")) close();
      }}
      onTouchStart={(e) => {
        if (e.touches.length === 1) touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t || !e.changedTouches[0]) return;
        const s = swipeStep(e.changedTouches[0].clientX - t.x, e.changedTouches[0].clientY - t.y);
        if (s) go(s);
      }}
    >
      {shot ? (
        <>
          <div className="s-lightbox-top">
            {n > 1 ? <span aria-live="polite">{counterLabel(i, n)}</span> : <span />}
            <button type="button" className="s-lightbox-btn" onClick={close} aria-label={text.close} autoFocus>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="s-lightbox-stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={shot.src} src={shot.src} alt={shot.alt} draggable={false} />
            {n > 1 ? (
              <>
                <button type="button" className="s-lightbox-btn s-lightbox-prev" onClick={() => go(-1)} disabled={i === 0} aria-label={text.prev}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button type="button" className="s-lightbox-btn s-lightbox-next" onClick={() => go(1)} disabled={i === n - 1} aria-label={text.next}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            ) : null}
          </div>
          {shot.caption ? <p className="s-lightbox-caption">{shot.caption}</p> : null}
        </>
      ) : null}
    </dialog>
  );
}
