// EXAMPLE DATA — a fictional service, so the preview is never empty. The agent replaces it with the
// person's own product from TZ.md (name, one sentence, audience) and sets `example: false`
// (`example: true` keeps it out of search and blocks publishing). What the site SAYS lives here; how it
// LOOKS is style.json. Schema: lib/site-core/schema.ts.
//
// `product` is the product's site: the home page, the «Product ▾» menu, a page per feature (/product/<slug>).
// Paste it from the spec's «Site» block AS IS — the texts are written by the spec's marketer, do not rewrite
// them. Prices are NOT here: they come from plans.config.ts (the home's "custom:pricing" and the /pricing page).
// Every feature's `shot` is a real screenshot of that screen of the cabinet with example data, taken with
// `node scripts/shots.mjs` into public/shots/ — until the file exists the site draws a stand-in window.
import type { SiteConfigInput } from "@/lib/site-core/schema";

export const siteConfig: SiteConfigInput = {
  example: true,
  business: {
    name: "AI Photo Studio",
    whatWeDo: "Studio product photos and a short video from one phone picture — for small online shops",
    logo: null,
    email: "hello@example.com",
    // The owner's networks ({ id: "instagram", url: "https://instagram.com/…" }) — round icons in the footer; none → no icons.
    platforms: [],
  },
  locale: { country: "US", languages: ["en"], currency: "USD" },
  domain: null,
  // The question form of the /contacts page (the only form of the site).
  leads: { to: ["telegram", "email"], email: "", fields: ["name", "email", "message"], cta: "" },
  product: {
    slogan: "Studio photos of your products without a studio",
    sub: "Take one photo of a product with your phone. Get a set of clean studio shots and a short video for your shop and social media.",
    features: [
      {
        slug: "photoshoot",
        icon: "Camera",
        menu: "Product photoshoot",
        line: "One phone photo in, a set of studio shots out",
        headline: "A whole photoshoot from one picture",
        text: "A studio, a photographer and a day of retouching cost more than most small shops earn on a new product. Upload one photo and get angles, close-ups and scenes in good light — or a clean white background for a marketplace.",
        bullets: [
          "Angles, close-ups and lifestyle scenes from one photo",
          "A white studio background for marketplace listings",
          "Choose how many shots you need before you start",
        ],
        before: "A new product waits a week for a photographer",
        after: "The product page has its photos the same day",
        shot: "/shots/photoshoot.png",
        shotCaption: "Six shots made from one phone photo of a ceramic mug",
      },
      {
        slug: "reel",
        icon: "Film",
        menu: "Reels",
        line: "A short video from your shots, ready for social media",
        headline: "A video for every product, not only for the bestsellers",
        text: "Short videos sell better than pictures, but nobody films every product. Pick a few shots and get a vertical video with motion and music, ready to post.",
        bullets: [
          "Pick the shots — the video is made from them",
          "Vertical format for Reels, Shorts and stories",
          "Music included, no editing needed",
        ],
        before: "Only three products of a hundred ever get a video",
        after: "Every new product goes out with its own short video",
        shot: "/shots/reel.png",
        shotCaption: "A 10-second vertical video made from four shots",
      },
      {
        slug: "library",
        icon: "Images",
        menu: "Library",
        line: "Every photo and video kept in one place",
        headline: "All your product pictures, found in seconds",
        text: "Pictures spread over phones, chats and folders get lost. Every source photo, shot and video stays in your library, ready to download again.",
        bullets: [
          "Source photos, shots and videos side by side",
          "Download any picture again at full size",
          "Nothing expires while your account is open",
        ],
        shot: "/shots/library.png",
        shotCaption: "The library: source photos and the shots made from them",
      },
    ],
    faq: [
      { q: "Do I need a good camera?", a: "No. A clear phone photo of the product in daylight is enough." },
      { q: "Can I try it before paying?", a: "Yes — every plan starts with a free trial. You pay only if you stay." },
      { q: "Who owns the pictures?", a: "You do. Use them on your site, in marketplaces and in ads." },
      { q: "Can I cancel any time?", a: "Yes, in your account, in two clicks. Your library stays available until the end of the paid period." },
    ],
    cta: { title: "Make the photos for your next product today", text: "Sign up, upload one photo and get your first shots in minutes.", button: "Start free" },
    // One or two free-licence photos of the niche (https addresses or files in public/): the first stands above «was → now», the second lies under the final call to action.
    photos: [],
  },
  steps: [
    { title: "Sign up with your email", text: "A code to your inbox — no password to remember." },
    { title: "Upload one product photo", text: "Taken with your phone, in daylight, the whole product in the frame." },
    { title: "Download your shots and video", text: "Studio shots in minutes, a short video from them with one more click." },
  ],
  services: [],
  portfolio: [],
  reviews: [],
  team: [],
  clients: [],
  gallery: [],
  home: ["custom:saas-hero", "custom:audience", "custom:features", "steps", "custom:pricing", "faq", "custom:start"],
  titles: { steps: "Start in three steps" },
  seo: {
    home: { query: "AI product photography", description: "Studio product photos and short videos from one phone picture. For small online shops. Free trial on every plan." },
  },
};
