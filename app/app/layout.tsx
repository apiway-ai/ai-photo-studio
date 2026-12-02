import type { Metadata } from "next";
import type { ReactNode } from "react";

import { requireUser } from "@/lib/app-auth/session";
// How much of each plan limit an account uses — the product registers its counters there (see the file).
import "@/lib/saas/usage";

export const metadata: Metadata = { robots: { index: false } };

/**
 * The customer cabinet. The sign-in gate lives HERE, in the layout — never in middleware / proxy.ts
 * (docs/modules/app-auth.md). Server actions of the cabinet check again: `await requireUser()`.
 */
export default async function CabinetLayout({ children }: { children: ReactNode }) {
  await requireUser("/app");
  return children;
}
