import { submitLead } from "@/lib/site-core/requests";

/**
 * Where the site's forms post. A plain HTML post that answers with a redirect back to the page
 * (?lead=sent|invalid-phone|…&form=<id>#<id>) — works without JavaScript and across updates.
 */
export async function POST(request: Request) {
  // Anything that is not a form (a scanner's JSON, an empty body) is refused here: it used to throw, answer 500
  // and put an error into the owner's list for every such request.
  const data = await request.formData().catch(() => null);
  if (!data) return new Response(null, { status: 400 });
  const back = String(data.get("page") ?? "/");
  const form = String(data.get("form") ?? "lead").replace(/[^\w-]/g, "").slice(0, 40) || "lead";
  const outcome = await submitLead(data, request.headers).catch((e) => {
    console.error("[site lead]", e);
    return "error" as const;
  });
  const path = back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") ? back.split(/[?#]/)[0] : "/";
  return new Response(null, { status: 303, headers: { Location: `${path}?lead=${outcome}&form=${form}#${form}` } });
}
