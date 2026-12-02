/**
 * «Before launch» — what is left before the service can take real customers, each line with a plain status
 * and the one place to go. Read from what the app already knows; nothing is asked of the owner here.
 */
import { appUrl, publishedUrl } from "@/lib/app-url";
import { allSubscriptions, billingMode } from "@/lib/app-billing/billing";
import { BILLING_TAB } from "@/lib/app-billing/plans";
import type { StripeReport } from "@/lib/app-billing/setup";
import { stripeSettings } from "@/lib/app-billing/stripe";

import { landingState } from "./landing";
import { t } from "./t";

export type LaunchStep = {
  key: string;
  /** done — nothing to do; todo — the owner's move; check — cannot be seen from here, look where the link leads. */
  state: "done" | "todo" | "check";
  title: string;
  text: string;
  link?: { href: string; label: string; external?: boolean };
};

/** A page of the owner's Apiway (the app's settings there, Email Marketing) — none on a laptop. */
function apiwayLink(path?: string): string | null {
  const settings = process.env.APIWAY_APP_SETTINGS_URL?.trim();
  if (!path) return settings || null;
  const home = process.env.APIWAY_HOME_URL?.trim();
  try {
    return home ? new URL(path, home).toString() : null;
  } catch {
    return null;
  }
}

export async function launchSteps(): Promise<LaunchStep[]> {
  const [mode, settings, subs] = [await billingMode(), await stripeSettings(), await allSubscriptions()];
  const report = settings.report as StripeReport | null;
  const paid = subs.filter((s) => s.source === "stripe");
  const cancelled = paid.some((s) => s.canceledAt || s.cancelAtPeriodEnd);
  const live = mode.configured && !mode.test && mode.allowLive;
  const domain = (process.env.APIWAY_APP_DOMAIN ?? "").trim();
  const address = (publishedUrl() || appUrl()).replace(/^https?:\/\//, "");
  const landing = landingState();
  const plansPage = { href: "/admin/plans", label: t("Open «Plans»") };
  const inApiway = apiwayLink();
  const mail = apiwayLink("/app/email");

  return [
    {
      key: "stripe",
      state: mode.configured ? "done" : "todo",
      title: t("Payments are connected"),
      text: !mode.configured
        ? t("Stripe is not connected — customers cannot pay yet. It takes one key and five minutes.")
        : mode.test
          ? t("Stripe is connected in test mode: payments are tried with a test card, no money is charged.")
          : live
            ? t("Stripe takes real payments — the money goes to your Stripe account.")
            : t("A live key is in, but real payments are still off — turn them on when you are ready."),
      link: plansPage,
    },
    {
      key: "notifications",
      state: !mode.configured ? "todo" : report?.webhook.ok ? "done" : report?.webhook.why === "local" ? "check" : "todo",
      title: t("Stripe tells the app about payments"),
      text: !mode.configured
        ? t("Set up by itself when Stripe is connected.")
        : report?.webhook.ok
          ? t("A customer pays — the plan turns on by itself.")
          : report?.webhook.why === "local"
            ? t("The app runs on a computer now, Stripe cannot reach it. It is set up by itself once the app is on its address.")
            : t("Something is off — press «Check and repair» on the Plans page."),
      link: plansPage,
    },
    {
      key: "test-payment",
      state: paid.length ? "done" : "todo",
      title: t("A test payment went through and the plan turned on"),
      text: paid.length
        ? t("A customer paid and got the plan — the whole path works.")
        : t("Sign up as a customer, choose a plan and pay with the test card 4242 4242 4242 4242 (any future date, any CVC)."),
      link: mode.configured ? { href: BILLING_TAB, label: t("Check a payment") } : plansPage,
    },
    {
      key: "cancel",
      state: cancelled ? "done" : "todo",
      title: t("Cancelling works"),
      text: cancelled ? t("A subscription was cancelled and the app saw it.") : t("After the test payment cancel the plan as that customer — the access must end with the paid period."),
      link: mode.configured ? { href: BILLING_TAB, label: t("Open the cabinet") } : undefined,
    },
    {
      key: "landing",
      state: landing.ready ? "done" : "todo",
      title: t("The landing is ready to be shown"),
      text: landing.ready ? t("Your own texts are in, nothing blocks publishing.") : t("Left to fix before publishing: {n} — the list is on the Landing page.", { n: landing.blocking.length }),
      link: { href: "/admin/landing", label: t("Open «Landing»") },
    },
    {
      key: "domain",
      state: domain ? "done" : "todo",
      title: t("Your own domain"),
      text: domain ? t("The service opens at {domain}.", { domain }) : address ? t("Now the service lives at {address}. Your own domain is connected in Apiway.", { address }) : t("Your own domain is connected in Apiway, after the app is published."),
      link: !domain && inApiway ? { href: inApiway, label: t("Open in Apiway"), external: true } : undefined,
    },
    {
      // ponytail: the app cannot see whether the owner's sending address exists — Apiway's SDK has no such question yet.
      key: "sender",
      state: "check",
      title: t("The address your letters come from"),
      text: t("Sign-in codes and invitations go out through Apiway, from your sending address. If you have never opened Email Marketing in Apiway, open it once — the address is made by itself."),
      link: mail ? { href: mail, label: t("Open Email Marketing"), external: true } : undefined,
    },
  ];
}
