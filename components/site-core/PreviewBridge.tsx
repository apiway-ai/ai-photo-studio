"use client";

/**
 * The PREVIEW's one channel to Apiway (lib/site-core/slots.ts — the message contract, `origin` from
 * APIWAY_HOME_URL, both sides check it). Rendered only in the preview slot, never on the published site.
 *
 *  – For everyone looking at the preview inside Apiway (the owner, an invited client): the frame holds the
 *    focus, so a Ctrl/Cmd+V of a screenshot, a picture dragged over the site or the screenshot hotkey
 *    (Alt+Shift+4) would never reach Apiway's Edits Pool. It hands exactly those over (a text paste into the
 *    site's own fields is never touched), and answers "which page, scrolled where, what is in the window?" so
 *    Apiway takes the screenshot at that spot and tells the agent where it is (`pageView`).
 *  – For the app's owner (`editor`): the visual editor's script (lib/site-core/editor.ts), a separate chunk
 *    fetched only here. It stays idle until Apiway says "start"; in edit mode it owns drops onto pictures.
 *  – The owner's preview opened on its own (the "Open" tab — no Apiway around it): `editsToken` (a short
 *    token scoped to adding edits to this app, never the gate session) lets the camera button, the same hotkey
 *    and Ctrl/Cmd+V add edits straight to Apiway (lib/site-core/preview-shots.ts, fetched only when used).
 *    ONE floating group, bottom right: «Do it · N» (the whole pool to the agent in one click, shown while the pool
 *    has edits), the microphone (one voice/screen session → edits), the camera («Screenshot for an edit») and the pencil — a comment pop-up into the pool, with
 *    «Open in App Factory» (the same page, Edit mode on, same scroll; `appUrl`) inside it as the way back in
 *    (lib/site-core/preview-pool.ts). The person never has to leave the preview to collect and send edits.
 *    Never on the published site (this bridge is preview-only), never for a visitor who is not the owner, and
 *    never in Apiway's own browser when it shoots the page.
 *  – Inside Apiway, `#apiway-y=<px>` on the first load scrolls the page there (the «Edit page» hand-over).
 *
 * Part of the site core — do not edit.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import type { previewShots } from "@/lib/site-core/preview-shots";

import { EDITOR_CHANNEL, SHOT_EVENT, SHOT_PAGE_ATTR, SLOT_KINDS, VIEW_SLOTS, isSlotId, readApiwayMessage, shotHotkey, type SiteToApiway, type SlotKind, type SlotPick } from "@/lib/site-core/slots";

/**
 * What the window shows now — the page, the scroll, the window's size, the page's title, every element inside the
 * window (in its CSS px) and all the page's sections in order: the screenshot's «where».
 */
function pageView(): Extract<SiteToApiway, { type: "view" }> {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const slots: SlotPick[] = [];
  for (const node of document.querySelectorAll<HTMLElement>("[data-slot]")) {
    if (slots.length >= VIEW_SLOTS) break;
    const { slot, slotKind } = node.dataset;
    if (!isSlotId(slot) || !(SLOT_KINDS as readonly string[]).includes(slotKind ?? "")) continue;
    const r = node.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.top >= h || r.right <= 0 || r.left >= w) continue;
    slots.push({ slot, kind: slotKind as SlotKind, rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } });
  }
  const sections = [...document.querySelectorAll<HTMLElement>('[data-slot-kind="section"]')].map((n) => n.dataset.slot).filter(isSlotId).slice(0, 100);
  return { type: "view", path: location.pathname + location.search, scrollY: Math.round(window.scrollY), width: w, height: h, title: document.title.slice(0, 200), slots, sections };
}

