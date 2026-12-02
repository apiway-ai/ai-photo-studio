import { faviconIco } from "@/lib/site-core/images";

export async function GET() {
  return new Response(new Uint8Array(await faviconIco()), { headers: { "Content-Type": "image/x-icon", "Cache-Control": "public, max-age=86400" } });
}
