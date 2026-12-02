"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btnCard, input, label, useToast } from "@/apiway-kit/design-system";
import { saveProfile } from "@/lib/app-auth/actions";
import { t } from "@/lib/app-auth/t";

/** Account → the full name. «Save changes» is grey until something is changed. */
export function ProfileName({ name }: { name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState(name);
  const [pending, start] = useTransition();
  const dirty = value.trim() !== name;
  return (
    <form
      action={(form) =>
        start(async () => {
          await saveProfile(form);
          toast(t("Saved"));
          router.refresh();
        })
      }
      className="grid gap-3"
    >
      <div className="max-w-[480px]">
        <label className={label} htmlFor="full-name">{t("Full name")}</label>
        <input id="full-name" name="name" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("First and last name")} autoComplete="name" maxLength={120} className={input + " max-sm:text-[16px]"} />
      </div>
      <div>
        <button
          type="submit"
          disabled={!dirty || pending}
          // The kit's own button, so a theme gives it its colour and shape; grey until something is changed.
          className={btnCard}
        >
          {t("Save changes")}
        </button>
      </div>
    </form>
  );
}
