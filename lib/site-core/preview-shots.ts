/**
 * Edits Pool from the owner's preview opened on its own (the "Open" tab, no Apiway around it): the camera
 * button or Alt+Shift+4 shoots the whole window and opens Apiway's screenshot editor at once — the SAME one
 * as in App Factory, in a frame over the page (slots.ts, SHOT_EDITOR_PATH) — and Ctrl/Cmd+V of a picture is
 * an edit straight away. The edit goes to Apiway (`/api/code-apps/preview-edits`, authorised by a short token
 * scoped to adding edits to this app — the site's server got it for the owner's visit; never the gate
 * session) with its «where»: the page, the window, the scroll, what is in the frame.
 * The frame is taken by Apiway's server at this page, scroll and window size (nothing is asked) WHILE the editor is
 * already open over the live page; it goes under the marks when it is in. Without a
 * browser there — by the tab itself: the browser's "share this tab" is asked ONCE, with a line saying why,
 * and kept for as long as the tab is open.
 * Plain DOM: nothing of it is drawn on the site, and the published site never loads it.
 *
 * Loaded by components/site-core/PreviewBridge.tsx. Part of the site core — do not edit.
 */
import { EDITOR_CHANNEL, SHOT_EDITOR_PATH, isBlankFrame, type SiteToApiway } from "./slots";

export type PageView = Extract<SiteToApiway, { type: "view" }>;

const RU = typeof navigator !== "undefined" && /^ru|^uk|^be/i.test(navigator.language);
const T = RU
  ? {
      taking: "Делаю скриншот…",
      added: "Правка в пуле",
      open: "Открыть пул правок",
      failed: "Не удалось добавить правку",
      noShot: "Не удалось сделать снимок",
      why: "Сервер Apiway сейчас не смог снять страницу, поэтому снимок сделает браузер. Разрешите показать эту вкладку один раз — пока она открыта, больше не спросим.",
      allow: "Разрешить",
      cancel: "Отмена",
    }
  : {
      taking: "Taking a screenshot…",
      added: "The edit is in the pool",
      open: "Open the Edits Pool",
      failed: "Could not add the edit",
      noShot: "Could not take the screenshot",
      why: "Apiway's server could not shoot the page just now, so the browser takes the picture. Allow this tab once — we will not ask again while it stays open.",
      allow: "Allow",
      cancel: "Cancel",
    };
const Z = "2147483646";
const FONT = "font:14px/1.4 system-ui,-apple-system,sans-serif";
/** Our own floating things: never in the picture. */
const OURS = "[data-apiway-edit-page],[data-apiway-toast],[data-apiway-shot],[data-apiway-pop]";

let busy = false;
/** The tab's own picture, allowed once: kept until the tab closes or the person stops the sharing. */
let tab: { stream: MediaStream; video: HTMLVideoElement } | null = null;

/** The open pool's size changed (an edit added, the pool sent): the owner's buttons redraw their count. */
export const POOL_EVENT = "apiway:pool";

