"use client";

/** One record in the wide pop-up: add it, change it, delete it. */
import { useEffect, useState, useTransition, type ReactNode } from "react";

import { input, useToast } from "@/apiway-kit/design-system";
import { deleteRecord, saveRecord } from "@/lib/records/actions";
import type { RecordsConfig, Relations } from "@/lib/records/fields";
import type { RecordRow } from "@/lib/records/store";
import { t } from "@/lib/records/t";

import { CardDialog, FieldsForm, FormCell, toDraft, type DialogError, type Draft } from "./CardDialog";
import { Comments } from "./Comments";

/**
 * What the product draws inside a record's card under its fields (the tourist's requests, a link to copy):
 * ready nodes by record id (a server page can pass them) or a function of the record (from a client component).
 */
export type RecordExtra = Record<string, ReactNode> | ((record: RecordRow) => ReactNode);

export function RecordEditor({
  config,
  open,
  record,
  title: shownTitle,
  relations,
  onClose,
  recordExtra,
  fixed,
  onSaved,
}: {
  config: RecordsConfig;
  open: boolean;
  /** Null = a new one. */
  record: RecordRow | null;
  /** The pop-up's heading for an existing record of a kind named by a template. */
  title?: string;
  relations: Relations;
  onClose: () => void;
  recordExtra?: RecordExtra;
  /** Field key → a value the opening screen decides (a lesson's course, its place): sent on save, not shown as a field. */
  fixed?: Record<string, string>;
  /** After a save or a delete went through — for a screen that is not the kind's own page and keeps its own state. */
  onSaved?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [draft, setDraft] = useState<Draft>({});
  const [showMissing, setShowMissing] = useState(false);
  const [error, setError] = useState<DialogError | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  // Filled when the card OPENS — not on every refresh behind it, so what is being typed is never wiped.
  const recordId = record?.id ?? null;
  useEffect(() => {
    if (!open) return;
    setTitle(record?.title ?? "");
    setDraft({ ...toDraft(config.fields, record?.values ?? null, relations), ...fixed });
    setShowMissing(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, recordId, config]);

  const save = () =>
    start(async () => {
      const res = await saveRecord(config.kind, record?.id ?? null, { title, values: draft }).catch(() => null);
      if (res?.ok) {
        toast(t("Saved"));
        onSaved?.();
        onClose();
        return;
      }
      setShowMissing(true);
      if (res?.upgradeHref) setError(res);
      else toast(res?.message ?? t("Something went wrong — try again."), "error");
    });

  const remove = () => {
    if (!record) return;
    onClose();
    start(async () => {
      const res = await deleteRecord(config.kind, record.id).catch(() => null);
      if (res?.ok) onSaved?.();
      toast(res?.ok ? t("Deleted") : t("Something went wrong — try again."), res?.ok ? "success" : "error");
    });
  };

  const below = open && record && recordExtra ? (typeof recordExtra === "function" ? recordExtra(record) : recordExtra[record.id]) : null;

  return (
    <CardDialog open={open} title={record ? shownTitle || record.title : config.noun.add} onClose={onClose} onSave={save} onDelete={record ? remove : undefined} busy={pending} error={error}>
      <FieldsForm
        fields={fixed ? config.fields.map((f) => (f.key in fixed ? { ...f, hidden: true } : f)) : config.fields}
        computed={config.computed}
        draft={draft}
        extra={record?.extra}
        onChange={(key, value) => setDraft((d) => ({ ...d, [key]: value }))}
        relations={relations}
        showMissing={showMissing}
        head={
          // A kind named by a template ("{request}") has no name to type.
          config.title ? undefined : (
            <FormCell label={config.titleLabel} required span={2}>
              <input
                autoFocus={!record}
                className={input + " max-sm:text-[16px]" + (showMissing && !title.trim() ? " border-app-danger-soft" : "")}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </FormCell>
          )
        }
      />
      {below ? <div className="mt-5">{below}</div> : null}
      {open && record && config.comments ? (
        <div className="mt-5">
          <Comments target={`record:${record.id}`} />
        </div>
      ) : null}
    </CardDialog>
  );
}
