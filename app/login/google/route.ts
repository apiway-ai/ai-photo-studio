/** /login/google — off to Google's account picker, with a state + PKCE cookie for the way back. */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { authorizeUrl, googleConfigured, newPkce, originOf } from "@/lib/app-auth/google";
import { safeNext } from "@/lib/app-auth/rules";
import { authSettings } from "@/lib/app-auth/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = originOf(request);
  if (!(await googleConfigured()) || !(await authSettings()).google) return NextResponse.redirect(`${origin}/login?error=google`);
  const { state, verifier, challenge } = newPkce();
  (await cookies()).set("app_oauth", JSON.stringify({ state, verifier, next: safeNext(new URL(request.url).searchParams.get("next")) }), {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/login/google",
    maxAge: 600,
  });
  return NextResponse.redirect(await authorizeUrl(origin, state, challenge));
}
