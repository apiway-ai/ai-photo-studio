/**
 * The owner's preview opened on its own, edited without leaving it (owner, 2026-11-04: «я вообще не хочу
 * возвращаться туда внутрь… делать скрины, рисовать, писать комменты, а потом в конце в один клик отправить агенту
 * всё скопом»). Two small pop-ups over the page, bottom right, above the owner's buttons:
 *  – the pencil: a comment, pictures attached (a file, a drop, a paste) → one edit into the Edits Pool;
 *  – «Do it · N»: the whole open pool to the agent in one click — the listening agent wakes up by itself, Apiway's
 *    agent starts; with nobody listening the task is copied for the chat. The list of edits is not shown here: it
 *    lives in App Factory, one link away.
 * Plain DOM like preview-shots.ts: nothing of it is drawn on the site, and the published site never loads it.
 *
 * Loaded by components/site-core/PreviewBridge.tsx. Part of the site core — do not edit.
 */
import { POOL_EVENT, el, toast, type previewShots } from "./preview-shots";

type Shots = ReturnType<typeof previewShots>;

const RU = typeof navigator !== "undefined" && /^ru|^uk|^be/i.test(navigator.language);
const T = RU
  ? {
      placeholder: "Что поправить? Опишите словами — можно приложить картинку",
      attach: "Приложить картинку",
      add: "В пул правок",
      adding: "Добавляю…",
      inApp: "Открыть в App Factory",
      taken: "Отправлено агенту — он пришлёт план и сделает правки. Можно идти пить кофе ☕",
      notListening: "Агент сейчас не слушает правки. Вставьте задачу в чат, где он делал эту презентацию, — он сделает всё разом.",
      sending: "Отправляю…",
      copied: "Задача скопирована",
      copyFailed: "Браузер не дал скопировать. Выделите текст и скопируйте:",
      started: "Агент Apiway взялся за правки",
      poolInApp: "Открыть пул в App Factory",
    }
  : {
      placeholder: "What to change? Say it in words — you can attach a picture",
      attach: "Attach a picture",
      add: "Add to the Edits Pool",
      adding: "Adding…",
      inApp: "Open in App Factory",
      taken: "Sent to the agent — it posts a plan and makes the edits. Time for a coffee ☕",
      notListening: "The agent is not listening for edits right now. Paste the task into the chat where it made this presentation — it does everything at once.",
      sending: "Sending…",
      copied: "The task is copied",
      copyFailed: "The browser did not let us copy. Select the text and copy it:",
      started: "Apiway's agent took the edits",
      poolInApp: "Open the pool in App Factory",
    };

const Z = "2147483646";
const FONT = "font:14px/1.45 system-ui,-apple-system,sans-serif";
const BLACK = `${FONT};display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#111;color:#fff;border:0;border-radius:999px;padding:9px 16px;cursor:pointer;white-space:nowrap`;
const LINK = "color:#555;font-size:13px;text-decoration:underline;text-underline-offset:2px;white-space:nowrap;cursor:pointer;background:none;border:0;padding:0";

/** The one pop-up open now: a second opens in its place. */
let current: { kind: string; close: () => void } | null = null;

/** Its own button pressed again closes the pop-up (true); another button opens its own in its place (false). */
export function closePop(kind: string): boolean {
  if (current?.kind !== kind) return false;
  current.close();
  return true;
}

/** The pop-up's frame: bottom right above the buttons; closes by a click past it (not on our buttons) and Escape. */
function pop(kind: string, width: number): { box: HTMLElement; close: () => void } {
  current?.close();
  spinStyle();
  const box = el("div", `position:fixed;right:16px;bottom:68px;z-index:${Z};width:min(${width}px,calc(100vw - 32px));background:#fff;color:#111;border-radius:16px;box-shadow:0 16px 48px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06);padding:14px;display:flex;flex-direction:column;gap:12px;${FONT}`);
  box.setAttribute("data-apiway-pop", "");
  const outside = (e: MouseEvent) => {
    const t = e.target as Element | null;
    if (!box.contains(t) && !t?.closest?.("[data-apiway-edit-page],[data-apiway-shot],[data-apiway-toast]")) close();
  };
  const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
  // The deck turns slides on arrows and space: typing here must not reach it.
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    e.stopPropagation();
  });
  const close = () => {
    box.remove();
    document.removeEventListener("mousedown", outside, true);
    document.removeEventListener("keydown", esc);
    if (current?.close === close) current = null;
  };
  // Armed a tick later: the click that opened it must not close it.
  window.setTimeout(() => {
    document.addEventListener("mousedown", outside, true);
    document.addEventListener("keydown", esc);
  }, 0);
  current = { kind, close };
  document.body.append(box);
  return { box, close };
}

