"use client";

/**
 * A board drawn from boards.config.ts. All columns stand in ONE row and share the width equally; when they
 * do not fit, the board scrolls sideways — a column never drops to a second row. Nothing is cut with an
 * ellipsis: a column's name and a card's title wrap. Cards are dragged inside and between columns (the side
 * of the target card the pointer is released on decides before/after); the board moves at once and the
 * server catches up, a failed save puts it back. A drop on a refusal column can ask why; entering a column
 * can offer a value for a field (`moveAsk`). Where the account makes its own columns (`customColumns`,
 * `many`) a column is added at the end of the row, renamed and deleted from its ⋯ menu and dragged by its head.
 * On a phone: ONE stage at a time — stage chips with counts, that stage's cards as a list, «Move to…» on a
 * card instead of dragging (apiway-kit/rules/design.md → Phone).
 */
import { Download, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";

import { btn, btnGhost, btnHeaderWhite, cardBare, ConfirmDialog, Dialog, input, RowMenu, StatusPill, tabOn, useToast } from "@/apiway-kit/design-system";
import { boardsConfig } from "@/boards.config";
import { fmt } from "@/components/records/CardDialog";
import { ExamplesNotice } from "@/components/records/ExamplesNotice";
import { Pills, pillsOf, type Pill } from "@/components/records/Pills";
import { addColumn, deleteColumn, exportCards, moveCard, moveColumn, quickCard, updateColumn } from "@/lib/board/actions";
import type { BoardColumn, BoardConfig, Hint, MoveAsk } from "@/lib/board/config";
import { dropPosition, positionBetween } from "@/lib/board/order";
import type { BoardData, Card } from "@/lib/board/store";
import { t } from "@/lib/board/t";
import { daysBetween, num, relKey, renderLine, shortDate, today, withComputed, type Relations, type Values } from "@/lib/records/fields";

import { CardEditor, type CardExtra } from "./CardEditor";
import { MoveAskDialog } from "./MoveAsk";
import { ReasonDialog } from "./ReasonField";

type Target = { column: string; id: string | null; after: boolean };
/** A card with everything its face needs worked out once. */
export type Shown = { card: Card; values: Values; title: string; lines: string[]; hints: Hint[]; chips: Pill[]; due: { text: string; state: "late" | "today" | null } | null };

const DOT: Record<string, string> = { success: "bg-app-ok", refusal: "bg-app-danger-soft" };

export function Board({
  board: boardId,
  cards,
  relations,
  columns: givenColumns,
  columnsEditable,
  instance,
  download,
  openId,
  cardExtra,
  refreshEvery,
}: BoardData & {
  /** `?open=<card id>` — a link from another page opens that card. */
  openId?: string;
  /** The product's own block inside the card's pop-up, under the fields. */
  cardExtra?: CardExtra;
  /** Seconds: the board re-reads itself this often, so two people on one board see each other's cards (never while something is dragged). */
  refreshEvery?: number;
}) {
  const board = boardsConfig.find((b) => b.id === boardId);
  const router = useRouter();
  const [items, setItems] = useState(cards);
  const [columns, setColumns] = useState<BoardColumn[]>(givenColumns ?? board?.columns ?? []);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragColumn, setDragColumn] = useState<string | null>(null);
  const [columnTarget, setColumnTarget] = useState<{ id: string; after: boolean } | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [asking, setAsking] = useState<{ id: string; column: string; position: number } | null>(null);
  const [offer, setOffer] = useState<{ id: string; column: string; position: number; ask: MoveAsk } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(openId ?? null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<BoardColumn | null>(null);
  const [exporting, startExport] = useTransition();
  const toast = useToast();
  const instanceId = instance?.id ?? null;

  useEffect(() => setItems(cards), [cards]);
  useEffect(() => setColumns(givenColumns ?? board?.columns ?? []), [givenColumns, board]);

  const busy = useRef(false);
  useEffect(() => {
    busy.current = !!dragId || !!dragColumn;
  }, [dragId, dragColumn]);
  useEffect(() => {
    if (!refreshEvery) return;
    const timer = window.setInterval(() => {
      if (!busy.current && !document.hidden) router.refresh();
    }, Math.max(5, refreshEvery) * 1000);
    return () => window.clearInterval(timer);
  }, [refreshEvery, router]);

  const byColumn = useMemo(() => {
    const map = new Map<string, Shown[]>(columns.map((c) => [c.id, []]));
    if (!board || !columns.length) return map;
    for (const card of [...items].sort((a, b) => a.position - b.position || Number(a.id) - Number(b.id))) {
      const column = columns.find((c) => c.id === card.column) ?? columns[0];
      map.get(column.id)?.push(show(board, card, column, relations));
    }
    return map;
  }, [items, board, columns, relations]);

  if (!board) return null;
  const refusalAsks = (columnId: string) => !!board.refusalReasons?.length && columns.find((c) => c.id === columnId)?.kind === "refusal";
  const failed = (message?: string) => toast(message ?? t("Something went wrong — try again."), "error");

  const apply = async (id: string, column: string, position: number, reason?: string, patch?: Record<string, string>) => {
    const before = items;
    setItems((all) => all.map((c) => (c.id === id ? { ...c, column, position, values: { ...c.values, ...patch }, reason: reason || (refusalAsks(column) ? c.reason : null) } : c)));
    const res = await moveCard(board.id, id, column, position, reason, patch).catch(() => null);
    if (!res?.ok) {
      setItems(before);
      failed(res?.message);
    }
  };

  /** Dragged or sent with «Move to…»: asks for the reason first when the column is a refusal one; another column may offer a field's value after the move. */
  const place = (id: string, column: string, position: number) => {
    const card = items.find((c) => c.id === id);
    if (card?.column !== column && refusalAsks(column)) {
      setAsking({ id, column, position });
      return;
    }
    void apply(id, column, position);
    const col = columns.find((c) => c.id === column);
    if (!card || !col || card.column === column || !board.moveAsk) return;
    try {
      const ask = board.moveAsk(col, withComputed({ ...card.values, ...card.extra }, board.computed), { today: today() });
      if (ask) setOffer({ id, column, position, ask });
    } catch {
      // A rule that throws on an odd card never stops the move.
    }
  };

  const drop = (column: string) => {
    const id = dragId;
    const at = target;
    setDragId(null);
    setTarget(null);
    if (!id || !at || at.column !== column) return;
    const position = dropPosition((byColumn.get(column) ?? []).map((s) => s.card), id, at.id, at.after);
    if (position !== null) place(id, column, position);
  };

  const moveTo = (id: string, column: string) => {
    if (items.find((c) => c.id === id)?.column === column) return;
    const list = byColumn.get(column) ?? [];
    place(id, column, board.addTo === "bottom" ? positionBetween(list[list.length - 1]?.card.position, undefined) : positionBetween(undefined, list[0]?.card.position));
  };

  /** A column's head dropped beside another one: the same arithmetic as a card, on the x axis. */
  const dropColumn = () => {
    const id = dragColumn;
    const at = columnTarget;
    setDragColumn(null);
    setColumnTarget(null);
    if (!id || !at) return;
    const position = dropPosition(columns.map((c, i) => ({ id: c.id, position: c.position ?? i })), id, at.id, at.after);
    if (position === null) return;
    const before = columns;
    setColumns((all) => all.map((c, i) => ({ ...c, position: c.id === id ? position : (c.position ?? i) })).sort((a, b) => a.position - b.position));
    void moveColumn(board.id, instanceId, id, position)
      .catch(() => null)
      .then((res) => {
        if (res?.ok) return;
        setColumns(before);
        failed(res?.message);
      });
  };

  const columnAction = async (run: Promise<{ ok: boolean; message?: string }>) => {
    const res = await run.catch(() => null);
    if (!res?.ok) failed(res?.message);
  };

  const downloadCsv = () =>
    startExport(async () => {
      const res = await exportCards(board.id, instanceId).catch(() => null);
      if (!res?.ok) return failed(res?.message);
      const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${board.id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

  const editing = editingId ? ([...byColumn.values()].flat().find((s) => s.card.id === editingId) ?? null) : null;

  return (
    <>
      {items.some((c) => c.isExample) ? <ExamplesNotice className="mb-4" /> : null}
      {download ? (
        <div className="mb-3 flex justify-end">
          {download.open ? (
            <button type="button" className={btnHeaderWhite} disabled={exporting || items.length === 0} onClick={downloadCsv}>
              <Download size={16} aria-hidden="true" />
              {t("Download as a table")}
            </button>
          ) : download.upgradeHref ? (
            // A feature of a higher plan: said in words, with the way to it right here.
            <a href={download.upgradeHref} className={btnHeaderWhite} title={t("This is available on a higher plan.")}>
              <Download size={16} aria-hidden="true" />
              {t("Download as a table")}
              <StatusPill tone="neutral" size="compact">
                {t("Upgrade")}
              </StatusPill>
            </a>
          ) : null}
        </div>
      ) : null}
      <PhoneBoard board={board} columns={columns} byColumn={byColumn} onOpen={setEditingId} onMove={moveTo} />
      {/* Two rows — the heads, the lanes — so a name that wraps to two lines never pushes its own column's cards lower than the neighbours'. */}
      <div className="hidden auto-cols-[minmax(152px,1fr)] grid-flow-col grid-rows-[auto_1fr] gap-x-3 overflow-x-auto pb-6 [scrollbar-width:thin] sm:grid">
        {columns.map((col) => {
          const list = byColumn.get(col.id) ?? [];
          const hot = target?.column === col.id;
          return (
            <section key={col.id} className="contents" aria-label={col.name}>
              <ColumnHead
                board={board}
                column={col}
                list={list}
                mark={columnTarget?.id === col.id && dragColumn !== col.id ? (columnTarget.after ? "after" : "before") : null}
                edit={
                  columnsEditable
                    ? {
                        dragging: dragColumn === col.id,
                        onDragStart: () => setDragColumn(col.id),
                        onDragEnd: () => {
                          setDragColumn(null);
                          setColumnTarget(null);
                        },
                        onDragOver: (after) => {
                          if (dragColumn && (columnTarget?.id !== col.id || columnTarget.after !== after)) setColumnTarget({ id: col.id, after });
                        },
                        onDrop: dropColumn,
                        active: !!dragColumn,
                        onRename: () => setRenaming({ id: col.id, name: col.name }),
                        onClosing: () => void columnAction(updateColumn(board.id, instanceId, col.id, { closing: col.kind !== "success" })),
                        onDelete: columns.length > 1 ? () => setRemoving(col) : undefined,
                      }
                    : undefined
                }
              />
              <div
                data-board-column={col.id}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  const el = (e.target as Element).closest<HTMLElement>("[data-card-id]");
                  const cardId = el?.dataset.cardId ?? null;
                  if (el && cardId && cardId !== dragId) {
                    const r = el.getBoundingClientRect();
                    const after = e.clientY > r.top + r.height / 2;
                    if (target?.column !== col.id || target.id !== cardId || target.after !== after) setTarget({ column: col.id, id: cardId, after });
                  } else if (!el && (target?.column !== col.id || target.id !== null)) {
                    setTarget({ column: col.id, id: null, after: true });
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null) && target?.column === col.id) setTarget(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(col.id);
                }}
                className={"flex min-h-[72px] min-w-0 flex-col gap-2 rounded-app-card transition-[background-color,box-shadow] duration-[var(--duration-quick)] " + (hot ? "bg-app-edge ring-4 ring-app-edge" : "")}
              >
                {list.map((s) => (
                  <div key={s.card.id} className="contents">
                    {hot && target?.id === s.card.id && !target.after ? <DropLine /> : null}
                    <CardFace
                      shown={s}
                      dragging={dragId === s.card.id}
                      onOpen={() => setEditingId(s.card.id)}
                      drag={{
                        onStart: () => setDragId(s.card.id),
                        onEnd: () => {
                          setDragId(null);
                          setTarget(null);
                        },
                      }}
                    />
                    {hot && target?.id === s.card.id && target.after ? <DropLine /> : null}
                  </div>
                ))}
                {hot && target?.id === null ? <DropLine /> : null}
                {list.length === 0 && !hot && !board.quickAdd ? (
                  <p className="rounded-app-pill border border-dashed border-app-rule px-3 py-1.5 text-center text-[12px] leading-4 text-app-ink-soft">{t("Drop a card here")}</p>
                ) : null}
                {board.quickAdd ? <QuickAdd label={board.noun.add} onAdd={(title) => quickCard(board.id, instanceId, col.id, title)} onFail={failed} /> : null}
              </div>
            </section>
          );
        })}
        {columnsEditable ? (
          <section className="contents">
            <AddColumn onAdd={(name) => addColumn(board.id, instanceId, name)} onFail={failed} />
            <div aria-hidden="true" />
          </section>
        ) : null}
      </div>
      <ReasonDialog
        open={!!asking}
        title={[...byColumn.values()].flat().find((s) => s.card.id === asking?.id)?.title ?? ""}
        reasons={board.refusalReasons ?? []}
        onCancel={() => setAsking(null)}
        onConfirm={(reason) => {
          if (asking) void apply(asking.id, asking.column, asking.position, reason);
          setAsking(null);
        }}
      />
      <MoveAskDialog
        ask={offer?.ask ?? null}
        type={board.fields.find((f) => f.key === offer?.ask.field)?.type ?? "text"}
        onSkip={() => setOffer(null)}
        onConfirm={(value) => {
          if (offer) void apply(offer.id, offer.column, offer.position, undefined, { [offer.ask.field]: value });
          setOffer(null);
        }}
      />
      <Dialog
        open={!!renaming}
        title={t("Rename the column")}
        size="question"
        onClose={() => setRenaming(null)}
        footer={
          <>
            <button type="button" className={btnGhost} onClick={() => setRenaming(null)}>
              {t("Cancel")}
            </button>
            <button
              type="button"
              className={btn}
              disabled={!renaming?.name.trim()}
              onClick={() => {
                if (renaming) void columnAction(updateColumn(board.id, instanceId, renaming.id, { name: renaming.name }));
                setRenaming(null);
              }}
            >
              {t("Save")}
            </button>
          </>
        }
      >
        <input autoFocus aria-label={t("Rename the column")} className={input + " max-sm:text-[16px]"} value={renaming?.name ?? ""} onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))} />
      </Dialog>
      <ConfirmDialog
        open={!!removing}
        title={t("Delete «{name}»?", { name: removing?.name ?? "" })}
        description={t("Its cards move to the first column.")}
        confirmLabel={t("Delete")}
        cancelLabel={t("Cancel")}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void columnAction(deleteColumn(board.id, instanceId, removing.id));
          setRemoving(null);
        }}
      />
      <CardEditor board={board} columns={columns} instance={instanceId} open={!!editing} card={editing?.card ?? null} title={editing?.title} relations={relations} onClose={() => setEditingId(null)} cardExtra={cardExtra} />
    </>
  );
}

