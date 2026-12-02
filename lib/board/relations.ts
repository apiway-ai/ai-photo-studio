/**
 * A board's cards as what a `relation` / `tags` field with `board: "<id>"` chooses from (the payment's
 * request). Each card is called the way the board calls it now (its title template). Imported once by
 * `lib/records/setup.ts`. The board's store is loaded when asked, not here — the two stores read each other.
 */
import { appConfig } from "@/app.config";
import { boardsConfig } from "@/boards.config";
import { money } from "@/lib/i18n";
import { registerList } from "@/lib/records/extra";
import { relationKeys, renderLine, withComputed } from "@/lib/records/fields";

for (const board of boardsConfig) {
  registerList(
    `board:${board.id}`,
    async (scope) => {
      const [{ listCards }, { relationsFor }] = await Promise.all([import("./store"), import("@/lib/records/store")]);
      const cards = await listCards(scope, board, board.many ? "all" : null);
      if (!board.title) return cards.map((c) => ({ id: c.id, title: c.title, data: c.values }));
      // A card named by its tourist needs the tourists; a board pointing at itself would never end.
      const inner = await relationsFor(scope, relationKeys(board.fields).filter((k) => !k.startsWith("board:")));
      const defs = [...board.fields, ...(board.computed ?? [])];
      return cards.map((c) => ({ id: c.id, title: renderLine(board.title!, defs, withComputed(c.values, board.computed), { money, locale: appConfig.locale }, inner) || c.title, data: c.values }));
    },
    async (scope) => (await import("./store")).seedBoardExamples(scope, board),
  );
}
