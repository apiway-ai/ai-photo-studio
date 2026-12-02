/**
 * The customer's studio: their product photos, the shots of their photoshoots and their Reels. The files are kept by
 * Apiway for good (`apiway.files`) — their links never expire; this table says which account owns which file.
 * Every function takes the ACCOUNT id (`user.accountId`). Server only.
 */
import { apiway } from "@/apiway-kit/sdk";
import { one, query } from "@/lib/db";

export type StudioKind = "photo" | "shot" | "reel";
export type StudioItem = { fileId: string; kind: StudioKind; url: string; jobId: string | null; createdAt: string };
export type StudioJob = { jobId: string; kind: "photoshoot" | "reel"; status: "running" | "done" | "failed"; price: number; error: string | null; createdAt: string };

type ItemRow = { file_id: string; kind: StudioKind; url: string; job_id: string | null; created_at: string | Date };
type JobRow = { job_id: string; kind: StudioJob["kind"]; status: StudioJob["status"]; price: number; error: string | null; created_at: string | Date };

const item = (r: ItemRow): StudioItem => ({ fileId: r.file_id, kind: r.kind, url: r.url, jobId: r.job_id, createdAt: new Date(r.created_at).toISOString() });
const job = (r: JobRow): StudioJob => ({ jobId: r.job_id, kind: r.kind, status: r.status, price: Number(r.price), error: r.error, createdAt: new Date(r.created_at).toISOString() });

export async function itemsOf(accountId: string, kinds: StudioKind[], limit = 120): Promise<StudioItem[]> {
  return (await query<ItemRow>("select * from studio_items where account_id = $1 and kind = any($2) order by created_at desc limit $3", [accountId, kinds, limit])).map(item);
}

export async function itemOf(accountId: string, fileId: string): Promise<StudioItem | null> {
  const r = await one<ItemRow>("select * from studio_items where account_id = $1 and file_id = $2", [accountId, fileId]);
  return r ? item(r) : null;
}

export async function addItem(accountId: string, it: { fileId: string; kind: StudioKind; url: string; jobId?: string | null }): Promise<void> {
  await query("insert into studio_items (file_id, account_id, kind, url, job_id) values ($1, $2, $3, $4, $5) on conflict (file_id) do nothing", [
    it.fileId,
    accountId,
    it.kind,
    it.url,
    it.jobId ?? null,
  ]);
}

export async function addJob(accountId: string, j: { jobId: string; kind: StudioJob["kind"]; price: number }): Promise<void> {
  await query("insert into studio_jobs (job_id, account_id, kind, price) values ($1, $2, $3, $4) on conflict (job_id) do nothing", [j.jobId, accountId, j.kind, j.price]);
}

export async function jobsOf(accountId: string, kind: StudioJob["kind"], limit = 20): Promise<StudioJob[]> {
  return (await query<JobRow>("select * from studio_jobs where account_id = $1 and kind = $2 order by created_at desc limit $3", [accountId, kind, limit])).map(job);
}

/**
 * The job as Apiway sees it now: when it is done its files join the account's studio (once). A job of another
 * account reads as missing.
 */
export async function refreshJob(accountId: string, jobId: string): Promise<StudioJob | null> {
  const row = await one<JobRow>("select * from studio_jobs where account_id = $1 and job_id = $2", [accountId, jobId]);
  if (!row) return null;
  if (row.status !== "running") return job(row);
  const now = await apiway.jobs.get(jobId);
  if (now.status === "running") return job(row);
  for (const f of now.files) await addItem(accountId, { fileId: f.id, kind: now.kind === "reel" ? "reel" : "shot", url: f.url, jobId });
  await query("update studio_jobs set status = $3, price = $4, error = $5 where account_id = $1 and job_id = $2", [accountId, jobId, now.status, Math.round(now.price), now.error]);
  return { ...job(row), status: now.status, price: Math.round(now.price), error: now.error };
}
