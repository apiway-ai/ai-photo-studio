import { iconImage } from "@/lib/site-core/images";

/** Android crops a maskable icon to its own shape — the mark keeps a 20% safe zone, no rounded corners. */
export function GET() {
  return iconImage(512, { maskable: true });
}
