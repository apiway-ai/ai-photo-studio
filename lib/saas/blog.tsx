/** The blog's page context (the site's frame with a «Blog» crumb) and an article's body. Server only. */
import type { ReactNode } from "react";

import { blog, type BlogPost } from "@/blog.config";
import { ctxFor, type Ctx } from "@/components/site-core/bits";
import { buildRoutes } from "@/lib/site-core/routes";
import { site } from "@/lib/site-core/site";
import { t } from "@/lib/saas/t";

export const posts = (): BlogPost[] => [...blog.posts].sort((a, b) => b.date.localeCompare(a.date));

export function blogCtx(post?: BlogPost): Ctx {
  const home = buildRoutes(site().config)[0];
  const crumbs = [{ name: home.name, path: "/" }, { name: t("Blog"), path: "/blog" }, ...(post ? [{ name: post.title, path: `/blog/${post.slug}` }] : [])];
  return ctxFor({ ...home, key: post ? `blog:${post.slug}` : "blog", path: crumbs.at(-1)!.path, name: crumbs.at(-1)!.name, crumbs });
}

export function Body({ ctx, text }: { ctx: Ctx; text: string }): ReactNode {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => (p.startsWith("## ") ? <h2 key={i} className="s-h3 mt-4">{ctx.ty(p.slice(3))}</h2> : <p key={i}>{ctx.ty(p)}</p>));
}
