"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { btnRow } from "@/apiway-kit/design-system";
import { savePhoto } from "@/lib/app-auth/actions";
import { t } from "@/lib/app-auth/t";

const SIDE = 256;

/** Any picture → a 256px square JPEG, cut from the middle. Done in the browser, so nothing big is ever uploaded. */
async function toSquare(file: File): Promise<string | null> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15_000_000) return null;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** The round picture of a person: their photo, or the first letter of the name (the email, when there is no name). */
export function Avatar({ photo, name, email, size = "h-9 w-9 text-[13px]" }: { photo: string | null; name: string; email: string; size?: string }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" className={"shrink-0 rounded-full object-cover " + size} />
  ) : (
    <span aria-hidden="true" className={"flex shrink-0 items-center justify-center rounded-full bg-app-plane font-medium text-app-ink-muted " + size}>
      {(name || email).trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Account → the profile photo: change it (a click or a dropped file) or remove it. */
export function ProfilePhoto({ photo, name, email }: { photo: string | null; name: string; email: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [shown, setShown] = useState(photo);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: string | null) {
    setBusy(true);
    setError(null);
    const before = shown;
    setShown(next);
    const { ok } = await savePhoto(next).catch(() => ({ ok: false }));
    if (!ok) {
      setShown(before);
      setError(t("Could not save the photo — try another picture."));
    } else router.refresh();
    setBusy(false);
  }

  async function take(file: File | undefined) {
    if (!file) return;
    const square = await toSquare(file);
    if (!square) return setError(t("Choose a picture: JPG, PNG or WebP."));
    await save(square);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void take(e.dataTransfer.files[0]);
      }}
      className={"flex flex-wrap items-center gap-4 rounded-app-box " + (over ? "outline-dashed outline-2 outline-offset-4 outline-app-foreground" : "")}
    >
      <Avatar photo={shown} name={name} email={email} size="h-16 w-16 text-[22px]" />
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label={t("Profile photo")}
          onChange={(e) => {
            void take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={btnRow}>
          {shown ? t("Change photo") : t("Add a photo")}
        </button>
        {shown ? (
          <button type="button" disabled={busy} onClick={() => void save(null)} className={btnRow + " bg-transparent text-app-ink-muted"}>
            {t("Remove")}
          </button>
        ) : null}
      </div>
      {error ? <p role="alert" className="w-full text-pretty text-[13px] text-app-danger-ink">{error}</p> : null}
    </div>
  );
}
