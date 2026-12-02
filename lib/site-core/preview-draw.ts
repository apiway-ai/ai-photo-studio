/**
 * Drawing over the preview while the screen is recorded (owner, 2026-11-04: «записывать видео и рисовать стрелочками
 * или просто карандашом; переключаться туда-обратно»). Hold ⌥ (Alt) and drag — a stroke; let go — the page takes the
 * clicks again. The recorder's bar can also pin the drawing on with a tool (pencil / arrow). Strokes fade by
 * themselves after a few seconds, so nothing has to be wiped; they are on the page itself, so the screen recording
 * and its frames carry them. Plain DOM: nothing of it is drawn on the site, and the published site never loads it.
 *
 * Loaded by lib/site-core/preview-record.ts. Part of the site core — do not edit.
 */
export type DrawTool = "pen" | "arrow";
type Pt = { x: number; y: number };
type Stroke = { tool: DrawTool; pts: Pt[]; done: number | null };

const RED = "#ef2b2b";
const HOLD_MS = 6000;
const FADE_MS = 1500;

/** Opacity of a stroke `age` ms after it was finished: whole, then fading to nothing. Pure. */
export function strokeAlpha(age: number): number {
  if (age <= HOLD_MS) return 1;
  return Math.max(0, 1 - (age - HOLD_MS) / FADE_MS);
}

export function drawLayer(onStroke: () => void) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("data-apiway-pop", "");
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483645;pointer-events:none;touch-action:none";
  const ctx = canvas.getContext("2d")!;
  const strokes: Stroke[] = [];
  let tool: DrawTool = "pen";
  let pinned = false;
  let held = false;
  let enabled = false;
  let raf = 0;

  const size = () => {
    const r = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * r);
    canvas.height = Math.round(window.innerHeight * r);
  };
  const live = () => {
    const on = enabled && (pinned || held);
    canvas.style.pointerEvents = on ? "auto" : "none";
    canvas.style.cursor = on ? "crosshair" : "";
  };
  const paint = (s: Stroke, alpha: number) => {
    const r = window.devicePixelRatio || 1;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ctx.fillStyle = RED;
    ctx.lineWidth = 5 * r;
    ctx.lineCap = ctx.lineJoin = "round";
    const p = s.pts.map((q) => ({ x: q.x * r, y: q.y * r }));
    if (!p[0]) return;
    ctx.beginPath();
    if (s.tool === "pen") {
      ctx.moveTo(p[0].x, p[0].y);
      for (const q of p.slice(1)) ctx.lineTo(q.x, q.y);
      ctx.stroke();
      return;
    }
    const a = p[0];
    const b = p[p.length - 1]!;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const head = 18 * r;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(ang - Math.PI / 7), b.y - head * Math.sin(ang - Math.PI / 7));
    ctx.lineTo(b.x - head * Math.cos(ang + Math.PI / 7), b.y - head * Math.sin(ang + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
  };
  const frame = () => {
    raf = 0;
    const now = performance.now();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = strokes.length - 1; i >= 0; i -= 1) {
      const s = strokes[i]!;
      const alpha = s.done === null ? 1 : strokeAlpha(now - s.done);
      if (alpha <= 0) strokes.splice(i, 1);
      else paint(s, alpha);
    }
    if (strokes.length) raf = requestAnimationFrame(frame);
  };
  const kick = () => (raf ||= requestAnimationFrame(frame));

  const down = (e: PointerEvent) => {
    e.preventDefault();
    const s: Stroke = { tool, pts: [{ x: e.clientX, y: e.clientY }], done: null };
    strokes.push(s);
    canvas.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (s.tool === "pen") s.pts.push({ x: ev.clientX, y: ev.clientY });
      else s.pts[1] = { x: ev.clientX, y: ev.clientY };
      kick();
    };
    const up = () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      // A tap is not a stroke.
      if (s.pts.length < 2) strokes.splice(strokes.indexOf(s), 1);
      else {
        s.done = performance.now();
        onStroke();
      }
      kick();
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  };
  // ⌥ is the switch: held — drawing, let go — the page.
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Alt") return;
    held = e.type === "keydown";
    live();
  };
  const blur = () => ((held = false), live());

  size();
  canvas.addEventListener("pointerdown", down);
  window.addEventListener("resize", size);
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  window.addEventListener("blur", blur);
  document.body.append(canvas);

  return {
    /** Drawing works only while the screen is recorded — without it nobody sees the strokes. */
    enable(on: boolean) {
      enabled = on;
      if (!on) pinned = false;
      live();
    },
    /** The bar's tool: picks it and pins drawing on; the same tool again lets go. */
    pin(next: DrawTool | null) {
      pinned = next !== null;
      if (next) tool = next;
      live();
    },
    /** ⌥ pressed or released while the focus is inside the recorder's bar. */
    hold(on: boolean) {
      held = on;
      live();
    },
    remove() {
      cancelAnimationFrame(raf);
      canvas.remove();
      window.removeEventListener("resize", size);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
      window.removeEventListener("blur", blur);
    },
  };
}
