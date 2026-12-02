# Records — a table of records you configure, not write

A list of anything the product keeps: clients, tourists, students, suppliers, properties, requests, tags. You
describe each list (a `kind`) in `records.config.ts`; the table, the search, filters, the card's pop-up, saving,
example rows and «Download as a table» are ready. The `board` module uses the same fields and the same pop-up,
and its `relation` fields point at these records (the request's tourist).

**Do NOT write your own table, card pop-up or form for a list of records.** A full model to copy is in
`docs/modules/board.EXAMPLE.md` (or `EXAMPLE.md` in the project root).

## Connect it in 10 lines

1. Describe the list in `records.config.ts`.
2. The page — where the product's screens live (a service for clients: `app/app/<name>/page.tsx`):

```tsx
export default async function TouristsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const data = await loadRecords("tourists"); // lib/records/store — the signed-in account's records
  return (
    <CabinetShell active="tourists" action={<AddRecordButton kind={data.kind} relations={data.relations} />}>
      <h1 className={pageTitle + " mb-3"}>Tourists</h1>
      <RecordsTable {...data} openId={(await searchParams).open} />
    </CabinetShell>
  );
}
```

3. The rail item in `lib/saas/cabinet-nav.tsx` (the owner's own tool: `lib/nav.tsx`).
4. The migrations are already there (`db/migrations/240_records.sql`, `241_…`) — add none.

## The config (`records.config.ts`, type `RecordsConfig` in `lib/records/fields.ts`)

- `kind` (stored — never rename one that holds data), `path` (the page), `noun` (`one`, `many`, `add`),
  `titleLabel` (the label of the record's name: «Full name», «Company»).
- `title` — a template over the fields (`"{request}"`): the record is named by it and nobody types a name (a
  payment is called by its request). Leave it out and the pop-up starts with the name field.
- `fields` — `key`, `label`, `type`, `options`, `section`, `span` (1–4), `required`, `initial` (a value or
  `() => today()`), `suggest`, `readOnly` (shown, never edited in the pop-up — the product's code writes it),
  `hidden` (not in the pop-up at all; still a column, a filter and a line of the export). Types:

  | type | what it is |
  |---|---|
  | `text` `textarea` `number` `money` `date` | as they read |
  | `datetime` | a day with a time |
  | `email` `url` | checked on save («Check: Email»); a `url` without `https://` gets it |
  | `switch` | yes / no |
  | `select` | one of `options`; an option with a `tone` (`{ value, label, tone: "ok" }`) is drawn as a coloured pill |
  | `relation` | ONE linked thing: `kind: "tourists"` (a record), `board: "requests"` (a card of a board), `list: "team"` (a person of the account) |
  | `tags` | SEVERAL linked things as pills — labels (`kind: "labels"`; a label's `color` field holding a tone colours its pill), assignees (`list: "team"`) |
  | `checklist` | items with a tick, a new one added with Enter; a line template prints «2/4» |

  Tones are the kit's `StatusPill` ones: `ok · warn · danger · info · scheduled · neutral · solid`.
- `computed` — values worked out from the fields (and from the server's extra values, below).
- `columns` — the field keys the table shows after the name. On a phone the name and the first one stay.
- `sort` — `{ by: "date", desc: true }`; `by: "created"` = the newest first. Without it the list goes by name.
- `filters` — field keys the table can be narrowed by: a «Status: all» list per key beside the search (a
  select's options, a link's choices, otherwise the values the rows hold).
- `emptyText` — what an empty table says when nobody adds these by hand (requests from a form).
- `quick` — one action right in the row: `{ label: "Done", done: "Marked as done", when: (v) => v.status !== "done", set: { status: "done" } }`.
- `comments: true` — notes with an author and a time under the card's fields, saved at once.
- `limit` — a gate key of `plans.config.ts`: how many records a plan keeps (examples do not count).
- `exportFeature` — a gate key that opens «Download as a table»; leave out and everyone has it.
- `examples` — rows a new account starts with. **With dates write a function** — `examples: () => [{ … inDays(5) }]`
  — so they are counted on the day the account is made, not when the server started. A `relation` / `tags`
  value = the TITLE of an example record or card it points at (`tags: "Urgent,Design"`); what it points at is
  seeded first.

## How it behaves

- The table takes the full width. A long value wraps — an email, a long name — nothing is cut with «…».
- Search looks through the name and every field. A row opens the WIDE pop-up (fields in up to four columns
  by section; Save and Delete inside). `openId` opens a record from a link (`?open=<id>`).
- **Saving merges**: keys of the row's data that the config does not list are kept — the product's own code may
  keep its values on a record (a chat id, a link key) without a side table.
- A save refreshes the whole cabinet, not one page: a new tourist is on the board and on «Today» at once.
- «These are examples» with «Remove examples» appears while example rows are there; the button removes the
  example records, the example board cards and boards, AND what the product registered with `registerExamples`.
- «Download as a table» carries the fields, the computed values and the server's extra values; examples are
  not in the file (the button says so while there is nothing else).
- A paid feature closed on the plan shows where to upgrade; the limit says so in the pop-up with «Upgrade».

## The page's own additions (props of `<RecordsTable>`)

- `extraColumns` + `extraCells` — ready cells the page makes on the server, by row id (a link with «Copy», a
  way to the record's own page): `extraColumns={[{ key: "link", label: "Link", phone: true }]}`,
  `extraCells={{ [row.id]: { link: <CopyLink … /> } }}`. A press inside such a cell does not open the card.
- `recordExtra` — a block inside the card under its fields: ready nodes by record id (from a server page) or a
  function of the record (from a client component).
- `<RecordEditor fixed={{ course: id }} onSaved={…}>` / `<AddRecordButton fixed={…}>` — a record opened from
  its parent's screen: `fixed` values are sent on save and not shown as fields.

## What the product registers on the server — `lib/records/setup.ts` (see `lib/records/extra.ts`)

One file, imported by the store, so pages and actions both see it. Put the lines into `lib/<feature>/register.ts`
and import that file from `setup.ts`.

- `registerRecordExtra(kind, async (scope, rows) => ({ [id]: { trips: 3 } }))`, `registerCardExtra(board, …)` —
  read-only values counted from OTHER tables. `computed`, `hints`, the pop-up's worked-out lines and the export
  see them; to show one as a column or on a card's face give it a `computed` line (`value: (v) => v.trips`).
- `registerList("team", async (scope) => [{ id, title, data }])` — what `list: "team"` chooses from. In the Web
  App kit «team» (the account's people, the signed-in one as the default of a new card) is already registered.
- `registerRecordSaved(kind, async (scope, id) => …)` — what else happens after a record is added or changed.
- `registerExamples(name, async (scope) => …)` — how your OWN tables lose their example rows on «Remove
  examples». Seed them with `if (await seedOnce(scope, "lessons")) …` (`lib/records/store.ts`) and show
  `<ExamplesNotice />` on your screen — one button then removes everything.

## Server code that is not a customer's action

- `insertRecord(scope, kind, { title?, values })` (`lib/records/store.ts`) — a record made by a public form, a
  bot, a webhook. `scope` is the account the page belongs to — your code knows it, the browser never sends it.
  Ask the plan yourself (`checkLimit(scope, key, used)` of app-billing) — there is no signed-in user here.
- **A page for someone without an account** (a student, a client, a guest): `recordLink(scope, kind, id)` gives
  the record's unguessable key — put it into the address (`app/s/[key]/page.tsx`, any top-level route is
  public); the page and its server actions call `recordByKey(key)` first and read or change only what hangs on
  that record. The key is the whole right: nothing else comes from the browser.

## Whose data — `lib/records/access.ts` (the one door)

Every read and every change of records and board cards asks this file: `dataScope()` (whose data),
`limitCheck(key, used)`, `featureCheck(key)`, `actorName()` (a comment's author). Two versions exist, and the
kit puts the right one in:

- the owner's own tool (CRM, a team's app): everyone Apiway lets in shares one set — scope `"team"`, no plans;
- a service sold to clients (the Web App kit): the scope is the signed-in customer's ACCOUNT
  (`user.accountId` — invited teammates share it), limits and features come from `plans.config.ts` → `gates`.

`limitCheck` / `featureCheck` answer `{ ok, upgradeHref }` and never redirect — use them in YOUR server actions
that return a result to a client component (`requireFeature` of app-billing redirects: it is for pages).

Never take a scope from the browser, never query `records` without `scope`. If the product moves from «for
my team» to «for clients», this file is the only thing that changes.

## Data (`db/migrations/240_records.sql`, `241_records_links_comments.sql`)

`records` — one table for every list: `scope`, `kind`, `title`, `data` (the fields), `is_example`.
`data_seeds` — «examples were already put here once», so examples a person removed never come back.
`record_links` — a record's key for a page without an account. `card_comments` — the comments.

## Extend

- Server actions: `lib/records/actions.ts` (`saveRecord`, `deleteRecord`, `quickRecord`, `exportRecords`,
  `removeExamples`, `listComments`, `addComment`).
- Reading for another screen: `listRecords(scope, kind)`, `listRecordsFull` (with the extra values),
  `countRecords(scope, kind)` in `lib/records/store.ts`; the plan's usage:
  `registerUsage("tourists", (accountId) => countRecords(accountId, "tourists"))`.
- The shared pop-up for your own card-like thing: `CardDialog` + `FieldsForm` in
  `components/records/CardDialog.tsx` — give it a list of fields, not a hand-written form. Pills of a value:
  `pillsOf` + `Pills` in `components/records/Pills.tsx`; the comments block: `components/records/Comments.tsx`.
