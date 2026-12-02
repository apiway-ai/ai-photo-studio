import { consentDoc } from "@/lib/site-core/legal";
import { pathOf } from "@/lib/site-core/routes";

import type { Ctx } from "./bits";
import { LeadForm, type LeadFormText } from "./LeadForm";

/** The form with its words in the site's language (a server wrapper around the client form). */
export function Lead({ ctx, formId, compact = false, submit }: { ctx: Ctx; formId: string; compact?: boolean; submit?: string }) {
  const { t, config } = ctx;
  const doc = consentDoc(config);
  const text: LeadFormText = {
    labels: { name: t("Name"), phone: t("Phone"), email: t("Email"), message: t("Your question") },
    submit: ctx.ty(submit || config.leads.cta || t("Send a request")),
    consent: doc.id === "consent" ? t("I agree to the processing of my personal data") + ":" : t("I agree to the processing of my personal data under the privacy policy") + ":",
    consentDoc: { title: doc.title, href: pathOf(config, `legal:${doc.id}`) ?? "/" },
    marketing: t("I agree to receive news and offers"),
    results: {
      sent: t("Thank you! We will get back to you soon."),
      "invalid-name": t("Fill in the name."),
      "invalid-phone": t("Check the phone number — it looks incomplete."),
      "invalid-email": t("Check the email — this address cannot receive mail."),
      "invalid-contact": t("Leave a phone or an email so we can answer."),
      consent: t("Please tick the consent box."),
      limit: t("Too many requests — try again in a few minutes."),
      error: t("Something went wrong — call us instead."),
    },
  };
  return <LeadForm formId={formId} fields={config.leads.fields} text={text} page={ctx.page.path} compact={compact} />;
}