/** A button that keeps its width while it works: a spinner and a word inside it, then back. */
function busy(b: HTMLButtonElement, word: string): () => void {
  const was = b.innerHTML;
  b.style.minWidth = `${b.offsetWidth}px`;
  b.disabled = true;
  b.innerHTML = `<span data-apiway-spin style="width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:999px;animation:apiway-spin .7s linear infinite"></span>`;
  b.append(word);
  return () => {
    b.innerHTML = was;
    b.disabled = false;
  };
}

function spinStyle() {
  if (document.getElementById("apiway-spin-style")) return;
  const s = document.createElement("style");
  s.id = "apiway-spin-style";
  s.textContent = "@keyframes apiway-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){[data-apiway-spin]{animation:none!important}}";
  document.head.append(s);
}

/**
 * The pencil: a comment with pictures → one edit into the Edits Pool. `appHref` — this app in App Factory, the same
 * page in Edit mode (the way back inside, kept as a link).
 */
export function noteDialog(shots: Shots, appHref: () => string): void {
  const { box, close } = pop("note", 380);
  const files: File[] = [];
  const area = el("textarea", `${FONT};width:100%;box-sizing:border-box;min-height:96px;max-height:40vh;resize:vertical;border:1px solid #d4d4d4;border-radius:12px;padding:10px 12px;outline:none;color:#111;background:#fff`) as HTMLTextAreaElement;
  area.placeholder = T.placeholder;
  const row = el("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:center");
  const input = el("input", "display:none") as HTMLInputElement;
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  const plus = el("button", "width:44px;height:44px;border:1.5px dashed #bbb;border-radius:10px;background:#fff;color:#888;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center", "+") as HTMLButtonElement;
  plus.type = "button";
  plus.title = T.attach;
  plus.setAttribute("aria-label", T.attach);
  plus.onclick = () => input.click();
  const foot = el("div", "display:flex;align-items:center;justify-content:space-between;gap:12px");
  const back = el("a", LINK, `${T.inApp} ↗`) as HTMLAnchorElement;
  back.href = appHref();
  back.onclick = () => (back.href = appHref());
  const addBtn = el("button", BLACK, T.add) as HTMLButtonElement;
  addBtn.type = "button";

  const ready = () => {
    const ok = !!area.value.trim() || files.length > 0;
    addBtn.disabled = !ok;
    addBtn.style.opacity = ok ? "1" : ".4";
  };
  const draw = () => {
    row.replaceChildren();
    files.forEach((f, i) => {
      const cell = el("div", "position:relative;width:44px;height:44px");
      const img = el("img", "width:44px;height:44px;object-fit:cover;border-radius:10px;border:1px solid #e5e5e5") as HTMLImageElement;
      img.src = URL.createObjectURL(f);
      const x = el("button", "position:absolute;top:-6px;right:-6px;width:18px;height:18px;border-radius:999px;border:0;background:#111;color:#fff;font-size:11px;line-height:18px;padding:0;cursor:pointer", "✕") as HTMLButtonElement;
      x.type = "button";
      x.onclick = () => (files.splice(i, 1), draw());
      cell.append(img, x);
      row.append(cell);
    });
    row.append(plus);
    ready();
  };
  const take = (list: Iterable<File>) => {
    for (const f of list) if (f.type.startsWith("image/") && files.length < 10) files.push(f);
    draw();
  };
  input.onchange = () => (take(input.files ?? []), (input.value = ""));
  area.addEventListener("input", ready);
  // A picture pasted here belongs to THIS comment — not a separate edit (PreviewBridge's own paste listener).
  area.addEventListener("paste", (e) => {
    const pics = [...(e.clipboardData?.items ?? [])].filter((i) => i.kind === "file" && i.type.startsWith("image/")).map((i) => i.getAsFile()).filter((f): f is File => !!f);
    if (!pics.length) return;
    e.preventDefault();
    e.stopPropagation();
    take(pics);
  });
  box.addEventListener("dragover", (e) => {
    if (![...(e.dataTransfer?.types ?? [])].includes("Files")) return;
    e.preventDefault();
    box.style.boxShadow = "0 16px 48px rgba(0,0,0,.22),0 0 0 2px #111";
  });
  box.addEventListener("dragleave", () => (box.style.boxShadow = "0 16px 48px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06)"));
  box.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    box.style.boxShadow = "0 16px 48px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06)";
    take(e.dataTransfer?.files ?? []);
  });
  const submit = async () => {
    if (addBtn.disabled) return;
    const done = busy(addBtn, T.adding);
    const ok = await shots.add(files, undefined, area.value);
    done();
    if (ok) close();
  };
  addBtn.onclick = () => void submit();
  area.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void submit();
    }
  });
  foot.append(back, addBtn);
  box.append(area, row, input, foot);
  draw();
  area.focus();
}

