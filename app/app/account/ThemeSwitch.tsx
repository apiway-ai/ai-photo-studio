"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Switch } from "@/apiway-kit/design-system";
import { t } from "@/lib/saas/t";

import { setDarkTheme } from "./actions";

/** Account → Interface: the dark look on / off. The whole cabinet changes at once. */
export function ThemeSwitch({ dark }: { dark: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(dark);
  const [pending, start] = useTransition();
  return (
    <Switch
      on={on}
      disabled={pending}
      ariaLabel={t("Dark theme")}
      onToggle={(next) => {
        setOn(next);
        start(async () => {
          await setDarkTheme(next);
          router.refresh();
        });
      }}
    />
  );
}
