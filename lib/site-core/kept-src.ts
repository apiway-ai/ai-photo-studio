/**
 * On the PUBLISHED site a picture of the site's own carries the moment this server started in its address: a new
 * version is a new server, so under one address the bytes never change and the CDN and the browser may keep them
 * for good (next.config.ts). Without it every visitor's picture went back to the app to be checked — the first
 * screen's photo came a second late (owner, 2026-10-13: «для рекламы это вообще не годится»). The preview keeps
 * the bare address: the editor and the deck's publish read it.
 * ponytail: the stamp is the server's start, not the file's hash — a restart asks the CDN for the pictures once more.
 */
const STARTED = Date.now().toString(36);
export const keptSrc = (src: string, slot = process.env.APIWAY_SLOT, env = process.env.NODE_ENV) => (env === "production" && slot !== "preview" && src.startsWith("/content/") && !src.includes("?") ? `${src}?v=${STARTED}` : src);
