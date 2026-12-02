"use server";

/** The Reel's buttons — the caller's own account only, paid in the app owner's credits (the price is shown first). */
import { apiway, ApiwayError } from "@/apiway-kit/sdk";
import { requireUser } from "@/lib/app-auth/session";

import type { StartResult } from "./actions";
import { REEL_MAX_SHOTS } from "./reel";
import { addJob, itemOf } from "./store";

export async function reelPrice(shots: number): Promise<number> {
  await requireUser("/app/reel");
  return (await apiway.ai.reel.price(Math.min(Math.max(shots, 1), REEL_MAX_SHOTS))).price;
}

export async function startReel(fileIds: string[], musicTrack?: string): Promise<StartResult> {
  const user = await requireUser("/app/reel");
  const ids = fileIds.slice(0, REEL_MAX_SHOTS);
  const mine = await Promise.all(ids.map((id) => itemOf(user.accountId, id)));
  if (!ids.length || mine.some((i) => !i || i.kind === "reel")) return { ok: false, error: "no-photo" };
  try {
    const r = await apiway.ai.reel.start({ fileIds: ids, label: "reel", ...(musicTrack ? { musicTrack } : {}) });
    await addJob(user.accountId, { jobId: r.jobId, kind: "reel", price: r.price });
    return { ok: true, jobId: r.jobId, price: r.price };
  } catch (e) {
    const code = e instanceof ApiwayError ? e.code : "";
    if (code === "insufficient_credits") return { ok: false, error: "credits" };
    if (code === "daily_limit" || code === "app_ai_limit") return { ok: false, error: "limit" };
    await apiway.reportError(e, { path: "startReel" });
    return { ok: false, error: "failed" };
  }
}
