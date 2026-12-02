import { ctxFor, Section } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { siteNav } from "@/lib/site-core/nav";
import { buildRoutes } from "@/lib/site-core/routes";
import { site } from "@/lib/site-core/site";

export const metadata = { robots: { index: false } };

/** An address the site does not have: the frame, one line and the way back. */
export default function NotFound() {
  const { config } = site();
  const home = buildRoutes(config)[0];
  const ctx = ctxFor({ ...home, key: "404", sections: [] });
  return (
    <SiteFrame ctx={ctx}>
      <Section>
        <h1 className="s-h1">{ctx.t("Page not found")}</h1>
        <p className="s-lead mt-4">{ctx.t("It may have moved. Here is what the site has:")}</p>
        <ul className="mt-8 flex flex-wrap gap-3">
          {[{ name: ctx.t("Home"), path: "/" }, ...siteNav(config).items].map((m) => (
            <li key={m.path}>
              <a href={m.path} className="s-btn s-btn-ghost">
                {ctx.ty(m.name)}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </SiteFrame>
  );
}
