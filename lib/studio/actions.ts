"use server";

/**
 * The photoshoot's buttons. Every action checks who is calling — an action is a public endpoint — and works only
 * with the caller's own account. The shoot is paid in the app owner's Apiway credits: the price is shown first.
 */
import { apiway, ApiwayError } from "@/apiway-kit/sdk";
import { requireUser } from "@/lib/app-auth/session";

import { addJob, itemOf, refreshJob, type StudioJob } from "./store";

export type StartResult = { ok: true; jobId: string; price: number } | { ok: false; error: "no-photo" | "credits" | "limit" | "failed" };

const why = (e: unknown): "credits" | "limit" | "failed" =>
  e instanceof ApiwayError && e.code === "insufficient_credits" ? "credits" : e instanceof ApiwayError && (e.code === "daily_limit" || e.code === "app_ai_limit") ? "limit" : "failed";

export async function photoshootPrice(style: "auto" | "white", shots: number): Promise<number> {
  await requireUser("/app/photoshoot");
  return (await apiway.ai.photoshoot.price({ style, shots })).price;
}

export async function startPhotoshoot(fileId: string, style: "auto" | "white", shots: number): Promise<StartResult> {
  const user = await requireUser("/app/photoshoot");
  if (!(await itemOf(user.accountId, fileId))) return { ok: false, error: "no-photo" };
  try {
    const r = await apiway.ai.photoshoot.start({ fileId, style: style === "white" ? "white" : "auto", shots, label: "photoshoot" });
    await addJob(user.accountId, { jobId: r.jobId, kind: "photoshoot", price: r.price });
    return { ok: true, jobId: r.jobId, price: r.price };
  } catch (e) {
    if (why(e) === "failed") await apiway.reportError(e, { path: "startPhotoshoot" });
    return { ok: false, error: why(e) };
  }
}

/** Polled by the page while a job runs (photoshoot or Reel). */
export async function jobStatus(jobId: string): Promise<StudioJob | null> {
  const user = await requireUser("/app");
  return refreshJob(user.accountId, jobId).catch(() => null);
}