export function PreviewBridge({ origin, editor, editsToken, appUrl }: { origin: string; editor: boolean; editsToken?: string | null; appUrl?: string | null }) {
  const [alone, setAlone] = useState(false);
  const shootRef = useRef<() => void>(() => {});
  const loadRef = useRef<(() => Promise<ReturnType<typeof previewShots>>) | null>(null);
  const load = useCallback(() => loadRef.current?.() ?? Promise.reject(new Error("not ready")), []);
  useEffect(() => {
    const framed = window.parent !== window;
    // Apiway's own browser shooting the page is the owner too — its picture must not carry our buttons.
    const own = !framed && !!editsToken && !navigator.webdriver;
    setAlone(own && !!appUrl);
    if (framed) scrollFromHash();
    if (!framed && !own) return;
    const post = (m: SiteToApiway) => window.parent.postMessage({ source: EDITOR_CHANNEL, ...m }, origin);
    const alone = () => import("@/lib/site-core/preview-shots").then((m) => m.previewShots(origin, editsToken ?? "", { view: pageView, poolUrl: appUrl ? `${appUrl}?panel=edits` : null }));
    const shoot = () => void alone().then((s) => s.shoot());
    shootRef.current = shoot;
    loadRef.current = alone;
    // Whoever catches the screenshot keys before the page (Apiway's browser extension) asks the page to shoot instead.
    const asked = () => (framed ? post({ type: "hotkey", action: "full" }) : shoot());
    document.documentElement.setAttribute(SHOT_PAGE_ATTR, "");
    window.addEventListener(SHOT_EVENT, asked);
    const paste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === "file" && i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      if (framed) post({ type: "paste-image", file });
      else void alone().then((s) => s.add([file]));
    };
    const drag = (e: DragEvent) => {
      // In edit mode a picture dropped on a picture replaces it (editor.ts) — Apiway's edits drop zone must not cover it.
      const onImage = document.documentElement.hasAttribute("data-apiway-editing") && (e.target as Element | null)?.closest?.('[data-slot-kind="image"]');
      if (!onImage && [...(e.dataTransfer?.types ?? [])].includes("Files")) post({ type: "dragenter" });
    };
    const key = (e: KeyboardEvent) => {
      const action = shotHotkey(e);
      // The person's own screenshot shortcut is known to Apiway's page, not to the site: a chord goes there to be compared.
      if (!action && framed && (e.ctrlKey || e.metaKey || e.altKey) && !["Control", "Meta", "Alt", "Shift"].includes(e.key)) post({ type: "chord", key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey });
      if (!action) return;
      e.preventDefault();
      if (framed) post({ type: "hotkey", action });
      else shoot();
    };
    const message = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== window.parent || readApiwayMessage(e.data)?.type !== "view?") return;
      post(pageView());
    };
    document.addEventListener("paste", paste);
    window.addEventListener("keydown", key);
    if (framed) {
      document.addEventListener("dragenter", drag);
      window.addEventListener("message", message);
    }
    let stop: (() => void) | undefined;
    let gone = false;
    if (editor && framed) {
      void import("@/lib/site-core/editor").then((m) => {
        if (!gone) stop = m.startSiteEditor(origin);
      });
    }
    return () => {
      gone = true;
      stop?.();
      document.documentElement.removeAttribute(SHOT_PAGE_ATTR);
      window.removeEventListener(SHOT_EVENT, asked);
      document.removeEventListener("paste", paste);
      window.removeEventListener("keydown", key);
      document.removeEventListener("dragenter", drag);
      window.removeEventListener("message", message);
    };
  }, [origin, editor, editsToken, appUrl]);
  return alone && appUrl ? <OwnerButtons origin={origin} appUrl={appUrl} onShot={() => shootRef.current()} load={load} /> : null;
}

/** `#apiway-y=640`: scroll there once the page has its height (pictures load), then drop the mark. */
function scrollFromHash() {
  const y = Number(/^#apiway-y=(\d{1,6})$/.exec(location.hash)?.[1]);
  if (!y) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  const go = () => window.scrollTo({ top: y });
  go();
  window.addEventListener("load", go, { once: true });
  window.setTimeout(go, 600);
}

const RU = typeof navigator !== "undefined" && /^ru|^uk|^be/i.test(navigator.language);
const MAC = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || "");
const KEYS = MAC ? "⌘⇧E" : "Ctrl+Shift+E";
const LABEL = RU
  ? { edit: "Комментарий для правки", shot: "Скриншот для правки", rec: "Записать правки голосом (и экран по желанию)", doIt: "Делай" }
  : { edit: "Comment for an edit", shot: "Screenshot for an edit", rec: "Record edits by voice (and the screen if you like)", doIt: "Do it" };

