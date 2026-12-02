/**
 * ONE recording session on the owner's preview (owner, 2026-11-04: «открыл продукт, бегаю по нему, комментирую голосом,
 * пишу экран одной сессией, переключаюсь, тестирую — потом отправляю все правки»). Apiway's recorder (SAME origin as
 * the screenshot editor, REC_EDITOR_PATH) stands as a bar at the top; the page logs where the person is every second —
 * the page, the slide in front, another tab — and when the bar says "rec-done" sends the voice, the video, the frames
 * and this timeline to Apiway, which splits the session into separate edits.
 * Plain DOM: nothing of it is drawn on the site, and the published site never loads it.
 *
 * Loaded by components/site-core/PreviewBridge.tsx. Part of the site core — do not edit.
 */
import { EDITOR_CHANNEL, REC_EDITOR_PATH } from "./slots";
import { drawLayer, type DrawTool } from "./preview-draw";
import { toast, type PageView, type previewShots } from "./preview-shots";

type Shots = ReturnType<typeof previewShots>;

const RU = typeof navigator !== "undefined" && /^ru|^uk|^be/i.test(navigator.language);
const T = RU
  ? { reading: "Разбираю запись на правки…", added: (n: number) => `В пуле правок: +${n}`, failed: "Не удалось сохранить запись", otherTab: "другая вкладка или приложение" }
  : { reading: "Splitting the recording into edits…", added: (n: number) => `Added to the Edits Pool: ${n}`, failed: "Could not save the recording", otherTab: "another tab or app" };

type Entry = { t: number; view: PageView; slide: string | null; heading: string | null };

let running = false;

/** The section most in sight and its heading. */
function slideNow(view: PageView): { slide: string | null; heading: string | null } {
  const top = (view.slots ?? [])
    .filter((s) => s.kind === "section")
    .map((s) => ({ s, seen: Math.max(0, Math.min(s.rect.y + s.rect.h, view.height) - Math.max(s.rect.y, 0)) }))
    .sort((a, b) => b.seen - a.seen)[0]?.s;
  if (!top) return { slide: null, heading: null };
  const node = document.querySelector<HTMLElement>(`[data-slot="${CSS.escape(top.slot)}"]`);
  const heading = node?.querySelector("h1,h2,h3")?.textContent?.trim().replace(/\s+/g, " ").slice(0, 120) || null;
  return { slide: top.slot, heading };
}

export function recordSession(origin: string, shots: Shots, view: () => PageView): void {
  if (running) return;
  running = true;
  const frame = document.createElement("iframe");
  const BAR = `position:fixed;top:0;left:50%;transform:translateX(-50%);width:min(760px,100vw);height:64px;border:0;z-index:2147483646;background:transparent;color-scheme:normal`;
  frame.style.cssText = BAR;
  frame.src = origin + REC_EDITOR_PATH;
  frame.allow = "microphone; display-capture; clipboard-write";
  frame.setAttribute("data-apiway-shot", "");
  const buttons = document.querySelector<HTMLElement>("[data-apiway-edit-page]");
  if (buttons) (buttons.style.opacity = "0"), (buttons.style.pointerEvents = "none");

  // The drawing layer lives on the page itself (the recording sees it); the bar only switches it.
  const draw = drawLayer(() => say("rec-stroke"));
  const timeline: Entry[] = [];
  let t0 = 0;
  let watch = 0;
  const note = () => {
    if (!t0) return;
    const v = view();
    const hidden = document.visibilityState === "hidden";
    const { slide, heading } = hidden ? { slide: null, heading: T.otherTab } : slideNow(v);
    const last = timeline[timeline.length - 1];
    if (last && last.view.path === v.path && last.slide === slide && last.heading === heading) return;
    timeline.push({ t: Math.round((performance.now() - t0) / 100) / 10, view: v, slide, heading });
  };
  const end = () => {
    window.clearInterval(watch);
    document.removeEventListener("visibilitychange", note);
    window.removeEventListener("message", on);
    frame.remove();
    draw.remove();
    if (buttons) (buttons.style.opacity = ""), (buttons.style.pointerEvents = "");
    running = false;
  };
  const say = (type: string) => frame.contentWindow?.postMessage({ source: EDITOR_CHANNEL, type }, origin);
  const on = (e: MessageEvent) => {
    if (e.origin !== origin || e.source !== frame.contentWindow) return;
    const m = e.data as { source?: unknown; type?: unknown; on?: unknown; tool?: unknown; voice?: unknown; videos?: unknown; total?: unknown; frames?: unknown } | null;
    if (!m || m.source !== EDITOR_CHANNEL) return;
    if (m.type === "rec-ready") say("rec-start");
    else if (m.type === "rec-started") {
      t0 = performance.now();
      note();
      watch = window.setInterval(note, 1000);
      document.addEventListener("visibilitychange", note);
    } else if (m.type === "rec-screen") draw.enable(m.on === true);
    else if (m.type === "rec-draw") draw.pin(m.tool === "pen" || m.tool === "arrow" ? (m.tool as DrawTool) : null);
    else if (m.type === "rec-alt") draw.hold(m.on === true);
    else if (m.type === "rec-cancel") end();
    else if (m.type === "rec-done") {
      note();
      end();
      if (!(m.voice instanceof Blob)) return void toast(T.failed, true);
      const form = new FormData();
      form.append("voice", m.voice, "voice.webm");
      const videos = Array.isArray(m.videos) ? (m.videos as { video: Blob; start: number }[]).filter((v) => v?.video instanceof Blob) : [];
      videos.forEach((v) => form.append("video", v.video, "screen.webm"));
      form.append("videoStarts", JSON.stringify(videos.map((v) => Number(v.start) || 0)));
      form.append("total", String(Number(m.total) || 0));
      form.append("timeline", JSON.stringify(timeline));
      const frames = Array.isArray(m.frames) ? (m.frames as { t: number; image: Blob }[]).filter((f) => f.image instanceof Blob) : [];
      frames.forEach((f) => form.append("frame", f.image, "frame.jpg"));
      form.append("frameTimes", JSON.stringify(frames.map((f) => f.t)));
      const wait = toast(T.reading, false, 0);
      void shots.addSession(form).then((n) => {
        wait();
        if (n === null) toast(T.failed, true, 6000);
        else toast(T.added(n), false, 5000);
      });
    }
  };
  window.addEventListener("message", on);
  document.body.append(frame);
}
