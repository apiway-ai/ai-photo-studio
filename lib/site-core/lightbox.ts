/** The lightbox's arithmetic (components/site-core/Lightbox.tsx): like Apiway's Drive viewer — no wrap-around. */

/** The index after a step of `d` (±1) in a list of `n`; the ends stay put. */
export function stepTo(i: number, d: number, n: number): number {
  const j = i + d;
  return j < 0 || j >= n ? i : j;
}

/** "3 / 18". */
export function counterLabel(i: number, n: number): string {
  return `${i + 1} / ${n}`;
}

/** A finger moved by (dx, dy): +1 = next (swiped left), -1 = previous, 0 = too short or mostly vertical. */
export function swipeStep(dx: number, dy: number, min = 40): -1 | 0 | 1 {
  if (Math.abs(dx) < min || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
