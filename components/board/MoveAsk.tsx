"use client";

/** What a card is offered when it enters a column (`moveAsk` in boards.config.ts): one field with a ready value — confirm it, change it or skip. */
import { useEffect, useState } from "react";

import { btn, btnGhost, Dialog, input, textarea } from "@/apiway-kit/design-system";
import type { MoveAsk } from "@/lib/board/config";
import { t } from "@/lib/board/t";

export function MoveAskDialog({ ask, type, onConfirm, onSkip }: { ask: MoveAsk | null; /** The asked field's type: a date gets a date picker, a long text a text area. */ type: string; onConfirm: (value: string) => void; onSkip: () => void }) {
  const [value, setValue] = useState("");
  useEffect(() => setValue(ask?.value ?? ""), [ask]);
  return (
    <Dialog
      open={!!ask}
      title={ask?.title ?? ""}
      size="question"
      onClose={onSkip}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onSkip}>
            {t("Not now")}
          </button>
          <button type="button" className={btn} disabled={!value.trim()} onClick={() => onConfirm(value)}>
            {t("Set")}
          </button>
        </>
      }
    >
      {ask?.text ? <p className="mb-3 text-pretty text-[13px] leading-5 text-app-ink-muted">{ask.text}</p> : null}
      {type === "textarea" ? (
        <textarea autoFocus aria-label={ask?.title} className={textarea + " max-sm:text-[16px]"} value={value} onChange={(e) => setValue(e.target.value)} />
      ) : (
        <input autoFocus type={type === "date" ? "date" : "text"} aria-label={ask?.title} className={input + " max-sm:text-[16px]"} value={value} onChange={(e) => setValue(e.target.value)} />
      )}
    </Dialog>
  );
}
