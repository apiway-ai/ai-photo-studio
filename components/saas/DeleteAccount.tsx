"use client";

import { useState } from "react";

import { btnDangerGhost, ConfirmDialog } from "@/apiway-kit/design-system";
import { deleteMyAccount } from "@/lib/saas/actions";
import { t } from "@/lib/saas/t";

/** The last row of the Profile tab: what will happen, and the red «Delete account» that asks once more. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 py-2">
      <p className="min-w-[220px] flex-1 text-pretty text-[13px] text-app-ink-muted">{t("Delete your account and all personal data")}</p>
      <button type="button" onClick={() => setOpen(true)} className={btnDangerGhost}>
        {t("Delete account")}
      </button>
      <ConfirmDialog
        open={open}
        title={t("Delete your account?")}
        description={t("Your account and data are deleted and the subscription is cancelled. This cannot be undone.")}
        confirmLabel={t("Delete")}
        cancelLabel={t("Cancel")}
        onClose={() => setOpen(false)}
        onConfirm={() => void deleteMyAccount()}
      />
    </div>
  );
}
