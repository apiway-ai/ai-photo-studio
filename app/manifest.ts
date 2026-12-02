import type { MetadataRoute } from "next";

import { site } from "@/lib/site-core/site";

export default function manifest(): MetadataRoute.Manifest {
  const { config, passport } = site();
  return {
    name: config.business.name,
    short_name: config.business.name.slice(0, 12),
    start_url: "/",
    display: "browser",
    background_color: passport.colors.light.bg,
    theme_color: passport.colors.light.bg,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
