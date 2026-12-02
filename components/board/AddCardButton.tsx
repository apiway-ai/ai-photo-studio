"use client";

/** The page's one primary action: «New …» opens the empty card. Goes into the shell's `action`: `<AddCardButton {...data} />`. */
import { Plus } from "lucide-react";
import { useState } from "react";

import { btn } from "@/apiway-kit/design-system";
import { boardsConfig } from "@/boards.config";
import type { BoardData } from "@/lib/board/store";

import { CardEditor, type CardExtra } from "./CardEditor";

export function AddCardButton({ board: boardId, relations, columns, instance, cardExtra }: Pick<BoardData, "board" | "relations"> & Partial<Pick<BoardData, "columns" | "instance">> & { cardExtra?: CardExtra }) {
  const [open, setOpen] = useState(false);
  const board = boardsConfig.find((b) => b.id === boardId);
  if (!board) return null;
  return (
    <>
      <button type="button" className={btn} onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        {board.noun.add}
      </button>
      <CardEditor board={board} columns={columns} instance={instance?.id} open={open} card={null} relations={relations} onClose={() => setOpen(false)} cardExtra={cardExtra} />
    </>
  );
}
