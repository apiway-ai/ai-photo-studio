"use client";

/** One card of a board in the wide pop-up: add it, change it, move it to another stage, delete it. */
import { useEffect, useState, useTransition, type ReactNode } from "react";

import { input, Select, useToast } from "@/apiway-kit/design-system";
import { CardDialog, FieldsForm, FormCell, NEW, toDraft, type DialogError, type Draft } from "@/components/records/CardDialog";
import { Comments } from "@/components/records/Comments";
import { deleteCard, saveCard } from "@/lib/board/actions";
import type { BoardColumn, BoardConfig } from "@/lib/board/config";
import type { Card } from "@/lib/board/store";
import { t } from "@/lib/board/t";
import { cleanValues, withComputed, type Relations, type Values } from "@/lib/records/fields";

import { ReasonField } from "./ReasonField";

/**
 * What the product draws inside the card under its fields (a list of payments, a warning): ready nodes by
 * card id (a server page can pass them) or a function of the card and its values as they are typed (from a
 * client component).
 */
export type CardExtra = Record<string, ReactNode> | ((ctx: { card: Card | null; values: Values; relations: Relations }) => ReactNode);

export function CardEditor({
  board,
  columns: givenColumns,
  instance,
  open,
  card,
  title,
  column,
  relations,
  onClose,
  cardExtra,
}: {
  board: BoardConfig;
  /** The board's columns as they stand now (the account's own, when it makes them). Left out = the config's. */
  columns?: readonly BoardColumn[];
  /** A board of a `many` kind: which one a NEW card goes to. */
  instance?: string | null;
  open: boolean;
  /** Null = a new card. */
  card: Card | null;
  /** The pop-up's heading for an existing card (its name as the board shows it). */
  title?: string;
  /** The column a new card starts in (the first one when left out). */
  column?: string;
  relations: Relations;
  onClose: () => void;
  cardExtra?: CardExtra;
}) {
  const columns = givenColumns ?? board.columns;
  const [typedTitle, setTypedTitle] = useState("");
  const [stage, setStage] = useState("");
  const [draft, setDraft] = useState<Draft>({});
  const [newRelated, setNewRelated] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [showMissing, setShowMissing] = useState(false);
  const [error, setError] = useState<DialogError | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  // Filled when the card OPENS — not on every refresh behind it: what is being typed survives a change made
  // from inside the card (a payment added in the product's own block refreshes the board under the pop-up).
  const cardId = card?.id ?? null;
  useEffect(() => {
    if (!open) return;
    setTypedTitle(card?.title ?? "");
    setStage(card?.column ?? column ?? columns[0]?.id ?? "");
    // A new card starts with the fields' `initial` values and the lists' default choices (the person who is signed in as its manager).
    setDraft(toDraft(board.fields, card?.values ?? null, relations));
    setNewRelated({});
    setReason(card?.reason ?? "");
    setShowMissing(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cardId, column, board]);

  // The stage follows the card when something else moves it while the pop-up is open (the last payment sends it to «Paid»).
  const cardColumn = card?.column;
  useEffect(() => {
    if (open && cardColumn) setStage(cardColumn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardColumn]);

  const refusal = columns.find((c) => c.id === stage)?.kind === "refusal";

  const save = () =>
    start(async () => {
      const fresh: Record<string, string> = {};
      for (const [key, name] of Object.entries(newRelated)) if (draft[key] === NEW) fresh[key] = name;
      const res = await saveCard(board.id, card?.id ?? null, { column: stage, instance, title: typedTitle, values: draft, newRelated: fresh, reason }).catch(() => null);
      if (res?.ok) {
        toast(t("Saved"));
        onClose();
        return;
      }
      setShowMissing(true);
      if (res?.upgradeHref) setError(res);
      else toast(res?.message ?? t("Something went wrong — try again."), "error");
    });

  const remove = () => {
    if (!card) return;
    onClose();
    start(async () => {
      const res = await deleteCard(board.id, card.id).catch(() => null);
      toast(res?.ok ? t("Deleted") : t("Something went wrong — try again."), res?.ok ? "success" : "error");
    });
  };

  const below = !open || !cardExtra ? null : typeof cardExtra === "function" ? cardExtra({ card, values: withComputed({ ...cleanValues(board.fields, draft).values, ...card?.extra }, board.computed), relations }) : card ? cardExtra[card.id] : null;

  return (
    <CardDialog open={open} title={card ? title || card.title : board.noun.add} onClose={onClose} onSave={save} onDelete={card ? remove : undefined} busy={pending} error={error}>
      <FieldsForm
        fields={board.fields}
        computed={board.computed}
        draft={draft}
        extra={card?.extra}
        onChange={(key, value) => setDraft((d) => ({ ...d, [key]: value }))}
        relations={relations}
        newRelated={newRelated}
        onNewRelated={(key, name) => setNewRelated((n) => ({ ...n, [key]: name }))}
        showMissing={showMissing}
        head={
          <>
            {board.title ? null : (
              <FormCell label={t("Title")} required span={2}>
                <input
                  autoFocus={!card}
                  className={input + " max-sm:text-[16px]" + (showMissing && !typedTitle.trim() ? " border-app-danger-soft" : "")}
                  value={typedTitle}
                  onChange={(e) => setTypedTitle(e.target.value)}
                />
              </FormCell>
            )}
            <FormCell label={t("Stage")}>
              <Select ariaLabel={t("Stage")} value={stage} onChange={setStage} options={columns.map((c) => ({ value: c.id, label: c.name }))} />
            </FormCell>
          </>
        }
      />
      {refusal && board.refusalReasons?.length ? (
        <div className="mt-4">
          <ReasonField key={card?.id ?? "new"} reasons={board.refusalReasons} value={reason} onChange={setReason} />
        </div>
      ) : null}
      {below ? <div className="mt-5">{below}</div> : null}
      {open && card && board.comments ? (
        <div className="mt-5">
          <Comments target={`card:${card.id}`} />
        </div>
      ) : null}
    </CardDialog>
  );
}
