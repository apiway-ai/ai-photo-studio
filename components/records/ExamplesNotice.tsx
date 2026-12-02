"use client";

/** «These are examples» — the service's own message above a screen that shows example rows, with the button that removes them. */
import { useTransition } from "react";

import { btnCard, Notice, useToast } from "@/apiway-kit/design-system";
import { removeExamples } from "@/lib/records/actions";
import { t } from "@/lib/records/t";

export function ExamplesNotice({ className }: { className?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Notice
      tone="info"
      className={className}
      title={t("These are examples")}
      action={
        <button
          type="button"
          className={btnCard}
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                await removeExamples();
                toast(t("Examples removed"));
              } catch {
                toast(t("Something went wrong — try again."), "error");
              }
            })
          }
        >
          {t("Remove examples")}
        </button>
      }
    >
      {t("They show how the screen looks when it is filled in. Remove them when you are ready — your own data stays.")}
    </Notice>
  );
}