/**
 * The owner's own preview tab, ONE group at the bottom right (owner, 2026-11-04: «не уходить с этой страницы»):
 * «Do it · N» while the pool has edits — the whole pool to the agent in one click; the microphone — ONE recording
 * session (voice the whole time, the screen and drawing if wanted) split into edits (preview-record.ts); the camera — a screenshot of this
 * window, Apiway's editor at once, the edit into the pool; the pencil — a comment pop-up (pictures attached) into the
 * pool, with «Open in App Factory» inside it as the way back in. The name of each is its hover hint. Never on the
 * published site (this bridge is preview-only).
 */
function OwnerButtons({ origin, appUrl, onShot, load }: { origin: string; appUrl: string; onShot: () => void; load: () => Promise<ReturnType<typeof previewShots>> }) {
  const [pool, setPool] = useState<{ count: number; agentKind: string; listening: boolean } | null>(null);
  useEffect(() => {
    let gone = false;
    const read = () =>
      void load()
        .then((s) => s.pool())
        .then((r) => !gone && !("error" in r) && setPool(r))
        .catch(() => {});
    read();
    window.addEventListener("apiway:pool", read);
    return () => {
      gone = true;
      window.removeEventListener("apiway:pool", read);
    };
  }, [load]);
  const href = () => `${appUrl}?${new URLSearchParams({ page: location.pathname, edit: "1", y: String(Math.round(window.scrollY)) })}`;
  const dialogs = () => import("@/lib/site-core/preview-pool");
  const box: React.CSSProperties = { position: "fixed", right: 16, bottom: 16, zIndex: 2147483000, display: "flex", alignItems: "center", gap: 6, font: "500 14px/1 system-ui,-apple-system,sans-serif" };
  const round: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, padding: 0, border: 0, borderRadius: 999, background: "#111", color: "#fff", textDecoration: "none", boxShadow: "0 8px 24px rgba(0,0,0,.22)", cursor: "pointer", font: "inherit" };
  // A real click opens the pop-up: its own outside-click closer must not see this click.
  const toggle = (e: React.MouseEvent, kind: string, open: (m: Awaited<ReturnType<typeof dialogs>>, s: ReturnType<typeof previewShots>) => void) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    void Promise.all([dialogs(), load()]).then(([m, s]) => (m.closePop(kind) ? undefined : open(m, s)));
  };
  return (
    <div style={box} data-apiway-edit-page>
      {pool && pool.count > 0 ? (
        <button
          type="button"
          title={LABEL.doIt}
          style={{ ...round, width: "auto", padding: "0 16px", gap: 8, whiteSpace: "nowrap" }}
          onClick={(e) => {
            const btn = e.currentTarget;
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
            void Promise.all([dialogs(), load()]).then(([m, s]) => m.doIt(s, { ...pool, poolUrl: `${appUrl}?panel=edits` }, btn));
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12l16-8-6 16-3-7-7-1z" />
          </svg>
          {LABEL.doIt} · {pool.count}
        </button>
      ) : null}
      <button
        type="button"
        aria-label={LABEL.rec}
        title={LABEL.rec}
        style={round}
        onClick={() => void Promise.all([import("@/lib/site-core/preview-record"), load()]).then(([m, s]) => m.recordSession(origin, s, pageView))}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
      <button type="button" aria-label={LABEL.shot} title={`${LABEL.shot} · ${KEYS}`} style={round} onClick={onShot}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      </button>
      <button type="button" aria-label={LABEL.edit} title={LABEL.edit} style={round} onClick={(e) => toggle(e, "note", (m, s) => m.noteDialog(s, href))}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
        </svg>
      </button>
    </div>
  );
}
