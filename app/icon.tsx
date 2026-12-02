import { iconImage } from "@/lib/site-core/images";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

/** The site's icon: its logo mark, or a monogram in the brand colour. */
export default function Icon() {
  return iconImage(512, { rounded: true });
}
