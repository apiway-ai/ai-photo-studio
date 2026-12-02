"use client";

/**
 * The card's pop-up, shared by the records table and the board: the WIDE dialog, the fields laid out in up
 * to four columns under their section headings, Save and Delete inside. Fields come from the config
 * (records.config.ts / boards.config.ts) — a product never writes its own form.
 */
import type { ReactNode } from "react";
import { useState } from "react";

import { btn, btnCard, btnGhost, ConfirmDialog, Dialog, dialogGrid, input, label as labelClass, Notice, sectionTitle, Select, StatusPill, Switch, textarea, type StatusTone } from "@/apiway-kit/design-system";
import { appConfig } from "@/app.config";
import { money } from "@/lib/i18n";
import {
  checkItems,
  checkText,
  cleanValues,
  formatValue,
  optionList,
  relKey,
  resolve,
  tagIds,
  withComputed,
  type ComputedDef,
  type FieldDef,
  type Format,
  type Relations,
  type Values,
} from "@/lib/records/fields";
import { t } from "@/lib/records/t";

/** How values are written on screen: the app's currency and language. */
export const fmt: Format = { money, locale: appConfig.locale };

/** A relation field's "type a new one right here" choice. */
export const NEW = "__new";

const TONES: readonly string[] = ["ok", "warn", "danger", "info", "scheduled", "neutral", "solid"];
/** A colour kept in the data (a tag's `color`, an option's `tone`) → the pill's tone; anything else is the quiet grey. */
export const toneOf = (value: unknown): StatusTone => (typeof value === "string" && TONES.includes(value) ? (value as StatusTone) : "neutral");

export type Draft = Record<string, string>;

/**
 * What the form starts with. A NEW card takes each field's `initial`; a relation to a registered list takes
 * the list's default choice (the person who is signed in, as the manager) when `relations` are given.
 */
export function toDraft(fields: readonly FieldDef[], values: Values | null, relations?: Relations): Draft {
  const out: Draft = {};
  for (const f of fields) {
    const v = values ? values[f.key] : (resolve(f.initial) ?? null);
    out[f.key] = v === null || v === undefined ? "" : String(v);
    if (!values && !out[f.key] && f.type === "relation" && f.list) out[f.key] = relations?.[relKey(f)]?.find((r) => r.data.default)?.id ?? "";
  }
  return out;
}

export type DialogError = { message: string; upgradeHref?: string | null };