/** Works a card's face out: its name, lines, hints, pills and deadline. Exported for a product's own list of cards (a «My tasks» page) — pair it with `<CardFace>`. */
export function show(board: BoardConfig, card: Card, column: BoardColumn, relations: Relations): Shown {
  const defs = [...board.fields, ...(board.computed ?? [])];
  const values = withComputed({ ...card.values, ...card.extra }, board.computed);
  const all: Values = { ...values, reason: card.reason };
  const line = (template: string) => renderLine(template, defs, all, fmt, relations);
  const now = today();
  let hints: Hint[] = [];
  try {
    hints =
      board.hints?.(values, {
        today: now,
        column,
        related: (key) => {
          const f = board.fields.find((x) => x.key === key);
          return (f && relations[relKey(f)]?.find((r) => r.id === String(values[key] ?? ""))) || null;
        },
      }) ?? [];
  } catch {
    // A hint rule that throws on an odd card never takes the board down.
  }
  const chips = (board.chips ?? []).flatMap((key) => pillsOf(board.fields.find((f) => f.key === key), values[key], relations));
  const left = board.due ? daysBetween(now, values[board.due]) : null;
  const due = left === null ? null : { text: shortDate(String(values[board.due!]), fmt.locale, now), state: column.kind === "success" ? null : left < 0 ? ("late" as const) : left === 0 ? ("today" as const) : null };
  return { card, values, title: (board.title && line(board.title)) || card.title || board.noun.one, lines: board.face.map(line).filter(Boolean), hints, chips, due };
}

