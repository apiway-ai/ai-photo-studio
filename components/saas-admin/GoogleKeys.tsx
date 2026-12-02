"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { btnCard, btnRow, card, ConfirmDialog, dialogLabel, input, panelTitle, StatusPill, useToast } from "@/apiway-kit/design-system";
import { connectGoogle, disconnectGoogle } from "@/lib/saas-admin/actions";
import type { GoogleKeysState } from "@/lib/saas-admin/google-keys";
import { t } from "@/lib/saas-admin/t";

const PROBLEM: Record<string, string> = {
  empty: "Paste both values first.",
  "id-shape": "This does not look like a Client ID. It ends with .apps.googleusercontent.com — copy it whole.",
  rejected: "Google did not accept this pair. Copy the Client ID and the Client secret again — whole, from the same client.",
  network: "Could not reach Google — check the internet and try again.",
  managed: "The keys of this app are set by its builder and cannot be replaced here.",
};

const out = { target: "_blank", rel: "noopener noreferrer" } as const;

function CopyLine({ value }: { value: string }) {
  const toast = useToast();
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-2">
      <code className="app-data min-w-0 rounded-app-lg bg-app-plane px-2.5 py-1.5 text-[12px] [overflow-wrap:anywhere]">{value}</code>
      <button type="button" className={btnRow} onClick={() => void navigator.clipboard.writeText(value).then(() => toast(t("Copied")))}>
        {t("Copy")}
      </button>
    </span>
  );
}

/**
 * «Continue with Google» on the sign-in page, with the owner's own Google keys: the steps and the two fields are
 * right here. The pair is checked with Google at once; the secret is kept on the server and never shown again —
 * only its last 4 characters. No keys — no button; customers still sign in with a code or a password.
 */
export function GoogleKeys({ state, redirects }: { state: GoogleKeysState; redirects: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const showForm = !state.managed && (!state.on || replacing);

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await connectGoogle(clientId, secret);
      if (!r.ok) return setError(t(PROBLEM[r.problem] ?? PROBLEM.network));
      setClientId("");
      setSecret("");
      setReplacing(false);
      toast(t("Google sign-in is on."));
      router.refresh();
    });

  const steps: { text: string; link?: { href: string; label: string }; copy?: string[] }[] = [
    { text: t("Open Google Cloud and create a project — any name will do."), link: { href: "https://console.cloud.google.com/projectcreate", label: t("Open Google Cloud") } },
    { text: t("Open «Google Auth Platform → Branding»: type the service's name and your email, choose «External» and finish the form."), link: { href: "https://console.cloud.google.com/auth/branding", label: t("Open «Branding»") } },
    { text: t("Open «Audience» and press «Publish app» — otherwise only you will be able to sign in."), link: { href: "https://console.cloud.google.com/auth/audience", label: t("Open «Audience»") } },
    { text: t("Open «Clients», press «Create client» and choose «Web application»."), link: { href: "https://console.cloud.google.com/auth/clients", label: t("Open «Clients»") } },
    { text: redirects.length > 1 ? t("Under «Authorized redirect URIs» press «Add URI» and paste these addresses, one per line:") : t("Under «Authorized redirect URIs» press «Add URI» and paste this address:"), copy: redirects },
    { text: t("Press «Create». Copy «Client ID» and «Client secret» into the fields below and press «Turn on».") },
  ];

  return (
    <section className={card + " grid gap-4"}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className={panelTitle}>{t("Sign-in with Google")}</h2>
        <StatusPill tone={state.on ? "ok" : "neutral"} size="row">{state.on ? t("On") : t("Off")}</StatusPill>
      </div>
      <p className="max-w-[720px] text-pretty text-[13px] text-app-ink-muted">
        {state.on
          ? t("Customers see «Continue with Google» on the sign-in page. A code to the email and a password work as well — always.")
          : t("Customers already sign in with a code to their email or a password — nothing to set up. Add the «Continue with Google» button if you want it: Google asks every service for its own keys, it takes about ten minutes.")}
      </p>

      {state.on ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-app-xl border border-app-edge px-3 py-2.5 text-[13px]">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {t("Client ID")}: {state.clientId}
            <span className="text-app-ink-muted"> · {t("the secret ends with {tail}", { tail: state.secretTail })}</span>
          </span>
          {state.managed ? (
            <span className="text-app-ink-muted">{t("Set by the builder of the app")}</span>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <button type="button" className={btnRow} onClick={() => setReplacing((v) => !v)}>{replacing ? t("Cancel") : t("Replace the keys")}</button>
              <button type="button" className={btnRow} onClick={() => setConfirmOff(true)}>{t("Turn off")}</button>
            </span>
          )}
        </div>
      ) : null}

      {showForm ? (
        <>
          <div>
            <h3 className="mb-2 text-[13px] font-medium text-app-foreground">{t("How to get the keys")}</h3>
            <ol className="grid gap-2.5">
              {steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2.5 text-[13px]">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-app-plane text-[11px] font-medium text-app-ink-muted" aria-hidden="true">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="text-pretty text-app-foreground">{s.text}</span>
                    {s.link ? (
                      <>
                        {" "}
                        <a href={s.link.href} {...out} className="whitespace-nowrap underline underline-offset-2 hover:no-underline">{s.link.label}</a>
                      </>
                    ) : null}
                    {s.copy?.map((v) => <CopyLine key={v} value={v} />)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <form
            className="grid max-w-[720px] gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div>
              <label className={dialogLabel} htmlFor="google-id">{t("Client ID")}</label>
              <input id="google-id" value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="off" spellCheck={false} placeholder="…apps.googleusercontent.com" className={input + " max-sm:text-[16px]" + (error ? " border-app-danger-soft" : "")} />
            </div>
            <div>
              <label className={dialogLabel} htmlFor="google-secret">{t("Client secret")}</label>
              <input id="google-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" spellCheck={false} className={input + " max-sm:text-[16px]" + (error ? " border-app-danger-soft" : "")} />
            </div>
            {error ? <p role="alert" className="text-pretty text-[13px] text-app-danger-ink sm:col-span-2">{error}</p> : null}
            <div className="sm:col-span-2">
              <button type="submit" className={btnCard} disabled={pending}>{pending ? t("Checking with Google…") : t("Turn on")}</button>
            </div>
          </form>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmOff}
        title={t("Turn off sign-in with Google?")}
        description={t("The button disappears from the sign-in page. Customers who came with Google sign in with a code to the same email — their accounts stay.")}
        confirmLabel={t("Turn off")}
        cancelLabel={t("Cancel")}
        onClose={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          start(async () => {
            await disconnectGoogle();
            router.refresh();
          });
        }}
      />
    </section>
  );
}