export function CardDialog({
  open,
  title,
  onClose,
  onSave,
  onDelete,
  busy,
  error,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  /** Leave out for a card that does not exist yet. */
  onDelete?: () => void;
  busy?: boolean;
  /** A refusal that needs a way out (the plan's limit): stays in the pop-up with its Upgrade button. */
  error?: DialogError | null;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Dialog
        open={open && !confirming}
        title={title}
        onClose={onClose}
        size="card"
        footerStart={
          onDelete ? (
            <button type="button" className="whitespace-nowrap px-2 text-[14px] text-app-danger-soft hover:underline" onClick={() => setConfirming(true)}>
              {t("Delete")}
            </button>
          ) : null
        }
        footer={
          <>
            <button type="button" className={btnGhost} onClick={onClose}>
              {t("Cancel")}
            </button>
            <button type="button" className={btn} disabled={busy} onClick={onSave}>
              {t("Save")}
            </button>
          </>
        }
      >
        {children}
        {error?.upgradeHref ? (
          <Notice
            tone="warn"
            className="mt-4"
            title={error.message}
            action={
              <a href={error.upgradeHref} className={btnCard}>
                {t("Upgrade")}
              </a>
            }
          />
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={confirming}
        title={t("Delete «{name}»?", { name: title })}
        description={t("This cannot be undone.")}
        confirmLabel={t("Delete")}
        cancelLabel={t("Cancel")}
        onClose={() => setConfirming(false)}
        onConfirm={() => onDelete?.()}
      />
    </>
  );
}

// Tailwind reads class names from the source — they are spelled out, never built from a number.
const SPAN = { 1: "", 2: "sm:col-span-2", 3: "sm:col-span-2 lg:col-span-3", 4: "sm:col-span-2 lg:col-span-4" } as const;
const BAD = " border-app-danger-soft";

/** One labelled cell of the form's grid. A <div>, not a <label>: a Select is a button with its own menu, and a label around it would re-open it on every click. */
export function FormCell({ label, span = 1, required, children }: { label: string; span?: 1 | 2 | 3 | 4; required?: boolean; children: ReactNode }) {
  return (
    <div className={"min-w-0 " + SPAN[span]}>
      <span className={labelClass}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </span>
      {children}
    </div>
  );
}

/** Several linked things as pills: pressed = on this card. A press adds one or takes it off. */
function TagsField({ field, value, onChange, relations }: { field: FieldDef; value: string; onChange: (v: string) => void; relations: Relations }) {
  const list = relations[relKey(field)] ?? [];
  const on = tagIds(value);
  if (!list.length) return <p className="py-2.5 text-[12px] text-app-ink-soft">—</p>;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label={field.label}>
      {list.map((r) => {
        const pressed = on.includes(r.id);
        return (
          <button
            key={r.id}
            type="button"
            aria-pressed={pressed}
            className={"rounded-app-chip outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-app-foreground/25 " + (pressed ? "" : "opacity-45 hover:opacity-80")}
            onClick={() => onChange((pressed ? on.filter((x) => x !== r.id) : [...on, r.id]).join(","))}
          >
            <StatusPill tone={pressed ? (r.data.color ? toneOf(r.data.color) : "solid") : "neutral"} size="row">
              {r.title}
            </StatusPill>
          </button>
        );
      })}
    </div>
  );
}

/** Items with a tick; a new one is typed in the last line and added with Enter. Saved with the card. */
function ChecklistField({ field, value, onChange }: { field: FieldDef; value: string; onChange: (v: string) => void }) {
  const [fresh, setFresh] = useState("");
  const items = checkItems(value);
  const set = (next: typeof items) => onChange(checkText(next));
  const add = () => {
    if (!fresh.trim()) return;
    set([...items, { text: fresh, done: false }]);
    setFresh("");
  };
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2.5 text-[14px] leading-5 text-app-foreground">
          <input
            type="checkbox"
            aria-label={item.text}
            className="mt-0.5 h-4 w-4 shrink-0 accent-app-foreground"
            checked={item.done}
            onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))}
          />
          <span className={"min-w-0 flex-1 [overflow-wrap:anywhere] " + (item.done ? "text-app-ink-soft line-through" : "")}>{item.text}</span>
          <button type="button" aria-label={t("Delete") + ": " + item.text} className="shrink-0 px-1 text-[12px] text-app-ink-soft hover:text-app-foreground" onClick={() => set(items.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <input
        className={input + " max-sm:text-[16px]"}
        aria-label={field.label + ": " + t("Add an item")}
        placeholder={field.placeholder ?? t("Add an item")}
        value={fresh}
        onChange={(e) => setFresh(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add();
        }}
      />
    </div>
  );
}

const INPUT_TYPE: Partial<Record<FieldDef["type"], string>> = { date: "date", datetime: "datetime-local", email: "email", url: "url" };

