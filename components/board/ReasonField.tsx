"use client";

/** Why a card was refused: the config's common reasons as chips, and «Other…» for the person's own words. */
import { useState } from "react";

import { btn, btnGhost, Dialog, input, label as labelClass, tabOn } from "@/apiway-kit/design-system";
import { t } from "@/lib/board/t";

const chip = "inline-flex h-9 items-center whitespace-nowrap rounded-app-pill border px-3.5 text-[13px] transition-colors ";
const on = "border-transparent " + tabOn;
const off = "border-app-rule bg-app-bg text-app-foreground hover:bg-app-hover";

export function ReasonField({ reasons, value, onChange }: { reasons: readonly string[]; value: string; onChange: (v: string) => void }) {
  const [other, setOther] = useState(!!value && !reasons.includes(value));
  return (
    <div>
      <span className={labelClass}>{t("Why was it refused?")}</span>
      <div className="flex flex-wrap gap-2">
        {reasons.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={!other && value === r}
            onClick={() => {
              setOther(false);
              onChange(r);
            }}
            className={chip + (!other && value === r ? on : off)}
          >
            {r}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={other}
          onClick={() => {
            setOther(true);
            onChange("");
          }}
          className={chip + (other ? on : off)}
        >
          {t("Other…")}
        </button>
      </div>
      {other ? <input autoFocus className={input + " mt-3 max-sm:text-[16px]"} placeholder={t("In a few words")} value={value} onChange={(e) => onChange(e.target.value)} /> : null}
    </div>
  );
}

/** Asked when a card is dropped on a refusal column. Cancel leaves the card where it was. */
export function ReasonDialog({ open, title, reasons, onConfirm, onCancel }: { open: boolean; title: string; reasons: readonly string[]; onConfirm: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onCancel();
  };
  return (
    <Dialog
      open={open}
      title={title}
      size="question"
      onClose={close}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={close}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => {
              onConfirm(reason.trim());
              setReason("");
            }}
          >
            {t("Move here")}
          </button>
        </>
      }
    >
      <ReasonField reasons={reasons} value={reason} onChange={setReason} />
    </Dialog>
  );
}
