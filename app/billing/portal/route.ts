/** /billing/portal — Stripe's customer portal: card, invoices, switch plan, cancel. */
import { NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { originOf } from "@/lib/app-auth/google";
import { currentUser } from "@/lib/app-auth/session";
import { portalUrl } from "@/lib/app-billing/billing";
import { BILLING_TAB } from "@/lib/app-billing/plans";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = originOf(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(BILLING_TAB)}`);
  try {
    const url = await portalUrl(user, origin);
    return NextResponse.redirect(url ?? `${origin}${BILLING_TAB}&billing=no-customer`, 303);
  } catch (e) {
    await apiway.reportError(e, { path: "/billing/portal" });
    return NextResponse.redirect(`${origin}${BILLING_TAB}&billing=failed`, 303);
  }
}
