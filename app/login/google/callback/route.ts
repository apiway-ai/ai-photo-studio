/**
 * /login/google/callback — Google sends the person back here. A verified Google email signs in to the
 * account with that email (linking Google to it), or creates one.
 */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { exchangeCode, originOf } from "@/lib/app-auth/google";
import { safeNext } from "@/lib/app-auth/rules";
import { startSession } from "@/lib/app-auth/session";
import { announceSignUp } from "@/lib/app-auth/signup";
import { upsertVerifiedUser, userByGoogle } from "@/lib/app-auth/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = originOf(request);
  const jar = await cookies();
  const raw = jar.get("app_oauth")?.value;
  jar.delete({ name: "app_oauth", path: "/login/google" });
  const fail = (why = "google") => NextResponse.redirect(`${origin}/login?error=${why}`);
  let saved: { state?: string; verifier?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    return fail();
  }
  const code = url.searchParams.get("code");
  if (!code || !saved.state || !saved.verifier || url.searchParams.get("state") !== saved.state) return fail();
  const profile = await exchangeCode(origin, code, saved.verifier).catch(() => null);
  if (!profile) return fail();
  const known = await userByGoogle(profile.sub);
  const made = known ? null : await upsertVerifiedUser(profile.email, { name: profile.name, googleSub: profile.sub });
  const user = known ?? made!;
  if (made?.created) void announceSignUp(made, false);
  if (user.blocked) return fail("blocked");
  await startSession(user.id, "google");
  return NextResponse.redirect(`${origin}${safeNext(saved.next)}`);
}