export function previewShots(origin: string, token: string, opts: { view: () => PageView; poolUrl: string | null }) {
  const api = `${origin}/api/code-apps/preview-edits`;
  const auth = { Authorization: `Bearer ${token}` };

  /** One edit into the pool. `note` — the pencil's comment (its «where» is the page's view, built by the server). */
  async function add(files: Blob[], where?: unknown, note?: string): Promise<boolean> {
    const form = new FormData();
    files.forEach((f) => form.append("file", f, "edit.png"));
    form.append("page", location.pathname);
    form.append("mode", window.innerWidth < 600 ? "mobile" : "desktop");
    if (where) form.append("where", JSON.stringify(where));
    else form.append("view", JSON.stringify(opts.view()));
    if (note?.trim()) form.append("note", note.trim());
    const res = await fetch(api, { method: "POST", headers: auth, body: form }).catch(() => null);
    if (!res?.ok) {
      toast(T.failed, true);
      return false;
    }
    if (files[0]) fly(files[0]);
    toast(T.added);
    window.dispatchEvent(new Event(POOL_EVENT));
    return true;
  }

  async function json<R>(body: object): Promise<R | { error: string }> {
    const res = await fetch(api, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const out = (await res?.json().catch(() => null)) as (R & { error?: { message?: string } }) | null;
    if (!res?.ok || !out) return { error: out?.error?.message || T.failed };
    return out;
  }

  /** One recording session (preview-record.ts): Apiway splits it into edits; answers how many. */
  async function addSession(form: FormData): Promise<number | null> {
    form.append("session", "1");
    const res = await fetch(api, { method: "POST", headers: auth, body: form }).catch(() => null);
    const out = (await res?.json().catch(() => null)) as { count?: number } | null;
    window.dispatchEvent(new Event(POOL_EVENT));
    return res?.ok && typeof out?.count === "number" ? out.count : null;
  }

  /** The open pool: how many edits, and who builds this app ("apiway" — Apiway's agent; else the person's own). */
  const pool = () => json<{ count: number; agentKind: string; listening: boolean }>({ action: "pool" });
  /** The whole open pool to the agent; `prompt` — the task for the person's own agent (null when Apiway's agent took it). */
  const send = (agent: "external" | "apiway") => json<{ prompt: string | null; count: number }>({ action: "send", agent });

  async function shoot(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      // What the page shows NOW — before anything of ours is on it.
      const view = opts.view();
      // The editor opens AT ONCE over the live page and the frame goes under the marks when it is in: the server's
      // shot is ~3 s, and the editor used to wait for it and only then start loading (owner, 2026-10-13: «очень
      // долго»). Closed before the frame came — the tab is not asked for.
      let open = true;
      const wait = toast(T.taking, false, 0);
      const frame = serverFrame(view)
        .catch(() => null)
        .then(async (png) => {
          wait();
          if (png || !open) return png;
          const own = await tabFrame();
          if (!own) toast(T.noShot, true);
          return own && own !== "cancelled" ? new Promise<Blob | null>((r) => own.toBlob(r, "image/png")) : null;
        });
      const out = await editIn(origin, frame, view);
      open = false;
      wait();
      if (out) await add([out.image], out.where);
    } finally {
      busy = false;
    }
  }

  /** The frame as Apiway's server shot it (a PNG, handed to the editor as it came), or null — the tab takes it then. */
  async function serverFrame(view: PageView): Promise<Blob | null> {
    const res = await fetch(api, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "shot", page: view.path, scrollY: view.scrollY, width: view.width, height: view.height, scale: Math.min(2, window.devicePixelRatio || 1) }),
      // A server that is busy is not waited for: after 12 s the tab takes the picture itself.
      signal: AbortSignal.timeout(12_000),
    });
    return res.ok ? res.blob() : null;
  }

  return { add, addSession, shoot, pool, send };
}

/**
 * This tab, one frame, from the picture allowed once. The first time a line says why the browser will ask, and the
 * button under it is the click the browser needs. Null — no picture; "cancelled" — the person said no.
 */
async function tabFrame(): Promise<HTMLCanvasElement | "cancelled" | null> {
  if (!tab || !tab.stream.getVideoTracks().some((t) => t.readyState === "live")) {
    const stream = await askForTab();
    if (!stream) return "cancelled";
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play().catch(() => null);
    tab = { stream, video };
    stream.getVideoTracks()[0]?.addEventListener("ended", () => (tab = null));
  }
  const { video } = tab;
  const hidden = [...document.querySelectorAll<HTMLElement>(OURS)];
  hidden.forEach((n) => (n.style.visibility = "hidden"));
  try {
    // The tab is drawn without our things, then the frame that shows it: never a black first frame.
    await new Promise((r) => setTimeout(r, 150));
    const probe = document.createElement("canvas");
    probe.width = 32;
    probe.height = 18;
    const p = probe.getContext("2d", { willReadFrequently: true });
    const until = performance.now() + 2000;
    for (;;) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!video.videoWidth || !p) {
        if (performance.now() > until) return null;
        continue;
      }
      p.drawImage(video, 0, 0, 32, 18);
      if (!isBlankFrame(p.getImageData(0, 0, 32, 18).data) || performance.now() > until) break;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    return canvas;
  } finally {
    hidden.forEach((n) => (n.style.visibility = ""));
  }
}

/** One line — why the browser is about to ask — and "Allow": the stream, or null when the person declines. */
function askForTab(): Promise<MediaStream | null> {
  return new Promise((resolve) => {
    const bar = el("div", `position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:${Z};max-width:min(560px,calc(100vw - 32px));background:#111;color:#fff;padding:14px 16px;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:10px;${FONT}`);
    bar.setAttribute("data-apiway-toast", "");
    const row = el("div", "display:flex;gap:8px;justify-content:flex-end");
    const no = el("button", `${FONT};background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:7px 16px;cursor:pointer;white-space:nowrap`, T.cancel);
    const yes = el("button", `${FONT};background:#fff;color:#111;border:0;border-radius:999px;padding:7px 16px;cursor:pointer;white-space:nowrap`, T.allow);
    const done = (s: MediaStream | null) => (bar.remove(), resolve(s));
    no.onclick = () => done(null);
    // Inside the click: the browser shows its question only to a fresh press.
    yes.onclick = () => void navigator.mediaDevices.getDisplayMedia({ video: true, audio: false, preferCurrentTab: true } as MediaStreamConstraints).then(done, () => done(null));
    row.append(no, yes);
    bar.append(el("div", "", T.why), row);
    document.body.append(bar);
  });
}

