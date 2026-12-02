"use client";

/**
 * The boards of a `many` kind (projects, pipelines) as tiles — each leads to `<path>/<id>` — and «New board»:
 * a name and, when the config has `presets`, a ready set of columns. A tile's ⋯ menu renames and deletes it.
 */
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btn, btnCard, btnGhost, cardBare, cardGrid, ConfirmDialog, Dialog, input, label as labelClass, Notice, RowMenu, StatusPill, useToast } from "@/apiway-kit/design-system";
import { boardsConfig } from "@/boards.config";
import { ExamplesNotice } from "@/components/records/ExamplesNotice";
import { createBoard, deleteBoard, renameBoard } from "@/lib/board/actions";
import type { BoardsData, BoardTile } from "@/lib/board/store";
import { t } from "@/lib/board/t";

export function BoardsGrid({ board: boardId, boards }: BoardsData) {
  const board = boardsConfig.find((b) => b.id === boardId);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<BoardTile | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  if (!board?.many) return null;
  const run = (action: Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await action.catch(() => null);
      if (!res?.ok) toast(res?.message ?? t("Something went wrong — try again."), "error");
    });

  return (
    <>
      {boards.some((b) => b.isExample) ? <ExamplesNotice className="mb-4" /> : null}
      {boards.length === 0 ? (
        <p className="app-card rounded-app-card bg-white px-5 py-6 text-pretty text-[13px] text-app-ink-muted shadow-app-card-soft">{t("Nothing here yet. Add the first one with the button above.")}</p>
      ) : (
        <div className={cardGrid + " xl:grid-cols-4"}>
          {boards.map((b) => (
            <div key={b.id} className={cardBare + " relative flex min-h-[132px] flex-col transition-shadow hover:shadow-app-menu"}>
              <Link href={`${board.path}/${b.id}`} data-board-tile={b.id} className="flex flex-1 flex-col gap-2 rounded-app-card px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-app-foreground/25">
                <span className="app-title-sm pr-8 text-pretty text-[16px] font-medium leading-5 text-app-foreground [overflow-wrap:anywhere]">{b.name}</span>
                {b.isExample ? (
                  <span>
                    <StatusPill tone="neutral" size="compact">
                      {t("Example")}
                    </StatusPill>
                  </span>
                ) : null}
                {b.columns.length ? (
                  <span className="mt-auto grid gap-1 border-t border-app-edge pt-2.5 text-[12px] text-app-ink-muted">
                    {b.columns.map((c, i) => (
                      <span key={i} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{c.name}</span>
                        <span className="shrink-0 tabular-nums text-app-foreground">{c.cards}</span>
                      </span>
                    ))}
                  </span>
                ) : null}
              </Link>
              <span className="absolute right-2 top-2">
                <RowMenu
                  ariaLabel={b.name}
                  items={[
                    { label: t("Rename"), onSelect: () => setRenaming({ id: b.id, name: b.name }) },
                    { label: t("Delete"), onSelect: () => setRemoving(b), danger: true },
                  ]}
                />
              </span>
            </div>
          ))}
        </div>
      )}
      <Dialog
        open={!!renaming}
        title={t("Rename")}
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
                if (renaming) run(renameBoard(board.id, renaming.id, renaming.name));
                setRenaming(null);
              }}
            >
              {t("Save")}
            </button>
          </>
        }
      >
        <input autoFocus aria-label={t("Name")} className={input + " max-sm:text-[16px]"} value={renaming?.name ?? ""} onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))} />
      </Dialog>
      <ConfirmDialog
        open={!!removing}
        title={t("Delete «{name}»?", { name: removing?.name ?? "" })}
        description={t("It goes with its columns and cards. This cannot be undone.")}
        confirmLabel={t("Delete")}
        cancelLabel={t("Cancel")}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) run(deleteBoard(board.id, removing.id));
          setRemoving(null);
        }}
      />
    </>
  );
}

/** The tiles page's primary action — goes into the shell's `action`: `<NewBoardButton board="projects" />`. */
export function NewBoardButton({ board: boardId }: { board: string }) {
  const board = boardsConfig.find((b) => b.id === boardId);
  const router = useRouter();
  const presets = board?.many?.presets ?? [];
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [preset, setPreset] = useState(presets[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; upgradeHref?: string | null } | null>(null);
  if (!board?.many) return null;

  const close = () => {
    setOpen(false);
    setError(null);
  };
  const create = async () => {
    if (busy) return;
    setBusy(true);
    const res = await createBoard(board.id, { name, preset }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(res ? { message: res.message, upgradeHref: res.upgradeHref } : { message: t("Something went wrong — try again.") });
    setName("");
    close();
    router.push(`${board.path}/${res.id}`);
  };

  return (
    <>
      <button type="button" className={btn} onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        {board.many.noun.add}
      </button>
      <Dialog
        open={open}
        title={board.many.noun.add}
        onClose={close}
        size="question"
        footer={
          <>
            <button type="button" className={btnGhost} onClick={close}>
              {t("Cancel")}
            </button>
            <button type="button" className={btn} disabled={busy} onClick={create}>
              {t("Create")}
            </button>
          </>
        }
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div>
            <label className={labelClass} htmlFor="board-name">
              {t("Name")}
            </label>
            <input
              id="board-name"
              autoFocus
              className={input + " max-sm:text-[16px]" + (error && !error.upgradeHref && !name.trim() ? " border-app-danger-soft" : "")}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
          </div>
          {presets.length ? (
            <div>
              <span className={labelClass}>{t("Columns")}</span>
              <div className="grid gap-2" role="radiogroup" aria-label={t("Columns")}>
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={preset === p.id}
                    onClick={() => setPreset(p.id)}
                    className={"rounded-app-box border px-3.5 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-foreground/25 " + (preset === p.id ? "border-app-foreground bg-app-hover" : "border-app-rule hover:bg-app-hover")}
                  >
                    <span className="block text-[13px] font-medium text-app-foreground">{p.name}</span>
                    <span className="mt-0.5 block text-pretty text-[12px] text-app-ink-muted">{p.columns.join(" → ")}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {error && !error.upgradeHref && name.trim() ? <p className="text-[12px] text-app-danger-ink">{error.message}</p> : null}
          {error?.upgradeHref ? (
            <Notice
              tone="warn"
              title={error.message}
              action={
                <a href={error.upgradeHref} className={btnCard}>
                  {t("Upgrade")}
                </a>
              }
            />
          ) : null}
        </form>
      </Dialog>
    </>
  );
}
