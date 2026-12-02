"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { btn, btnGhost, label, Notice, panelTitle, Segmented, useToast } from "@/apiway-kit/design-system";
import { jobStatus, photoshootPrice, startPhotoshoot, type StartResult } from "@/lib/studio/actions";
import type { StudioItem } from "@/lib/studio/store";
import { t } from "@/lib/studio/t";

const FAIL: Record<Exclude<StartResult, { ok: true }>["error"], string> = {
  "no-photo": "Choose a photo first.",
  credits: "The studio is out of credits right now — try again later.",
  limit: "The daily limit is reached — try again tomorrow.",
  failed: "Could not start — try again in a minute.",
};

/** Polls a running job every few seconds; calls `done` once it ends. */
export function useJob(jobId: string | null, done: (error: string | null) => void) {
  const doneRef = useRef(done);
  doneRef.current = done;
  useEffect(() => {
    if (!jobId) return;
    const timer = setInterval(async () => {
      const job = await jobStatus(jobId);
      if (job && job.status !== "running") {
        clearInterval(timer);
        doneRef.current(job.status === "failed" ? job.error ?? "failed" : null);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [jobId]);
}

export function PhotoshootPanel({ photos, shots, running }: { photos: StudioItem[]; shots: StudioItem[]; running: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [photo, setPhoto] = useState(photos[0]?.fileId ?? null);
  const [style, setStyle] = useState<"auto" | "white">("auto");
  const max = style === "white" ? 6 : 8;
  const [count, setCount] = useState(6);
  const n = Math.min(count, max);
  const [price, setPrice] = useState<number | null>(null);
  const [job, setJob] = useState<string | null>(running);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    setPrice(null);
    photoshootPrice(style, n).then((p) => live && setPrice(p), () => null);
    return () => {
      live = false;
    };
  }, [style, n]);

  useJob(job, (error) => {
    setJob(null);
    if (error) toast(t("Something went wrong: {error}", { error }), "error");
    else toast(t("The set is ready."));
    router.refresh();
  });

  async function upload(file: File) {
    setUploading(true);
    const body = new FormData();
    body.set("file", file);
    const r = await fetch("/app/photoshoot/upload", { method: "POST", body }).then((x) => x.json() as Promise<{ fileId?: string }>, () => ({}) as { fileId?: string });
    setUploading(false);
    if (!r.fileId) return toast(t("Could not upload the photo — try again."), "error");
    setPhoto(r.fileId);
    router.refresh();
  }

  const run = () =>
    start(async () => {
      if (!photo) return void toast(t(FAIL["no-photo"]), "error");
      const r = await startPhotoshoot(photo, style, n);
      if (!r.ok) return void toast(t(FAIL[r.error]), "error");
      setJob(r.jobId);
    });

  return (
    <div className="grid gap-5">
      <p className="text-pretty text-[13px] text-app-ink-muted">{t("Send one photo of your product — get a whole set of shots.")}</p>

      <div>
        <h2 className={panelTitle}>{t("1. Your product photo")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {photos.map((p) => (
            <button key={p.fileId} type="button" onClick={() => setPhoto(p.fileId)} className={"overflow-hidden rounded-app-md " + (photo === p.fileId ? "ring-2 ring-app-foreground" : "opacity-80 hover:opacity-100")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="h-20 w-20 object-cover" />
            </button>
          ))}
          <label className={btnGhost + " h-20 cursor-pointer"}>
            {uploading ? t("Uploading…") : t("Upload a photo")}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        </div>
        <p className="mt-2 text-[12px] text-app-ink-muted">{t("A JPG, PNG or WebP up to 15 MB. The product well lit, whole in the frame.")}</p>
      </div>

      <div>
        <h2 className={panelTitle}>{t("2. The kind of shoot")}</h2>
        <Segmented
          className="mt-3"
          ariaLabel={t("2. The kind of shoot")}
          value={style}
          onChange={setStyle}
          options={[
            { value: "auto", label: t("Angles, close-ups, scenes and light") },
            { value: "white", label: t("White studio background") },
          ]}
        />
        <label className={label + " mt-4"} htmlFor="shots">
          {t("Shots: {n}", { n })}
        </label>
        <input id="shots" type="range" min={1} max={max} value={n} onChange={(e) => setCount(Number(e.target.value))} className="w-full max-w-[320px]" />
      </div>

      {job ? (
        <Notice tone="info" title={t("Working on it — a set takes about a minute.")} />
      ) : (
        <button type="button" className={btn + " w-fit"} disabled={pending || !photo || price === null} onClick={run}>
          {t("Make {n} shots · {price} credits", { n, price: price ?? "…" })}
        </button>
      )}

      <div>
        <h2 className={panelTitle}>{t("Your library")}</h2>
        {shots.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {shots.map((s) => (
              <li key={s.fileId}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt="" className="aspect-square w-full rounded-app-md object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] text-app-ink-muted">{t("Nothing here yet — upload a photo and make your first set.")}</p>
        )}
      </div>
    </div>
  );
}
