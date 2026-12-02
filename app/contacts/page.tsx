import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Platforms } from "@/components/site-core/bits";
import { SiteFrame } from "@/components/site-core/Frame";
import { Lead } from "@/components/site-core/Lead";
import { metadataFor } from "@/lib/site-core/metadata";
import { pageCtx } from "@/lib/saas/product";
import { t } from "@/lib/saas/site-t";

export async function generateMetadata(): Promise<Metadata> {
  const ctx = pageCtx("contacts");
  return ctx ? metadataFor(ctx.page) : { robots: { index: false } };
}

/**
 * Contacts — the ONE place of the product's site with a form: the support email and a question. Linked from the
 * footer only; every other button of the site leads to sign-up. The form is the site core's (its requests land in
 * the admin and with the owner); the «news and offers» tick is separate, pre-set and can be unticked (the
 * owner's decision, 2026-10-01).
 */
export default function ContactsPage() {
  const ctx = pageCtx("contacts");
  if (!ctx) notFound();
  const email = ctx.config.business.email;
  return (
    <SiteFrame ctx={ctx}>
      <section className="s-wrap pb-[var(--s-space)] pt-8 md:pt-12 lg:pb-[var(--s-space-lg)]">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <div className="grid content-start gap-6">
            <h1 className="s-h1">{t("Contacts")}</h1>
            <p className="s-lead max-w-[44ch]">{t("A question about the service, the payment or your account — write to us, we answer within a working day.")}</p>
            {email ? (
              <div>
                <p className="text-[14px] s-muted">{t("Support email")}</p>
                <a href={`mailto:${email}`} className="s-link break-words text-[clamp(20px,2.4vw,26px)] font-semibold">
                  {email}
                </a>
              </div>
            ) : null}
            <Platforms ctx={ctx} messengers round slot="contacts" />
          </div>
          <div className="s-card p-6 md:p-9">
            <h2 className="s-h3 mb-5">{t("Ask a question")}</h2>
            <Lead ctx={ctx} formId="lead" submit={t("Send the question")} />
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
