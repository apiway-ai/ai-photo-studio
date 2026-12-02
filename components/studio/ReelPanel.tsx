"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { btn, btnGhost, Notice, panelTitle, useToast } from "@/apiway-kit/design-system";
import { useJob } from "@/components/studio/PhotoshootPanel";
import { REEL_MAX_SHOTS } from "@/lib/studio/reel";
import { reelPrice, startReel } from "@/lib/studio/reel-actions";
import type { StudioItem } from "@/lib/studio/store";
import { t } from "@/lib/studio/t";

const FAIL = {
  "no-photo": "No shots yet — make a photoshoot first.",
  credits: "The studio is out of credits right now — try again later.",
  limit: "The daily limit is reached — try again tomorrow.",
  failed: "Could not start — try again in a minute.",
} as const;

const MUSIC = [
  { id: "soft-luxe", title: "Soft Luxe" },
  { id: "street-style", title: "Street Style" },
  { id: "golden-hour", title: "Golden Hour" },
  { id: "runway-pulse", title: "Runway Pulse" },
] as const;

export function ReelPanel({ shots, reels, running }: { shots: StudioItem[]; reels: StudioItem[]; running: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>(() => shots.slice(0, 5).map((s) => s.fileId));
  const [music, setMusic] = useState<string>("soft-luxe");
  const [price, setPrice] = useState<number | null>(null);
  const [job, setJob] = useState<string | null>(running);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    setPrice(null);
    if (picked.length) reelPrice(picked.length).then((p) => live && setPrice(p), () => null);
    return () => {
      live = false;
    };
  }, [picked.length]);

  useJob(job, (error) => {
    setJob(null);
    if (error) toast(t("Something went wrong: {error}", { error }), "error");
    else toast(t("The Reel is ready."));
    router.refresh();
  });

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < REEL_MAX_SHOTS ? [...p, id] : p));

  const run = () =>
    start(async () => {
      const r = await startReel(picked, music);
      if (!r.ok) return void toast(t(FAIL[r.error]), "error");
      setJob(r.jobId);
    });

  if (!shots.length) {
    return (
      <Notice tone="info" title={t("No shots yet — make a photoshoot first.")} action={<a href="/app/photoshoot" className={btnGhost}>{t("Open the photoshoot")}</a>} />
    );
  }

  return (
    <div className="grid gap-5">
      <p className="text-pretty text-[13px] text-app-ink-muted">{t("Pick shots in the order of the video — each becomes a short clip, joined with music.")}</p>
      <label className="grid max-w-xs gap-1.5 text-[13px] font-medium text-app-foreground">
        {t("Music")}
        <select className="h-11 rounded-app-lg border border-app-input-edge bg-app-bg px-3 text-[16px] font-normal" value={music} onChange={(e) => setMusic(e.target.value)}>
          {MUSIC.map((track) => (
            <option key={track.id} value={track.id}>
              {track.title}
            </option>
          ))}
        </select>
      </label>
      <div>
        <h2 className={panelTitle}>{t("Picked: {n} of {max}", { n: picked.length, max: REEL_MAX_SHOTS })}</h2>
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {shots.map((s) => {
            const at = picked.indexOf(s.fileId);
            return (
              <li key={s.fileId}>
                <button type="button" onClick={() => toggle(s.fileId)} className={"relative block w-full overflow-hidden rounded-app-md " + (at >= 0 ? "ring-2 ring-app-foreground" : "opacity-70 hover:opacity-100")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt="" className="aspect-square w-full object-cover" />
                  {at >= 0 ? <span className="absolute left-1 top-1 rounded-app-pill bg-app-foreground px-2 text-[12px] text-app-bg">{at + 1}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {job ? (
        <Notice tone="info" title={t("Working on it — a Reel takes a few minutes. You can leave the page.")} />
      ) : (
        <button type="button" className={btn + " w-fit"} disabled={pending || !picked.length || price === null} onClick={run}>
          {t("Make a Reel · {price} credits", { price: price ?? "…" })}
        </button>
      )}

      {reels.length ? (
        <div>
          <h2 className={panelTitle}>{t("Reels")}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {reels.map((r) => (
              <li key={r.fileId}>
                <video src={r.url} controls playsInline className="aspect-[9/16] w-full rounded-app-md bg-black object-cover" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
