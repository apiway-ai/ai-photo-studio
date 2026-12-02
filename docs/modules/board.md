# Board — a kanban you configure, not write

A board of cards in columns for ANY product: requests, orders, candidates, lessons, tickets, tasks. You
describe it in `boards.config.ts`; the board itself — dragging, the card's pop-up, saving, the phone view,
example cards — is ready. It covers both shapes: a **pipeline** with fixed stages (a CRM) and a **task board**
whose columns and boards the customer makes (a Trello-like product). Needs the `records` module (its fields,
its pop-up, its access door).

**Do NOT write your own board, card pop-up or drag-and-drop.** If the product needs a pipeline or task boards,
it is this module with another config. A full, working model to copy: `docs/modules/board.EXAMPLE.md` (or
`EXAMPLE.md` in the project root) — a travel agency: requests board + tourists table, and a task board.

## Connect it in 10 lines

1. Describe the board in `boards.config.ts` (and the lists it links to in `records.config.ts`).
2. The page — put it where the product's screens live (a service for clients: `app/app/<name>/page.tsx`):

```tsx
export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const data = await loadBoard("requests"); // lib/board/store — the signed-in account's cards
  return (
    <CabinetShell active="requests" action={<AddCardButton {...data} />}>
      <h1 className={pageTitle + " mb-3"}>Requests</h1>
      <Board {...data} openId={(await searchParams).open} />
    </CabinetShell>
  );
}
```

3. The rail item in `lib/saas/cabinet-nav.tsx` (the owner's own tool: `lib/nav.tsx`).
4. The migrations are already there (`db/migrations/250_board.sql`, `251_…`, after the records' ones) — add none.

## The config (`boards.config.ts`, type `BoardConfig` in `lib/board/config.ts`)

- `id`, `path` (the page), `noun` (`one`, `many`, `add` = the button «New …»).
- `columns` — in order: `{ id, name, kind? }`. `kind: "success"` / `"refusal"` mark the closing columns (they
  stand at the end of the same row like any other). Ids are stored — rename names freely, never ids.
- `customColumns: true` — the ACCOUNT makes its own columns: «+ Column» at the end of the row, a column's ⋯
  menu (rename, closing column, delete — its cards move to the first column), dragging a column by its head.
  `columns` are then only the starting set.
- `many` — SEVERAL boards of this kind per account (projects): see «Many boards» below.
- `title` — a template over the fields (`"{client}"`): the card is named by it and nobody types a title.
  Leave it out and the pop-up starts with a «Title» field.
- `fields` — the pop-up's fields, the same shapes as in `records.config.ts` (docs/modules/records.md → the
  table of types): `relation` to a record kind (the person can also type a NEW one right in the card), to
  another board's cards (`board:`), to the account's people (`list: "team"`); `tags` — several labels or
  assignees; `checklist`; `readOnly`, `hidden`; `section`, `span`, `required`, `initial`, `suggest`.
- `computed` — values worked out from the fields («left to pay»): shown under their section, usable below.
- `face` — 0–4 lines of the card under its title, each a template: `"{destination} · {depart}"`. Values are
  formatted by their type; a part whose fields are empty is dropped. `{reason}` = why it was refused; a
  `checklist` field prints «2/4».
- `chips` — `tags` and toned `select` fields drawn as coloured pills above the card's title (labels, people).
- `due` — the `date` field that is the card's deadline: its chip is red once the day has passed (never in a
  `success` column) and yellow on the day.
- `sum` — the money field a column adds up (leave out: no totals).
- `hints` — a small function `(values, { today, column, related }) => [{ text, alert? }]`: lines on the card
  that ask for attention («pay by 5 Oct», «check the passport»). `related("client")` gives the linked record.
- `refusalReasons` — given, a drop on a refusal column asks why.
- `moveAsk` — `(column, values, { today }) => ({ field, value, title, text? }) | null`: a card that ENTERS a
  column is offered a value for one field (the next contact date after «Offer sent», a comment on
  «Returned») in a small dialog — confirm, change or skip.
- `quickAdd: true` — a line «+ New …» at the bottom of every column: a title, Enter, the card is there (the
  board must have a typed title — no `title` template). `addTo: "bottom"` — a card that enters a column
  lands at its end (a task list); the default is on top (the newest request first).
- `comments: true` — notes with an author and a time under the card's fields, saved at once.
- `limit` — a gate key of `plans.config.ts`: how many cards a plan keeps (examples do not count). At the
  limit the pop-up says so and shows «Upgrade».
- `exportFeature` — a gate key: «Download as a table» above the board (the stage, the fields, the refusal
  reason). Leave out and the board has no download.
- `examples` — cards a new account starts with (the «These are examples» notice with «Remove examples»
  appears by itself). **With dates write a function**: `examples: () => [{ … inDays(5) }]` — counted on the day
  the account is made. A relation's value = the TITLE of an example record; `reason` — for a refusal column.

A mistake in the config is printed in the server log on start (`[boards.config] …`).