/** The column's total; "" when there is nothing to add up. */
function columnSum(board: BoardConfig, list: Shown[]): string {
  const def = [...board.fields, ...(board.computed ?? [])].find((f) => f.key === board.sum);
  const sum = list.reduce((s, x) => s + num(x.values[board.sum ?? ""]), 0);
  if (!sum) return "";
  return def?.type === "money" ? fmt.money(sum) : String(sum);
}

type ColumnEdit = {
  dragging: boolean;
  /** A column is being dragged somewhere on the board — heads accept a drop. */
  active: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: (after: boolean) => void;
  onDrop: () => void;
  onRename: () => void;
  onClosing: () => void;
  onDelete?: () => void;
};

function ColumnHead({ board, column, list, edit, mark }: { board: BoardConfig; column: BoardColumn; list: Shown[]; edit?: ColumnEdit; mark?: "before" | "after" | null }) {
  const dot = DOT[column.kind ?? ""];
  return (
    <header
      className={"relative mb-2 min-w-0 rounded-app-md px-1.5 " + (edit ? "cursor-grab active:cursor-grabbing " : "") + (edit?.dragging ? "opacity-40" : "")}
      data-board-head={column.id}
      draggable={!!edit}
      onDragStart={(e) => {
        if (!edit) return;
        e.dataTransfer.setData("text/plain", column.id);
        e.dataTransfer.effectAllowed = "move";
        edit.onDragStart();
      }}
      onDragEnd={edit?.onDragEnd}
      onDragOver={(e) => {
        if (!edit?.active) return;
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        edit.onDragOver(e.clientX > r.left + r.width / 2);
      }}
      onDrop={(e) => {
        if (!edit?.active) return;
        e.preventDefault();
        edit.onDrop();
      }}
    >
      {mark ? <span aria-hidden="true" className={"absolute bottom-0 top-0 w-0.5 rounded-full bg-app-accent " + (mark === "before" ? "-left-[7px]" : "-right-[7px]")} /> : null}
      <div className="flex items-start justify-between gap-2">
        {/* The name wraps to a second line — never an ellipsis. */}
        <h2 className="flex min-w-0 items-start gap-1.5 text-pretty text-[13px] font-medium leading-[18px] text-app-foreground">
          {dot ? <span aria-hidden="true" className={"mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full " + dot} /> : null}
          <span className="min-w-0 [overflow-wrap:anywhere]">{column.name}</span>
        </h2>
        <span className="flex shrink-0 items-center gap-1">
          <span className="text-[12px] leading-[18px] tabular-nums text-app-ink-muted">{list.length}</span>
          {edit ? (
            <span className="-my-1.5 -mr-1.5">
              <RowMenu
                ariaLabel={column.name}
                items={[
                  { label: t("Rename"), onSelect: edit.onRename },
                  { label: column.kind === "success" ? t("Not a closing column") : t("Closing column"), onSelect: edit.onClosing },
                  ...(edit.onDelete ? [{ label: t("Delete"), onSelect: edit.onDelete, danger: true }] : []),
                ]}
              />
            </span>
          ) : null}
        </span>
      </div>
      {board.sum ? (
        <p className="mt-0.5 min-h-4 text-[12px] leading-4 tabular-nums text-app-ink-muted" suppressHydrationWarning>
          {columnSum(board, list)}
        </p>
      ) : null}
    </header>
  );
}

