#!/usr/bin/env node
/**
 * Screenshots of the product for its site: signs in to the RUNNING app, opens the cabinet's screens at 1440×900 and
 * saves them into public/shots/<name>.png — the pictures the home page and the feature pages show in a browser window.
 *
 *   node scripts/shots.mjs --email you@example.com home=/app summaries=/app/summaries follow-ups=/app/tasks
 *
 *   --url   the running app (default http://localhost:3000)
 *   --email an account whose cabinet shows the example data (it is created if it does not exist)
 *   --code  the sign-in code, when you already have it; otherwise the script asks for it — or reads it from
 *   --log   the dev server's log file (`npm run dev > dev.log`): locally the code is printed there
 *   name=/path  one or more: `home` is the first screen's picture, the others are named after a feature's slug
 *               (site.config.ts → product.features[].slug) and show that feature's screen
 *   Steps before the shot — add them to the path with «@», in order (quote the whole argument):
 *     "card=/app/requests@click=Marina Sokolova"      press what shows this text (a card, a button, a tab)
 *     "phone=/app/pages/1@click=css:[data-phone]"     press by a CSS selector
 *     "list=/app/chains@click=Filter@wait=800"        wait so many milliseconds
 *     "learn=/s/AbC123@anon"                          a page outside the cabinet, opened as a visitor without the session
 *
 * It needs the `puppeteer` package, which is NOT a dependency of the app — install it beside the app for the shot
 * only: `npm install --no-save puppeteer`.
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";

const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? "") : fallback;
};
const base = flag("url", "http://localhost:3000").replace(/\/+$/, "");
const email = flag("email");
// "name=/path@click=Text@wait=500" → [name, path, steps].
const shots = args
  .filter((a) => /^[a-z0-9][a-z0-9-]*=\//.test(a))
  .map((a) => {
    const [where, ...steps] = a.slice(a.indexOf("=") + 1).split("@");
    return [a.slice(0, a.indexOf("=")), where, steps];
  });
if (!email || !shots.length) {
  console.error("Usage: node scripts/shots.mjs --email you@example.com home=/app <feature-slug>=/app/<screen> …");
  process.exit(1);
}

// An optional tool, loaded by name so the app does not depend on it.
const tool = "puppeteer";
const puppeteer = await import(tool).then((m) => m.default, () => null);
if (!puppeteer) {
  console.error("The screenshots need the «puppeteer» package. Install it for this run only:\n\n  npm install --no-save puppeteer\n\nand start the script again.");
  process.exit(1);
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function codeFor() {
  if (flag("code")) return flag("code");
  const log = flag("log");
  if (log) {
    // The local server prints the letter with the code: the last six digits on a line with this email.
    for (let i = 0; i < 20; i++) {
      const line = readFileSync(log, "utf8").split("\n").filter((l) => l.includes(email)).at(-1) ?? "";
      const code = /\b(\d{6})\b/.exec(line)?.[1];
      if (code) return code;
      await sleep(500);
    }
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const code = (await rl.question(`The sign-in code sent to ${email}: `)).trim();
  rl.close();
  return code;
}

const out = path.join(process.cwd(), "public", "shots");
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(`${base}/login?next=/app`, { waitUntil: "networkidle2" });
  if (new URL(page.url()).pathname.startsWith("/login")) {
    await page.type("#email", email);
    await page.click('button[value="requestLoginCode"]');
    await page.waitForSelector("#code", { timeout: 30000 });
    await page.type("#code", await codeFor());
    await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2" }), page.click('button[value="confirmCode"]')]);
  }
  for (const [name, where, steps] of shots) {
    // «@anon»: a visitor's page — a fresh window with no session.
    const anon = steps.includes("anon") ? await browser.createBrowserContext() : null;
    const view = anon ? await anon.newPage() : page;
    if (anon) await view.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await view.goto(base + where, { waitUntil: "networkidle2" });
    await sleep(600);
    for (const step of steps) {
      const value = step.slice(step.indexOf("=") + 1);
      if (step.startsWith("wait=")) await sleep(Number(value) || 500);
      if (!step.startsWith("click=")) continue;
      // By a CSS selector («css:…») or by the words on it — compared without case: a theme may draw buttons in capitals.
      const hit = value.startsWith("css:")
        ? await view.$(value.slice(4))
        : await view.evaluateHandle((text) => {
            const want = text.trim().toLowerCase();
            const all = [...document.querySelectorAll("button, a, [role=button], [role=tab], [role=radio], [role=menuitem], tr, summary, label")];
            const own = (el) => (el.innerText || "").trim().toLowerCase();
            return all.find((el) => own(el) === want) ?? all.filter((el) => own(el).includes(want)).sort((a, b) => own(a).length - own(b).length)[0] ?? null;
          }, value);
      const el = hit?.asElement?.();
      if (!el) {
        console.error(`${name}: nothing to press for «${value}»`);
        process.exitCode = 1;
        continue;
      }
      await el.click();
      await sleep(700);
    }
    const file = path.join(out, `${name}.png`);
    await view.screenshot({ path: file });
    console.log(`${where} → public/shots/${name}.png`);
    if (anon) await anon.close();
  }
} finally {
  await browser.close();
}
