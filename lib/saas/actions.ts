"use server";

import { redirect } from "next/navigation";

import { cancelSubscriptionsOf } from "@/lib/app-billing/billing";
import { currentUser, endSession } from "@/lib/app-auth/session";
import { deleteUser } from "@/lib/app-auth/store";

/** Account → Delete: stop charging first, then the account and its sessions go (stores and GDPR require it). */
export async function deleteMyAccount(): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/login");
  // The plan belongs to the account: only its owner leaving ends it — a member leaving changes nothing.
  if (user.role === "owner") await cancelSubscriptionsOf(user.accountId);
  await endSession();
  await deleteUser(user.id);
  redirect("/");
}