type Sent = Promise<{ ok: boolean; message?: string }>;

/** «+ Column» at the end of the row: a name, Enter — the column is there. Escape or a click past it puts the button back. */
function AddColumn({ onAdd, onFail }: { onAdd: (name: string) => Sent; onFail: (message?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const add = () => {
    if (!name.trim()) return setOpen(false);
    start(async () => {
      const res = await onAdd(name).catch(() => null);
      if (!res?.ok) return onFail(res?.message);
      setName("");
      setOpen(false);
    });
  };
  return (
    <div className="mb-2 min-w-0">
      {open ? (
        <input
          autoFocus
          aria-label={t("Column name")}
          placeholder={t("Column name")}
          className={input + " h-9"}
          disabled={pending}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
            if (e.key === "Escape") {
              setName("");
              setOpen(false);
            }
          }}
        />
      ) : (
        <button type="button" className="flex h-9 w-full items-center gap-1.5 whitespace-nowrap rounded-app-pill border border-dashed border-app-rule px-3 text-[13px] text-app-ink-muted transition-colors hover:bg-app-hover hover:text-app-foreground" onClick={() => setOpen(true)}>
          <Plus size={14} aria-hidden="true" />
          {t("Column")}
        </button>
      )}
    </div>
  );
}

/** One line at the bottom of a column: a title, Enter — the card is there and the field stays open for the next one. */
function QuickAdd({ label, onAdd, onFail }: { label: string; onAdd: (title: string) => Sent; onFail: (message?: string) => void }) {
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  return (
    <input
      aria-label={label}
      placeholder={"+ " + label}
      className="h-9 w-full min-w-0 rounded-app-pill border border-transparent bg-transparent px-3 text-[13px] text-app-foreground outline-none transition-colors placeholder:text-app-ink-soft hover:bg-app-hover focus:border-app-rule focus:bg-app-bg"
      disabled={pending}
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setTitle("");
        if (e.key !== "Enter" || !title.trim()) return;
        start(async () => {
          const res = await onAdd(title).catch(() => null);
          if (!res?.ok) return onFail(res?.message);
          setTitle("");
        });
      }}
    />
  );
}

