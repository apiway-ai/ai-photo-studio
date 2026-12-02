"use client";

/** A value drawn as coloured pills: a card's tags (labels, people) and a select option that carries a `tone`. Shared by the table and the board's card. */
import { StatusPill, type StatusTone } from "@/apiway-kit/design-system";
import { optionList, relKey, tagIds, type FieldDef, type Relations, type Value } from "@/lib/records/fields";

import { toneOf } from "./CardDialog";

export type Pill = { key: string; label: string; tone: StatusTone };

/** The pills a field's value makes; empty = draw it as plain text. */
export function pillsOf(def: FieldDef | undefined, value: Value | undefined, relations: Relations): Pill[] {
  if (!def || value === null || value === undefined || value === "") return [];
  if (def.type === "tags") {
    const list = relations[relKey(def)] ?? [];
    return tagIds(value)
      .map((id) => list.find((r) => r.id === id))
      .filter((r) => !!r)
      .map((r) => ({ key: r.id, label: r.title, tone: toneOf(r.data.color) }));
  }
  if (def.type === "select") {
    const option = optionList(def).find((o) => o.value === value);
    return option?.tone ? [{ key: option.value, label: option.label, tone: toneOf(option.tone) }] : [];
  }
  return [];
}

export function Pills({ items, size = "row" }: { items: Pill[]; size?: "row" | "compact" }) {
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((p) => (
        <StatusPill key={p.key} tone={p.tone} size={size}>
          {p.label}
        </StatusPill>
      ))}
    </span>
  );
}
