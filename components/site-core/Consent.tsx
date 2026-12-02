"use client";

/**
 * The cookie banner — drawn only when analytics is configured. No counter loads before "Allow"
 * (GDPR, and the 152-ФЗ view of Metrika as personal data); the choice is remembered in this browser.
 */
import { useEffect, useState } from "react";

const KEY = "site_cookie_choice";
// The footer's "Cookies" link asks the banner to open again: consent is withdrawn as easily as it was given.
const REOPEN = "site:cookie-settings";

export function CookieSettingsLink({ label }: { label: string }) {
  return (
    <button type="button" className="s-footer-link" onClick={() => window.dispatchEvent(new Event(REOPEN))}>
      {label}
    </button>
  );
}

function load(metrika?: string, ga?: string) {
  if (metrika && /^\d+$/.test(metrika)) {
    const w = window as unknown as { ym?: (...a: unknown[]) => void } & Record<string, unknown>;
    w.ym = w.ym || function (...a: unknown[]) {
      ((w.ym as unknown as { a?: unknown[] }).a ||= []).push(a);
    };
    (w.ym as unknown as { l: number }).l = Date.now();
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://mc.yandex.ru/metrika/tag.js";
    document.head.appendChild(s);
    w.ym(Number(metrika), "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }
  if (ga && /^G-[A-Z0-9]+$/.test(ga)) {
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${ga}`;
    document.head.appendChild(s);
    const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function (...a: unknown[]) {
      w.dataLayer.push(a);
    };
    w.gtag("js", new Date());
    w.gtag("config", ga, { anonymize_ip: true });
  }
}

export function Consent({ text, metrika, ga, policyHref }: { text: { ask: string; allow: string; decline: string; policy: string }; metrika?: string; ga?: string; policyHref: string | null }) {
  const [choice, setChoice] = useState<string | null>("pending");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    setChoice(saved);
    if (saved === "allow") load(metrika, ga);
    const reopen = () => setChoice(null);
    window.addEventListener(REOPEN, reopen);
    return () => window.removeEventListener(REOPEN, reopen);
  }, [metrika, ga]);

  const decide = (c: "allow" | "decline") => {
    let was: string | null = null;
    try {
      was = localStorage.getItem(KEY);
      localStorage.setItem(KEY, c);
    } catch {}
    // A counter already running cannot be unloaded: a fresh page starts without it.
    if (c === "decline" && was === "allow") return window.location.reload();
    setChoice(c);
    if (c === "allow") load(metrika, ga);
  };

  if (choice !== null) return null;
  return (
    <div role="dialog" aria-live="polite" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-[560px] rounded-[var(--s-radius)] border border-[var(--s-border)] bg-[var(--s-bg)] p-4 shadow-[0_8px_30px_rgba(0,0,0,.12)] md:bottom-6">
      <p className="text-[14px] leading-snug">
        {text.ask}{" "}
        {policyHref ? (
          <a href={policyHref} className="s-link">
            {text.policy}
          </a>
        ) : null}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="s-btn min-h-[42px] px-5 text-[14px]" onClick={() => decide("allow")}>
          {text.allow}
        </button>
        <button type="button" className="s-btn s-btn-ghost min-h-[42px] px-5 text-[14px]" onClick={() => decide("decline")}>
          {text.decline}
        </button>
      </div>
    </div>
  );
}