/**
 * «Do it · N»: the whole open pool goes to the agent in ONE click, no pop-up (owner: «насыпал правок, отправил делать
 * и пошёл пить кофе»). Apiway's agent starts at once; the person's own agent wakes up by itself when its session is
 * listening (lib/code-apps/edits/listen.ts on Apiway's side). Only when nobody listens — a chat with no shell, a closed
 * session — the task is copied, and one small pop-up says to paste it into the chat with the agent.
 */
export async function doIt(shots: Shots, info: { count: number; agentKind: string; listening: boolean; poolUrl: string | null }, btn: HTMLButtonElement): Promise<void> {
  const done = busy(btn, T.sending);
  if (info.agentKind === "apiway" || info.listening) {
    const r = await shots.send(info.agentKind === "apiway" ? "apiway" : "external");
    done();
    if ("error" in r) return void toast(r.error, true, 6000);
    toast(info.agentKind === "apiway" ? T.started : T.taken, false, 6000);
    return void window.dispatchEvent(new Event(POOL_EVENT));
  }
  let prompt = "";
  // The clipboard is written INSIDE the click (a promised item): the browser allows it only to a fresh press.
  const task = shots.send("external").then((r) => {
    if ("error" in r) throw new Error(r.error);
    prompt = r.prompt ?? "";
    return new Blob([prompt], { type: "text/plain" });
  });
  let copied = false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": task })]);
    copied = true;
  } catch {
    /* the browser refused the clipboard, or sending failed — told below */
  }
  const failed = await task.then(
    () => null,
    (e: Error) => e.message,
  );
  done();
  if (failed) return void toast(failed, true, 6000);
  window.dispatchEvent(new Event(POOL_EVENT));
  if (!copied) copied = await navigator.clipboard.writeText(prompt).then(() => true, () => false);
  const { box } = pop("send", 360);
  box.append(el("div", "font-weight:600;font-size:16px", copied ? `✓ ${T.copied}` : T.copyFailed));
  box.append(el("div", "color:#444", T.notListening));
  if (!copied) {
    const text = el("textarea", `${FONT};width:100%;box-sizing:border-box;height:140px;border:1px solid #d4d4d4;border-radius:12px;padding:8px 10px;font-size:12px`) as HTMLTextAreaElement;
    text.readOnly = true;
    text.value = prompt;
    box.append(text);
    text.focus();
    text.select();
  }
  if (info.poolUrl) {
    const a = el("a", LINK, `${T.poolInApp} ↗`) as HTMLAnchorElement;
    a.href = info.poolUrl;
    a.target = "_blank";
    a.rel = "noopener";
    box.append(a);
  }
}
