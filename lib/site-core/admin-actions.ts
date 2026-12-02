"use server";

import { revalidatePath } from "next/cache";

import { requireOwner } from "@/lib/viewer";

import { setRequestStatus, type SiteRequest } from "./requests";

const STATUSES: SiteRequest["status"][] = ["new", "in-work", "done"];

/** The owner moves a request: new → in work → done. */
export async function changeRequestStatus(form: FormData): Promise<void> {
  await requireOwner();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "") as SiteRequest["status"];
  if (!/^\d+$/.test(id) || !STATUSES.includes(status)) return;
  await setRequestStatus(id, status);
  revalidatePath("/admin");
}