## Many boards — `many` (projects, pipelines the customer creates)

```ts
many: { noun: { one: "Board", many: "Boards", add: "New board" }, limit: "boards", example: "Website launch (example)",
        presets: [{ id: "simple", name: "Simple", columns: ["To do", "Doing", "Done"] }] },
```

`path` is then the page of the boards' TILES, and one board opens at `<path>/<id>`. Each board has its own
name, columns (always the account's own) and cards. `limit` counts boards; `presets` are the column sets «New
board» offers (none = `columns`); the `examples` cards go to one example board named `example`.

```tsx
// app/app/projects/page.tsx — the tiles
const data = await loadBoards("projects");
<CabinetShell active="projects" action={<NewBoardButton board="projects" />}>
  <h1 className={pageTitle + " mb-3"}>Boards</h1>
  <BoardsGrid {...data} />
</CabinetShell>

// app/app/projects/[id]/page.tsx — one board
const data = await loadBoardOf("projects", (await params).id);
if (!data) notFound();
<CabinetShell active="projects" back={{ href: "/app/projects", label: "Boards" }} action={<AddCardButton {...data} />}>
  <h1 className={pageHeading}>{data.instance?.name}</h1>
  <Board {...data} refreshEvery={20} />
</CabinetShell>
```

Usage of the limit: `registerUsage("boards", (accountId) => countBoards(accountId, "projects"))`.

## How it behaves

- All columns stand in ONE row and share the width; when they do not fit the board scrolls sideways — a
  column never drops to a second row. A column's name and a card's title wrap; nothing is cut with «…».
- Drag a card inside a column or to another one: the side of the target card you release on decides
  before/after. The board moves at once; a failed save puts the card back and says so.
- An empty column shows a thin «Drop a card here».
- A card opens in the WIDE pop-up: fields in up to four columns by section, the title and the buttons stay in
  place, Save and Delete inside, the stage is changed there too. `<Board openId={id}>` opens a card from a link.
  What is being typed survives a refresh of the board behind the pop-up.
- **Saving merges**: keys of the card's data that the config does not list are kept — the product's own code
  may keep its values on a card. A save refreshes the whole cabinet (a «Today» page, the tiles).
- `<Board refreshEvery={20}>` re-reads the board every 20 seconds (never while something is dragged) — for
  boards several people work on.
- On a phone: one stage at a time — stage chips with counts, the cards as a list, «Move to…» on a card.

## The page's own additions

- `cardExtra` (a prop of `<Board>` and `<AddCardButton>`) — a block inside the card under its fields (a list
  of payments, a warning): ready nodes by card id from a server page, or a function
  `({ card, values, relations }) => …` from a client component (it sees the values as they are typed).
- `show(board, card, column, relations)` + `<CardFace shown={…} onOpen={…} />` (`components/board/Board.tsx`) —
  the card as the board draws it, for your own list of cards («My tasks»: `listCards(scope, board, "all")`
  gives the cards of every board of a `many` kind).
- Values counted from other tables («paid» = the sum of payments): `registerCardExtra` in
  `lib/records/setup.ts` (docs/modules/records.md) — `computed`, `hints` and the export see them.
- Another list pointing at a card (a payment's request): in `records.config.ts`
  `{ key: "request", type: "relation", board: "requests" }`.

## Data (`db/migrations/250_board.sql`, `251_board_custom.sql`)

`board_cards` — one table for every board: `scope` (whose data), `board` (the config's id), `instance_id`
(which board of a `many` kind), `column_id`, `position`, `title`, `amount` (the `sum` field, for totals),
`data` (the fields), `reason`, `is_example`. `board_instances` — the boards an account created.
`board_columns` — the columns an account made (`key` is what a card's `column_id` holds).
**Every query is filtered by `scope`**, which comes from `dataScope()` in `lib/records/access.ts` — in a
service sold to clients that is the signed-in customer's account, in the owner's own tool it is `"team"`.
Never pass a scope from the browser, never query these tables without it.

## Extend

- Server actions: `lib/board/actions.ts` (`saveCard`, `quickCard`, `moveCard`, `deleteCard`, `exportCards`;
  columns: `addColumn`, `updateColumn`, `moveColumn`, `deleteColumn`; boards: `createBoard`, `renameBoard`,
  `deleteBoard`) — each asks `dataScope()` first.
- A card made by server code that is not a customer's action (a student's answer, a webhook, a public form):
  `createCard(scope, boardId, { column?, instance?, title?, values })` in `lib/board/store.ts` — it lands where
  every card that enters a column lands. `scope` is the account your code already knows, never the browser's.
- Reading for another screen (a «Today» page, a counter): `listCards(scope, board)`, `countCards(scope, id)`,
  `listBoards(scope, board)`, `columnsFor(scope, board, instance)` in `lib/board/store.ts`; the plan's usage:
  `registerUsage("requests", (accountId) => countCards(accountId, "requests"))`.
- A field type or a look the config cannot express: add it to the module's component for everyone — do not
  fork the board into the product.
