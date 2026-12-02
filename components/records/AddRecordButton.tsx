"use client";

/** The page's one primary action: «New …» opens the empty card. Goes into the shell's `action`. */
import { Plus } from "lucide-react";
import { useState } from "react";

import { btn } from "@/apiway-kit/design-system";
import type { Relations } from "@/lib/records/fields";
import { recordsConfig } from "@/records.config";

import { RecordEditor } from "./RecordEditor";

export function AddRecordButton({ kind, relations, fixed }: { kind: string; relations: Relations; /** Field key → a value the screen decides (the course a new lesson belongs to). */ fixed?: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const config = recordsConfig.find((r) => r.kind === kind);
  if (!config) return null;
  return (
    <>
      <button type="button" className={btn} onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        {config.noun.add}
      </button>
      <RecordEditor config={config} open={open} record={null} relations={relations} fixed={fixed} onClose={() => setOpen(false)} />
    </>
  );
}