/** The phone: one stage at a time. */
function PhoneBoard({ board, columns, byColumn, onOpen, onMove }: { board: BoardConfig; columns: BoardColumn[]; byColumn: Map<string, Shown[]>; onOpen: (id: string) => void; onMove: (id: string, column: string) => void }) {
  const [picked, setStage] = useState(columns[0]?.id ?? "");
  const stage = columns.some((c) => c.id === picked) ? picked : (columns[0]?.id ?? "");
  const list = byColumn.get(stage) ?? [];
  return (
    <div className="sm:hidden">
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {columns.map((col) => (
          <button
            key={col.id}
            type="button"
            role="tab"
            aria-selected={stage === col.id}
            onClick={() => setStage(col.id)}
            className={"flex min-h-10 items-center gap-1.5 rounded-app-pill px-3.5 py-1.5 text-left text-[13px] " + (stage === col.id ? tabOn : "bg-white text-app-foreground")}
          >
            <span>{col.name}</span>
            <span className={"tabular-nums " + (stage === col.id ? "opacity-70" : "text-app-ink-muted")}>{byColumn.get(col.id)?.length ?? 0}</span>
          </button>
        ))}
      </div>
      {board.sum && columnSum(board, list) ? (
        <p className="mt-3 px-1 text-[12px] tabular-nums text-app-ink-muted" suppressHydrationWarning>
          {columnSum(board, list)}
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 pb-6">
        {list.map((s) => (
          <CardFace key={s.card.id} shown={s} dragging={false} onOpen={() => onOpen(s.card.id)}>
            <label className="mt-2 block" onClick={(e) => e.stopPropagation()}>
              <span className="sr-only">{t("Move to…")}</span>
              <select
                className="h-10 w-full rounded-app-pill border border-app-edge bg-app-bg px-3 text-[16px] text-app-ink-muted"
                value=""
                onChange={(e) => {
                  if (e.target.value) onMove(s.card.id, e.target.value);
                }}
              >
                <option value="">{t("Move to…")}</option>
                {columns
                  .filter((c) => c.id !== stage)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          </CardFace>
        ))}
        {list.length === 0 ? <p className="rounded-app-card border border-dashed border-app-rule px-3 py-5 text-center text-[13px] text-app-ink-soft">{t("Nothing at this stage yet.")}</p> : null}
      </div>
    </div>
  );
}

function DropLine() {
  return <div aria-hidden="true" className="mx-2 h-0.5 shrink-0 rounded-full bg-app-accent" />;
}

const DUE = { late: "bg-app-notice-danger text-app-danger-ink", today: "bg-app-notice-warn text-app-warn-ink" } as const;

/**
 * A card as the board draws it: pills, the title, its lines, the deadline, hints. `drag` makes it draggable;
 * `children` go under everything (the phone's «Move to…»). A product's own list of cards uses it with `show()`.
 */
export function CardFace({ shown, dragging = false, onOpen, drag, children }: { shown: Shown; dragging?: boolean; onOpen: () => void; drag?: { onStart: () => void; onEnd: () => void }; children?: ReactNode }) {
  const { card, title, lines, hints, chips, due } = shown;
  return (
    <article
      data-card-id={card.id}
      draggable={!!drag}
      role="button"
      tabIndex={0}
      aria-label={title}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpen();
        }
      }}
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.setData("text/plain", card.id);
        e.dataTransfer.effectAllowed = "move";
        drag?.onStart();
      }}
      onDragEnd={drag?.onEnd}
      className={
        cardBare +
        " select-none px-3 py-2.5 outline-none transition-[opacity,box-shadow] duration-[var(--duration-quick)] hover:shadow-app-menu focus-visible:ring-2 focus-visible:ring-app-foreground/25 " +
        (drag ? "cursor-grab active:cursor-grabbing " : "cursor-pointer ") +
        (dragging ? "opacity-40" : "")
      }
    >
      {chips.length ? (
        <div className="mb-1.5">
          <Pills items={chips} size="compact" />
        </div>
      ) : null}
      {/* The title is never cut: it wraps, and the «example» tag has its own corner below. */}
      <p className="text-pretty text-[13px] font-medium leading-[18px] text-app-foreground [overflow-wrap:anywhere]">{title}</p>
      {lines.map((line, i) => (
        <p key={i} className="mt-0.5 text-pretty text-[12px] leading-4 text-app-ink-muted [overflow-wrap:anywhere]" suppressHydrationWarning>
          {line}
        </p>
      ))}
      {due ? (
        <p className="mt-1.5" suppressHydrationWarning>
          <span className={"inline-flex whitespace-nowrap rounded-app-chip px-1.5 py-0.5 text-[11px] font-medium leading-4 " + (due.state ? DUE[due.state] : "bg-app-button text-app-ink-muted")}>{due.text}</span>
        </p>
      ) : null}
      {hints.map((h, i) => (
        <p key={"h" + i} className={"mt-1 flex items-start gap-1.5 text-[11px] leading-4 " + (h.alert ? "font-medium text-app-foreground" : "text-app-ink-muted")} suppressHydrationWarning>
          {h.alert ? <span aria-hidden="true" className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-app-danger-soft" /> : null}
          <span className="min-w-0 [overflow-wrap:anywhere]">{h.text}</span>
        </p>
      ))}
      {card.isExample ? (
        <p className="mt-1.5 flex justify-end">
          <StatusPill tone="neutral" size="compact">
            {t("Example")}
          </StatusPill>
        </p>
      ) : null}
      {children}
    </article>
  );
}
