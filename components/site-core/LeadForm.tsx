"use client";

/**
 * The request form (rule 2): up to four fields from the config (name, phone, email, an optional
 * message), phone OR email is enough; the consent tick — ticked by default, still required — with a
 * link to the consent document; a separate newsletter tick, ticked by default (owner, 2026-10-01); a hidden honeypot. A plain HTML post (works without JavaScript) to
 * /public/site/lead, which redirects back with ?lead=<result>. With JavaScript the form also carries
 * where the visitor came from — the first page and UTM tags of the visit, kept for the session.
 */
import { useEffect, useRef, useState } from "react";

import { slotAttrs } from "@/lib/site-core/slots";

type Field = "name" | "phone" | "email" | "message";

export type LeadFormText = {
  labels: Record<Field, string>;
  submit: string;
  consent: string;
  consentDoc: { title: string; href: string };
  marketing: string;
  results: Record<string, string>;
};

const SOURCE_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "yclid", "gclid"];

function visitSource(): Record<string, string> {
  try {
    const saved = sessionStorage.getItem("site_source");
    if (saved) return JSON.parse(saved) as Record<string, string>;
    const q = new URLSearchParams(location.search);
    const src: Record<string, string> = { landing: location.pathname };
    for (const k of SOURCE_KEYS) if (q.get(k)) src[k] = q.get(k)!.slice(0, 300);
    if (document.referrer && !document.referrer.startsWith(location.origin)) src.referrer = document.referrer.slice(0, 300);
    sessionStorage.setItem("site_source", JSON.stringify(src));
    return src;
  } catch {
    return {};
  }
}

export function LeadForm({ formId, fields, text, page, compact = false }: { formId: string; fields: Field[]; text: LeadFormText; page: string; compact?: boolean }) {
  const [source, setSource] = useState<Record<string, string>>({});
  const [result, setResult] = useState<string | null>(null);
  // One press, one request: the button waits for the page the server sends back.
  const [sending, setSending] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // «Back» brings the page from the browser's cache with the button still waiting: free it.
    const back = (e: PageTransitionEvent) => e.persisted && setSending(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  useEffect(() => {
    setSource(visitSource());
    const q = new URLSearchParams(location.search);
    if (q.get("form") === formId && q.get("lead")) {
      setResult(q.get("lead"));
      box.current?.scrollIntoView({ block: "center" });
    }
  }, [formId]);

  const sent = result === "sent";
  // Two columns of single fields: the last one of an odd run spans both (an e-mail alone in half a row looked torn).
  const singles = fields.filter((f) => f !== "message");
  const alone = (f: Field) => singles.length % 2 === 1 && singles[singles.length - 1] === f;
  return (
    <div ref={box} id={formId} className="scroll-mt-24">
      {sent ? (
        <p role="status" className="s-card p-6 text-[18px]">
          {text.results.sent}
        </p>
      ) : (
        <form method="post" action="/public/site/lead" onSubmit={() => setSending(true)} className={compact ? "grid gap-3" : "grid gap-4"}>
          <input type="hidden" name="form" value={formId} />
          <input type="hidden" name="page" value={page} />
          {Object.entries(source).map(([k, v]) => (
            <input key={k} type="hidden" name={`src_${k}`} value={v} />
          ))}
          {/* bots fill it, people never see it — hidden by an inline style so it stays hidden without CSS */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, opacity: 0 }} />
          {/* The fields are a block of the visual editor (moved, sized, put in columns by hand) and each field a card of
              the list `leads.fields` (dragged to another place). A single field left alone in a row takes the whole row. */}
          <div className={compact ? "grid gap-3" : "grid gap-4 md:grid-cols-2"} {...slotAttrs("leads.form", "block")}>
            {fields.map((f, i) =>
              f === "message" ? (
                <label key={f} className="grid content-start gap-1.5 md:col-span-2" {...slotAttrs(`leads.fields.${i}`, "item")}>
                  <span className="text-[14px] s-muted">{text.labels.message}</span>
                  <textarea name="message" rows={3} maxLength={2000} className="s-input" />
                </label>
              ) : (
                <label key={f} className={"grid content-start gap-1.5" + (alone(f) ? " md:col-span-2" : "")} {...slotAttrs(`leads.fields.${i}`, "item")}>
                  <span className="text-[14px] s-muted">{text.labels[f]}</span>
                  <input
                    name={f}
                    // With both phone and email on the form, either one will do (the server checks one is there).
                    required={f === "name" || !(fields.includes("phone") && fields.includes("email"))}
                    className="s-input"
                    type={f === "phone" ? "tel" : f === "email" ? "email" : "text"}
                    inputMode={f === "phone" ? "tel" : f === "email" ? "email" : undefined}
                    autoComplete={f === "phone" ? "tel" : f === "email" ? "email" : "name"}
                    maxLength={200}
                    // A phone is digits, spaces, brackets, dots, dashes and a leading plus — checked before sending.
                    pattern={f === "phone" ? "[+0-9\\(\\)\\s.\\-]{6,24}" : undefined}
                    aria-invalid={result === `invalid-${f}` || (result === "invalid-contact" && f !== "name") || undefined}
                  />
                </label>
              ),
            )}
          </div>
          {/* The consent tick is the law's (isRequiredSlot): the editor moves it, never hides or deletes it. */}
          <label className="flex items-start gap-3 text-[14px] leading-snug s-muted" {...slotAttrs("leads.consent", "box")}>
            <input type="checkbox" name="consent" required defaultChecked className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--s-primary)]" />
            <span>
              {text.consent}{" "}
              <a href={text.consentDoc.href} target="_blank" rel="noopener" className="s-link">
                {text.consentDoc.title}
              </a>
            </span>
          </label>
          {fields.includes("email") ? (
            <label className="flex items-start gap-3 text-[14px] leading-snug s-muted" {...slotAttrs("leads.marketing", "box")}>
              <input type="checkbox" name="marketing" defaultChecked className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--s-primary)]" />
              <span>{text.marketing}</span>
            </label>
          ) : null}
          {result && !sent ? (
            <p role="alert" className="text-[15px] font-medium text-[var(--s-accent)]">
              {text.results[result] ?? text.results.error}
            </p>
          ) : null}
          <div>
            <button type="submit" disabled={sending} aria-busy={sending || undefined} className="s-btn w-full md:w-auto disabled:opacity-60" {...slotAttrs("leads.submit", "box")}>
              {text.submit}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