/**
 * Apiway's screenshot editor over the page (the same component as in App Factory): it is told the window ("shot-view")
 * the moment it is ready — its tools open over the live page, the frame is see-through — and gets the frozen frame
 * ("shot-frame") when that is in; the marked picture and its «where» come out. Null — cancelled, no frame (`frame`
 * answered null), or the editor did not open.
 */
function editIn(origin: string, frame: Promise<Blob | null>, view: PageView): Promise<{ image: Blob; where: unknown } | null> {
  return new Promise((resolve) => {
    const box = el("iframe", `position:fixed;inset:0;width:100%;height:100%;border:0;z-index:${Z};background:transparent`) as HTMLIFrameElement;
    box.src = origin + SHOT_EDITOR_PATH;
    box.allow = "clipboard-write";
    box.setAttribute("data-apiway-shot", "");
    // Our two buttons are not in the frame that comes: they do not show through the editor before it either.
    const buttons = document.querySelector<HTMLElement>("[data-apiway-edit-page]");
    if (buttons) buttons.style.opacity = "0";
    const done = (out: { image: Blob; where: unknown } | null) => {
      window.removeEventListener("message", on);
      window.clearTimeout(timer);
      if (buttons) buttons.style.opacity = "";
      box.remove();
      resolve(out);
    };
    // The editor never answered (Apiway is unreachable): say so instead of a page that takes no clicks.
    const timer = window.setTimeout(() => (toast(T.noShot, true), done(null)), 20_000);
    void frame.then((image) => image || done(null));
    const say = (type: string, more?: { image: Blob }) => box.contentWindow?.postMessage({ source: EDITOR_CHANNEL, type, view, ...more }, origin);
    const on = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== box.contentWindow) return;
      const m = e.data as { source?: unknown; type?: unknown; image?: unknown; where?: unknown } | null;
      if (!m || m.source !== EDITOR_CHANNEL) return;
      if (m.type === "shot-ready") {
        window.clearTimeout(timer);
        say("shot-view");
        void frame.then((image) => image && say("shot-frame", { image }));
        box.focus();
      } else if (m.type === "shot-done" && m.image instanceof Blob) done({ image: m.image, where: m.where });
      else if (m.type === "shot-cancel") done(null);
    };
    window.addEventListener("message", on);
    document.body.append(box);
  });
}

export function el(tag: string, css: string, text?: string): HTMLElement {
  const n = document.createElement(tag);
  n.style.cssText = css;
  if (text) n.textContent = text;
  return n;
}

/** A small message at the bottom, with an optional link; returns its remover. `ms` 0 = until removed. */
export function toast(text: string, error = false, ms = 3000, link?: { label: string; href: string }): () => void {
  const n = el("div", `position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:${Z};background:${error ? "#b42318" : "#111"};color:#fff;padding:8px 16px;border-radius:999px;white-space:nowrap;display:flex;gap:12px;align-items:center;${FONT}`, text);
  n.setAttribute("data-apiway-toast", "");
  if (link) {
    const a = el("a", "color:#fff;text-decoration:underline;text-underline-offset:2px;white-space:nowrap", link.label) as HTMLAnchorElement;
    a.href = link.href;
    a.target = "_blank";
    a.rel = "noopener";
    n.append(a);
  }
  document.body.append(n);
  const remove = () => n.remove();
  if (ms) window.setTimeout(remove, ms);
  return remove;
}

/** The sheet flies from the middle of the screen to the top-right corner — where the Edits Pool lives in Apiway. */
function fly(file: Blob) {
  const url = URL.createObjectURL(file);
  const img = el("img", `position:fixed;left:0;top:0;width:150px;height:100px;object-fit:cover;border-radius:10px;border:3px solid #fff;box-shadow:0 12px 32px rgba(0,0,0,.28);z-index:${Z};pointer-events:none`) as HTMLImageElement;
  img.src = url;
  document.body.append(img);
  const from = { x: window.innerWidth / 2 - 75, y: window.innerHeight / 2 - 50 };
  const to = { x: window.innerWidth - 120, y: -60 };
  const a = img.animate(
    [
      { transform: `translate(${from.x}px,${from.y}px) scale(1) rotate(-6deg)`, opacity: 1 },
      { transform: `translate(${to.x}px,${to.y}px) scale(.25) rotate(12deg)`, opacity: 0.2 },
    ],
    { duration: 650, easing: "cubic-bezier(.45,0,.25,1)" },
  );
  a.onfinish = () => (img.remove(), URL.revokeObjectURL(url));
}
