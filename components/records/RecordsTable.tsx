"use client";

/**
 * A table of records (clients, tourists, students…) drawn from records.config.ts: the name, the config's
 * columns, search, filters, and the card in the wide pop-up. Uses the full width; a long value wraps, it is
 * never cut. On a phone only the name and the first column stay — the rest is in the card.
 */
import { Download, Search } from "lucide-react";
import { useMemo, useState, useTransition, type ReactNode } from "react";

import { btnHeaderWhite, btnRow, search as searchClass, Select, StatusPill, tableWrap, td, th, tr, useToast } from "@/apiway-kit/design-system";
import { exportRecords, quickRecord } from "@/lib/records/actions";
import { formatValue, optionList, relKey, renderLine, searchText, tagIds, withComputed } from "@/lib/records/fields";
import type { RecordRow, RecordsData } from "@/lib/records/store";
import { t } from "@/lib/records/t";
import { recordsConfig } from "@/records.config";

import { fmt } from "./CardDialog";
import { ExamplesNotice } from "./ExamplesNotice";
import { Pills, pillsOf } from "./Pills";
import { RecordEditor, type RecordExtra } from "./RecordEditor";

/**
 * How a cell's text wraps: a short value (a phone, a date) stays on one line; a long unbroken one (an email)
 * may break anywhere so it never pushes the table wider; everything else wraps between words. Never an ellipsis.
 * The name's cell always wraps between words — it is the column that gives way on a narrow screen.
 */
const LONG_WORD = /\S{24,}/;
function wrap(text: string): string {
  if (text.length <= 18) return "whitespace-nowrap";
  return LONG_WORD.test(text) ? "[overflow-wrap:anywhere]" : "";
}

/**
 * What the page adds to the table beyond the config: ready cells made on the server (a count, a link to copy,
 * a way to the record's own page) and a block inside the card. A press inside such a cell never opens the card.
 */
export type RecordsTableExtras = {
  /** Columns after the config's ones. `phone` = stays on a phone too. */
  extraColumns?: { key: string; label: string; phone?: boolean }[];
  /** Row id → column key → the cell. */
  extraCells?: Record<string, Record<string, ReactNode>>;
  /** The product's own block inside a record's card, under its fields. */
  recordExtra?: RecordExtra;
  /** `?open=<record id>` — a link from another page opens that record. */
  openId?: string;
};

