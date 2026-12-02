/**
 * Slots for YOUR OWN sections (app/custom/) — what makes them editable in Apiway's visual editor.
 *
 * The content of an own section lives in `site.config.ts → slots["<name>"]`, one key per element,
 * and the section draws each element through these helpers, which mark it `data-slot`:
 *
 *   function Intro({ ctx }: { ctx: Ctx }) {
 *     return (
 *       <Section>
 *         <SlotText ctx={ctx} k="title" as="h2" className="s-h2" />
 *         <SlotImage ctx={ctx} k="photo" ratio="4/3" placeholder />   // no photo yet → a picture's place, never a text block
 *         <SlotButton ctx={ctx} k="cta" className="s-btn" />
 *         <div className="grid gap-6 md:grid-cols-3">
 *           {slotItems(ctx, "cards").map((_, i) => (
 *             <article key={i} {...slotItemAttrs(ctx, "cards", i)}>
 *               <SlotText ctx={ctx} k={`cards.${i}.title`} as="h3" className="s-h3" />
 *             </article>
 *           ))}
 *         </div>
 *       </Section>
 *     );
 *   }
 *   // site.config.ts: slots: { intro: { title: "…", photo: { src: "/content/a.jpg", alt: "…" },
 *   //                                   cta: { label: "…", href: "#lead" }, cards: [{ title: "…" }] } }
 *
 * Keys are stable: renaming one loses what the person typed there. A missing key draws nothing.
 */
import type { ElementType } from "react";

import type { Media } from "@/lib/site-core/schema";
import { customKeyOf, EMPTY_IMAGE, slotAttrs } from "@/lib/site-core/slots";

import { Img, type Ctx } from "./bits";

type Leaf = string | Media | { label: string; href: string };

/** The section's own content record (`slots["intro"]`); empty outside an own section. */
function own(ctx: Ctx): { key: string; values: Record<string, unknown> } {
  const key = customKeyOf(ctx.section ?? "") ?? "";
  return { key, values: (ctx.config.slots[key] as Record<string, unknown> | undefined) ?? {} };
}

/** The value at `k` ("title", "cards.2.title") inside this section's slots. */
export function slotValue(ctx: Ctx, k: string): unknown {
  return k.split(".").reduce<unknown>((v, part) => (v && typeof v === "object" ? (v as Record<string, unknown>)[part] : undefined), own(ctx).values);
}

/** The editor's id of `k` in this section: `slots.intro.cards.2.title`. */
export function slotId(ctx: Ctx, k: string): string {
  return `slots.${own(ctx).key}.${k}`;
}

/** The cards of a list key — map them, and spread `slotItemAttrs` on each card's root. */
export function slotItems(ctx: Ctx, k: string): Record<string, Leaf>[] {
  const v = slotValue(ctx, k);
  return Array.isArray(v) ? (v as Record<string, Leaf>[]) : [];
}

export function slotItemAttrs(ctx: Ctx, k: string, index: number) {
  return slotAttrs(slotId(ctx, `${k}.${index}`), "item");
}

/** `mark` — a phrase of the text the style may stress (its own colour or type): the first place it stands is wrapped in `<mark class="s-mark">`. */
export function SlotText({ ctx, k, as, className, mark }: { ctx: Ctx; k: string; as?: ElementType; className?: string; mark?: string }) {
  const raw = slotValue(ctx, k);
  // a number written as a number (a table's cell, a figure) is its text
  const v = typeof raw === "number" && isFinite(raw) ? String(raw) : raw;
  if (typeof v !== "string" || !v) return null;
  const Tag = as ?? "p";
  const at = mark ? v.indexOf(mark) : -1;
  return (
    <Tag className={className} {...slotAttrs(slotId(ctx, k), "text")}>
      {at < 0 || !mark ? (
        ctx.ty(v)
      ) : (
        <>
          {ctx.ty(v.slice(0, at))}
          <mark className="s-mark">{ctx.ty(mark)}</mark>
          {ctx.ty(v.slice(at + mark.length))}
        </>
      )}
    </Tag>
  );
}

/**
 * `placeholder` — a place for a photo the person has not given yet: with no value at `k` the PREVIEW draws a picture
 * frame with the words «Place for a photo — replace with your own» in the site's language (the words are part of the
 * frame, not a text of the page). It is a picture for the editor: a file dropped on it, «Upload a picture» or
 * «Generate» fills it. The published site draws nothing there. Never build such a place as a block with a text.
 */
export function SlotImage({ ctx, k, className, ratio, eager, placeholder }: { ctx: Ctx; k: string; className?: string; ratio?: string; eager?: boolean; placeholder?: boolean }) {
  const v = slotValue(ctx, k) as Media | undefined;
  if (!v || typeof v !== "object" || typeof v.src !== "string") {
    if (!placeholder || process.env.APIWAY_SLOT !== "preview") return null;
    return (
      <div className="s-media" {...slotAttrs(slotId(ctx, k), "image")} data-no-lightbox="" data-slot-empty="" data-slot-ph={ctx.t("Place for a photo — replace with your own")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={EMPTY_IMAGE} alt="" className={"s-img " + (className ?? "")} style={ratio ? { aspectRatio: ratio } : undefined} />
      </div>
    );
  }
  return <Img ctx={ctx} media={v} className={className} ratio={ratio} eager={eager} slot={slotId(ctx, k)} />;
}

export function SlotButton({ ctx, k, className }: { ctx: Ctx; k: string; className?: string }) {
  const v = slotValue(ctx, k) as { label?: string; href?: string } | undefined;
  if (!v || typeof v.label !== "string" || !v.label) return null;
  return (
    <a href={v.href || "#lead"} className={className} {...slotAttrs(slotId(ctx, k), "button")}>
      {ctx.ty(v.label)}
    </a>
  );
}
