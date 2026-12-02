/**
 * A real 404 for a stale address inside the site's own sections (/uslugi/<removed service>,
 * /portfolio/<removed case>) — the root loading screen streams every page with 200 otherwise, and
 * a search engine would keep a dead service in its index. Addresses outside those sections (the
 * owner's own pages, /admin, /public, files) pass untouched.
 */
import { NextResponse, type NextRequest } from "next/server";

import { basicAuthChallenge, basicAuthOk } from "@/lib/basic-auth";

import { buildRoutes } from "@/lib/site-core/routes";
import { SiteConfig } from "@/lib/site-core/schema";
import { siteConfig } from "@/site.config";

const routes = buildRoutes(SiteConfig.parse(siteConfig));
const known = new Set(routes.map((r) => r.path));
const sections = new Set(routes.filter((r) => r.kind === "services" || r.kind === "portfolio").map((r) => r.path));
// The old site's addresses (approved in the brief) → 301 to their new pages, so links and search results keep working.
const moved = new Map(SiteConfig.parse(siteConfig).redirects.map((r) => [r.from.replace(/\/+$/, "") || "/", r.to]));

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  // A production copy hosted WITHOUT Apiway (an open-source copy): /admin takes the browser password ADMIN_PASSWORD
  // (lib/saas-admin/access.ts checks it again) and stays closed while it is not set. On Apiway the platform's gate does it.
  if (!process.env.APIWAY_ENV && process.env.NODE_ENV === "production" && (path === "/admin" || path.startsWith("/admin/"))) {
    const password = process.env.ADMIN_PASSWORD;
    if (password && basicAuthOk(request.headers.get("authorization"), process.env.ADMIN_USER || "admin", password)) return NextResponse.next();
    return basicAuthChallenge("Admin", password ? "Sign in to the admin." : "Set ADMIN_PASSWORD to open the admin of a self-hosted copy.");
  }
  if (path === "/admin" || path.startsWith("/admin/")) return NextResponse.next();
  const to = moved.get(path);
  if (to && to !== path && !known.has(path)) return NextResponse.redirect(new URL(to, request.url), 301);
  const parent = path.slice(0, path.lastIndexOf("/")) || "/";
  if (!sections.has(parent) || known.has(path)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/__not-found", request.url), { status: 404, headers: { "x-robots-tag": "noindex" } });
}

export const config = { matcher: ["/((?!_next/|public/|api/|webhooks/).*)"] };