export function RecordsTable({ kind, rows, relations, exportOpen, upgradeHref, extraColumns = [], extraCells = {}, recordExtra, openId }: RecordsData & RecordsTableExtras) {
  const config = recordsConfig.find((r) => r.kind === kind);
  const [q, setQ] = useState("");
  // The config's `filters`: field key → the chosen value ("" = all).
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(openId ?? null);
  const [pending, start] = useTransition();
  const toast = useToast();

  const defs = useMemo(() => (config ? [...config.fields, ...(config.computed ?? [])] : []), [config]);
  const columns = useMemo(() => (config ? config.columns.map((key) => defs.find((d) => d.key === key)).filter((d) => !!d) : []), [config, defs]);
  const all = useMemo(() => {
    const list = rows.map((r) => {
      const values = withComputed({ ...r.values, ...r.extra }, config?.computed);
      // A kind named by a template is called by it, live (a payment — by its request as the board calls it now).
      return { row: r, values, title: (config?.title && renderLine(config.title, defs, values, fmt, relations)) || r.title };
    });
    const by = config?.sort?.by;
    if (!by) return list;
    const dir = config.sort?.desc ? -1 : 1;
    const key = (x: (typeof list)[number]) => (by === "created" ? Number(x.row.id) : (x.values[by] ?? ""));
    return [...list].sort((a, b) => {
      const [x, y] = [key(a), key(b)];
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [rows, defs, relations, config]);
  // What each filter offers: a select's options, a link's choices, otherwise the values the rows really hold.
  const filters = useMemo(
    () =>
      (config?.filters ?? []).flatMap((key) => {
        const def = config!.fields.find((f) => f.key === key);
        if (!def) return [];
        const options =
          def.type === "select"
            ? optionList(def)
            : def.type === "tags" || def.type === "relation"
              ? (relations[relKey(def)] ?? []).map((r) => ({ value: r.id, label: r.title }))
              : [...new Set(rows.map((r) => String(r.values[key] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map((v) => ({ value: v, label: formatValue(def, v, fmt, relations) || v }));
        return options.length ? [{ def, options }] : [];
      }),
    [config, rows, relations],
  );
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = all;
    for (const { def } of filters) {
      const want = picked[def.key];
      if (want) list = list.filter((x) => (def.type === "tags" ? tagIds(x.values[def.key]).includes(want) : String(x.values[def.key] ?? "") === want));
    }
    return needle ? list.filter((x) => searchText(x.title, defs, x.values, fmt, relations).includes(needle)) : list;
  }, [all, q, picked, filters, defs, relations]);
  if (!config) return null;
  const editing = editingId ? (all.find((x) => x.row.id === editingId) ?? null) : null;

  const quick = (row: RecordRow) =>
    start(async () => {
      const res = await quickRecord(kind, row.id).catch(() => null);
      toast(res?.ok ? (config.quick?.done ?? t("Saved")) : (res?.message ?? t("Something went wrong — try again.")), res?.ok ? "success" : "error");
    });

  const download = () =>
    start(async () => {
      const res = await exportRecords(kind).catch(() => null);
      if (!res?.ok) {
        toast(res?.message ?? t("Something went wrong — try again."), "error");
        return;
      }
      const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${kind}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

  return (
    <>
      {rows.some((r) => r.isExample) ? <ExamplesNotice className="mb-4" /> : null}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label className="relative block w-full max-w-[340px]">
            <span className="sr-only">{t("Search")}</span>
            <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-app-ink-soft" />
            <input className={searchClass + " h-10 bg-white max-sm:text-[16px]"} placeholder={t("Search")} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {filters.map(({ def, options }) => (
            <Select
              key={def.key}
              className="w-full sm:w-[220px]"
              ariaLabel={def.label}
              value={picked[def.key] ?? ""}
              onChange={(value) => setPicked((p) => ({ ...p, [def.key]: value }))}
              options={[{ value: "", label: t("{field}: all", { field: def.label }) }, ...options]}
            />
          ))}
        </div>
        {exportOpen ? (
          <button type="button" className={btnHeaderWhite} disabled={pending || rows.length === 0} onClick={download}>
            <Download size={16} aria-hidden="true" />
            {t("Download as a table")}
          </button>
        ) : upgradeHref ? (
          // A feature of a higher plan: said in words, with the way to it right here.
          <a href={upgradeHref} className={btnHeaderWhite} title={t("This is available on a higher plan.")}>
            <Download size={16} aria-hidden="true" />
            {t("Download as a table")}
            <StatusPill tone="neutral" size="compact">
              {t("Upgrade")}
            </StatusPill>
          </a>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <p className="app-card rounded-app-card bg-white px-5 py-6 text-pretty text-[13px] text-app-ink-muted shadow-app-card-soft">
          {rows.length ? t("Nothing matches this search.") : (config.emptyText ?? t("Nothing here yet. Add the first one with the button above."))}
        </p>
      ) : (
        <div className={tableWrap}>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>{config.title ? config.noun.one : config.titleLabel}</th>
                {columns.map((c, i) => (
                  <th key={c.key} className={th + " whitespace-nowrap " + (i === 0 ? "" : "hidden md:table-cell")}>
                    {c.label}
                  </th>
                ))}
                {extraColumns.map((c) => (
                  <th key={c.key} className={th + " whitespace-nowrap " + (c.phone ? "" : "hidden md:table-cell")}>
                    {c.label}
                  </th>
                ))}
                <th className={th + " hidden w-px sm:table-cell"} />
              </tr>
            </thead>
            <tbody>
              {shown.map(({ row, values, title }) => (
                <tr key={row.id} className={tr + " cursor-pointer"} onClick={() => setEditingId(row.id)}>
                  <td className={td + " font-medium " + (LONG_WORD.test(title) ? "[overflow-wrap:anywhere]" : "")}>
                    <span className="mr-2">{title}</span>
                    {row.isExample ? (
                      <StatusPill tone="neutral" size="compact">
                        {t("Example")}
                      </StatusPill>
                    ) : null}
                  </td>
                  {columns.map((c, i) => {
                    const hide = i === 0 ? "" : " hidden md:table-cell";
                    // Tags and toned options are pills in their own colours; everything else is plain text.
                    const pills = pillsOf(config.fields.find((f) => f.key === c.key), values[c.key], relations);
                    if (pills.length) {
                      return (
                        <td key={c.key} className={td + hide}>
                          <Pills items={pills} />
                        </td>
                      );
                    }
                    const text = formatValue(c, values[c.key], fmt, relations);
                    return (
                      <td key={c.key} className={td + " " + wrap(text) + (c.type === "money" || c.type === "number" ? " app-data tabular-nums" : "") + hide} suppressHydrationWarning>
                        {text || <span className="text-app-ink-soft">—</span>}
                      </td>
                    );
                  })}
                  {extraColumns.map((c) => (
                    <td key={c.key} className={td + " cursor-default " + (c.phone ? "" : "hidden md:table-cell")} onClick={(e) => e.stopPropagation()}>
                      {extraCells[row.id]?.[c.key] ?? <span className="text-app-ink-soft">—</span>}
                    </td>
                  ))}
                  <td className={td + " hidden w-px sm:table-cell"}>
                    <span className="flex justify-end gap-2">
                      {config.quick?.when(values) ? (
                        <button
                          type="button"
                          className={btnRow}
                          disabled={pending}
                          onClick={(e) => {
                            e.stopPropagation();
                            quick(row);
                          }}
                        >
                          {config.quick.label}
                        </button>
                      ) : null}
                      {/* The row itself is the tap target; this is its visible, keyboard-reachable handle. */}
                      <button type="button" className={btnRow} aria-label={t("Open") + ": " + title}>
                        {t("Open")}
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <RecordEditor config={config} open={!!editing} record={editing?.row ?? null} title={editing?.title} relations={relations} onClose={() => setEditingId(null)} recordExtra={recordExtra} />
    </>
  );
}