export function FieldsForm({
  fields: allFields,
  computed = [],
  draft,
  onChange,
  relations,
  extra,
  newRelated = {},
  onNewRelated,
  showMissing,
  head,
}: {
  fields: readonly FieldDef[];
  computed?: readonly ComputedDef[];
  draft: Draft;
  onChange: (key: string, value: string) => void;
  relations: Relations;
  /** Read-only values worked out on the server (a sum of payments) — the worked-out lines count with them. */
  extra?: Values;
  /** Field key → the name typed for a NEW linked record (the field's value is then NEW). */
  newRelated?: Record<string, string>;
  /** Given → a relation field also offers «New…» and a name to type; the caller creates that record on save. */
  onNewRelated?: (key: string, name: string) => void;
  /** After a Save that found required fields empty: they get a red border until edited. */
  showMissing?: boolean;
  /** Cells that go first (the name, the stage) — `<FormCell>`s. */
  head?: ReactNode;
}) {
  const fields = allFields.filter((f) => !f.hidden);
  const values = withComputed({ ...cleanValues(allFields, draft).values, ...extra }, computed);
  // Fields without a section come first (with the head cells), under no heading; then each section in the config's order.
  const sections: string[] = head || [...fields, ...computed].some((f) => !f.section) ? [""] : [];
  for (const f of [...fields, ...computed]) if (!sections.includes(f.section ?? "")) sections.push(f.section ?? "");

  const control = (f: FieldDef) => {
    const value = draft[f.key] ?? "";
    if (f.readOnly) {
      // Written by the product's own code: shown, never edited here.
      const text = formatValue(f, values[f.key], fmt, relations);
      return (
        <p className="py-2.5 text-[14px] leading-5 text-app-foreground [overflow-wrap:anywhere]" suppressHydrationWarning>
          {f.type === "url" && text ? (
            <a href={text} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {text}
            </a>
          ) : (
            text || <span className="text-app-ink-soft">—</span>
          )}
        </p>
      );
    }
    const bad = showMissing && f.required && !value.trim() && !(value === NEW && newRelated[f.key]?.trim()) ? BAD : "";
    if (f.type === "select") {
      return <Select ariaLabel={f.label} value={value} onChange={(v) => onChange(f.key, v)} options={[{ value: "", label: t("Not chosen") }, ...optionList(f)]} className={bad ? "rounded-app-pill ring-1 ring-app-danger-soft" : ""} />;
    }
    if (f.type === "tags") return <TagsField field={f} value={value} onChange={(v) => onChange(f.key, v)} relations={relations} />;
    if (f.type === "checklist") return <ChecklistField field={f} value={value} onChange={(v) => onChange(f.key, v)} />;
    if (f.type === "switch") {
      return (
        <div className="flex h-10 items-center">
          <Switch ariaLabel={f.label} on={value === "yes"} onToggle={(next) => onChange(f.key, next ? "yes" : "")} />
        </div>
      );
    }
    if (f.type === "relation") {
      const list = relations[relKey(f)] ?? [];
      // Only a record of a kind can be typed in as new — not a card of another board, not a person of the team.
      const mayAdd = !!onNewRelated && !f.board && !f.list;
      return (
        <>
          <Select
            ariaLabel={f.label}
            value={value}
            onChange={(v) => onChange(f.key, v)}
            searchable={list.length > 8}
            searchPlaceholder={t("Search")}
            emptyText={t("Nothing matches this search.")}
            options={[{ value: "", label: t("Not chosen") }, ...(mayAdd ? [{ value: NEW, label: t("New…") }] : []), ...list.map((r) => ({ value: r.id, label: r.title }))]}
            className={bad && value !== NEW ? "rounded-app-pill ring-1 ring-app-danger-soft" : ""}
          />
          {value === NEW ? (
            <input
              autoFocus
              className={input + " mt-2 max-sm:text-[16px]" + (bad ? BAD : "")}
              placeholder={t("Name")}
              aria-label={f.label + ": " + t("Name")}
              value={newRelated[f.key] ?? ""}
              onChange={(e) => onNewRelated?.(f.key, e.target.value)}
            />
          ) : null}
        </>
      );
    }
    if (f.type === "textarea") {
      return <textarea className={textarea + " max-sm:text-[16px]" + bad} placeholder={f.placeholder} value={value} onChange={(e) => onChange(f.key, e.target.value)} />;
    }
    const numeric = f.type === "number" || f.type === "money";
    let offer: number | null = null;
    if (numeric && f.suggest && !value.trim()) {
      try {
        offer = f.suggest(values);
      } catch {
        offer = null;
      }
    }
    return (
      <>
        <input
          className={input + " max-sm:text-[16px]" + bad}
          type={INPUT_TYPE[f.type] ?? "text"}
          inputMode={numeric ? "decimal" : undefined}
          placeholder={f.placeholder}
          value={value}
          onChange={(e) => onChange(f.key, e.target.value)}
        />
        {offer !== null && offer > 0 ? (
          <button type="button" className="mt-1 whitespace-nowrap text-[12px] text-app-ink-muted underline underline-offset-2 hover:text-app-foreground" onClick={() => onChange(f.key, String(offer))}>
            {t("Use {value}", { value: formatValue(f, offer, fmt) })}
          </button>
        ) : null}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {sections.map((section, i) => {
        const worked = computed.filter((c) => (c.section ?? "") === section);
        return (
          <section key={section || "_"}>
            {section ? <h3 className={sectionTitle}>{section}</h3> : null}
            <div className={dialogGrid}>
              {i === 0 ? head : null}
              {fields
                .filter((f) => (f.section ?? "") === section)
                .map((f) => (
                  <FormCell key={f.key} label={f.label} required={f.required && !f.readOnly} span={f.span ?? (f.type === "textarea" || f.type === "checklist" || f.type === "tags" ? 4 : 1)}>
                    {control(f)}
                  </FormCell>
                ))}
            </div>
            {/* Worked-out values: one quiet line under the section's fields, not a field each. */}
            {worked.length ? (
              <p className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[13px] leading-5 text-app-ink-muted" suppressHydrationWarning>
                {worked.map((c) => (
                  <span key={c.key} className="whitespace-nowrap">
                    {c.label}: <span className="font-medium tabular-nums text-app-foreground">{formatValue(c, values[c.key], fmt, relations) || "—"}</span>
                  </span>
                ))}
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
