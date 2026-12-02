import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";

import { ToastProvider } from "@/apiway-kit/design-system";
import { fontStack, fontStacks } from "@/lib/site-core/fonts";
import { bcp47 } from "@/lib/site-core/locale";
import { site, siteUrl } from "@/lib/site-core/site";
import { originOf } from "@/lib/site-core/slots";
import { themeCss } from "@/lib/site-core/theme";
import { PreviewBridge } from "@/components/site-core/PreviewBridge";
import { tweaksCss } from "@/lib/site-core/tweaks";

import "./globals.css";
import "@/components/site-core/site.css";

/* The owner's side (/admin) is drawn with the Apiway kit and its font; the site uses the passport's. */
const martian = localFont({ src: "../apiway-kit/design-system/fonts/martian-grotesk.woff2", variable: "--font-martian", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { config } = site();
  return { metadataBase: new URL(siteUrl()), title: config.business.name, applicationName: config.business.name };
}

export function generateViewport(): Viewport {
  const { passport } = site();
  return { width: "device-width", initialScale: 1, themeColor: passport.colors.light.bg };
}

// Pages read the request (host → noindex, the preview slot) — nothing is prerendered at build time.
export const dynamic = "force-dynamic";

/**
 * The preview talks to Apiway (lib/site-core/slots.ts): the PREVIEW only (never the published site), to
 * Apiway's own origin. The visual editor on top of that only when the viewer is the app's owner — the gate
 * signs the viewer in and passes who it is.
 */
/**
 * The owner's visit: the gate session (HttpOnly, never handed to the page) is exchanged, server to server,
 * for a short scoped token that can only add edits to this app — the preview opened on its own uses it.
 */
async function editsToken(host: string | null): Promise<string | null> {
  const api = process.env.APIWAY_API_URL?.replace(/\/+$/, "");
  const session = (await cookies()).get("apiway_app_session")?.value;
  if (!api || !session || !host) return null;
  const res = await fetch(`${api}/api/code-apps/preview-edits/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session, host }),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  }).catch(() => null);
  const j = res?.ok ? ((await res.json().catch(() => null)) as { token?: string } | null) : null;
  return j?.token ?? null;
}

async function previewBridge(): Promise<{ origin: string; editor: boolean; editsToken: string | null; appUrl: string | null } | null> {
  if (process.env.APIWAY_SLOT !== "preview") return null;
  const origin = originOf(process.env.APIWAY_HOME_URL);
  if (!origin) return null;
  const owner = process.env.APIWAY_OWNER_ID;
  const h = await headers();
  const viewer = h.get("x-apiway-user-id");
  const editor = !!owner && viewer === owner;
  const token = editor ? await editsToken(h.get("x-forwarded-host") ?? h.get("host")) : null;
  // The app's page in App Factory — «Edit page» in the owner's own preview tab leads there.
  return { origin, editor, editsToken: token, appUrl: editor ? process.env.APIWAY_APP_SETTINGS_URL ?? null : null };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { config, passport, loc } = site();
  const bridge = await previewBridge();
  const tweaks = tweaksCss(config.tweaks);
  const level = (l: "h1" | "h2" | "h3") => (passport.fonts[l] ? { [l]: fontStack(passport.fonts[l].family, loc.lang).css } : {});
  const css = themeCss(passport, { heading: fontStack(passport.fonts.heading.family, loc.lang).css, body: fontStack(passport.fonts.body.family, loc.lang).css, ...level("h1"), ...level("h2"), ...level("h3") });
  return (
    // suppressHydrationWarning: browser extensions write attributes on <html> / <body> before the page comes alive.
    <html lang={bcp47(loc)} className={martian.variable} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body suppressHydrationWarning>
        <ToastProvider>{children}</ToastProvider>
        {/* The owner's hand-made changes (visual editor) over the design; the editor redraws this sheet live from data-tweaks. */}
        {tweaks || bridge?.editor ? (
          <style id="site-tweaks" data-tweaks={bridge?.editor ? JSON.stringify(config.tweaks) : undefined} data-fonts={bridge?.editor ? JSON.stringify(fontStacks(loc.lang)) : undefined} dangerouslySetInnerHTML={{ __html: tweaks }} />
        ) : null}
        {bridge ? <PreviewBridge origin={bridge.origin} editor={bridge.editor} editsToken={bridge.editsToken} appUrl={bridge.appUrl} /> : null}
      </body>
    </html>
  );
}
