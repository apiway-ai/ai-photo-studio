/**
 * CONFIG LAYER — what the product registers for its records and boards on the server (lib/records/extra.ts):
 * values counted from other tables, lists a relation chooses from, what happens after a save, how the
 * product's own example rows are removed. Imported once by `lib/records/store.ts`, so every page and every
 * server action sees it. Add the product's own lines at the bottom: one import of each built feature's
 * `register.ts` (the file where it calls `registerCardExtra`, `registerExamples` and the rest).
 */
// A board's cards as a relation's choices: `{ type: "relation", board: "requests" }`.
import "@/lib/board/relations";

import { currentUser } from "@/lib/app-auth/session";
import { accountPeople } from "@/lib/app-auth/team";
import { registerList } from "@/lib/records/extra";

/**
 * The account's people: `{ type: "relation", list: "team" }` — one (a manager), `{ type: "tags", list: "team" }` —
 * several (assignees). Whoever is signed in is the default choice of a NEW card.
 */
registerList("team", async (scope) => {
  if (!/^\d+$/.test(scope)) return [];
  const me = await currentUser().catch(() => null);
  return (await accountPeople(scope)).map((p) => ({ id: p.id, title: p.name.trim() || p.email, data: { default: p.id === me?.id ? 1 : null } }));
});
