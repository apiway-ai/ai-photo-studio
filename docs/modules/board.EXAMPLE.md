# Example — a travel agency's «Requests» board and «Tourists» table

A model to copy: change the names, the columns and the fields — not the board. Labels are written in the
app's language (English here). Four files; nothing else is needed.

## `records.config.ts` — the tourists

```ts
import { inDays, type RecordsConfig } from "@/lib/records/fields";

export const recordsConfig: RecordsConfig[] = [
  {
    kind: "tourists",
    path: "/app/tourists",
    noun: { one: "Tourist", many: "Tourists", add: "New tourist" },
    titleLabel: "Full name",
    fields: [
      { key: "phone", label: "Phone", type: "text", section: "Contacts" },
      { key: "email", label: "Email", type: "text", section: "Contacts" },
      { key: "source", label: "Where they came from", type: "select", options: ["Website", "Instagram", "Referral", "Returning"], section: "Contacts" },
      { key: "birth", label: "Date of birth", type: "date", section: "Documents" },
      { key: "passport", label: "Passport number", type: "text", section: "Documents" },
      { key: "passportExpires", label: "Passport valid until", type: "date", section: "Documents" },
      { key: "note", label: "Worth remembering", type: "textarea", section: "Notes" },
    ],
    columns: ["phone", "email", "passportExpires", "source"],
    limit: "tourists", // a gate of plans.config.ts: how many tourists a plan keeps
    exportFeature: "export", // a gate: «Download as a table» opens from some plan up
    // A function: the dates are counted on the day the account is made, not when the server started.
    examples: () => [
      { title: "Marina Sokolova", values: { phone: "+44 20 7946 0101", email: "marina@example.com", source: "Referral", passportExpires: inDays(120) } },
      { title: "Paul Gromov", values: { phone: "+44 20 7946 0155", email: "paul@example.com", source: "Website", passportExpires: inDays(900) } },
    ],
  },
];
```

## `boards.config.ts` — the requests

```ts
import type { BoardConfig } from "@/lib/board/config";
import { money } from "@/lib/i18n";
import { daysBetween, inDays, num, shortDate } from "@/lib/records/fields";

export const boardsConfig: BoardConfig[] = [
  {
    id: "requests",
    path: "/app/requests",
    noun: { one: "Request", many: "Requests", add: "New request" },
    columns: [
      { id: "new", name: "New request" },
      { id: "picking", name: "Picking a tour" },
      { id: "offer", name: "Offer sent" },
      { id: "booking", name: "Booking" },
      { id: "paid", name: "Paid" },
      { id: "done", name: "Tour done", kind: "success" },
      { id: "lost", name: "Refusal", kind: "refusal" },
    ],
    // The card is called by its tourist — nobody types a title.
    title: "{tourist}",
    fields: [
      // No section = the first row of the pop-up, beside «Stage». Four cells make a full row.
      { key: "tourist", label: "Tourist", type: "relation", kind: "tourists", required: true },
      { key: "adults", label: "Adults", type: "number", initial: 2 },
      { key: "children", label: "Children", type: "number", initial: 0 },
      { key: "destination", label: "Destination", type: "text", placeholder: "Turkey, Belek", span: 2, section: "Tour" },
      { key: "depart", label: "Departure", type: "date", section: "Tour" },
      { key: "nights", label: "Nights", type: "number", section: "Tour" },
      { key: "operator", label: "Tour operator", type: "text", span: 2, section: "Tour" },
      { key: "hotel", label: "Hotel", type: "text", span: 2, section: "Tour" },
      { key: "price", label: "Tour price", type: "money", section: "Money" },
      { key: "paid", label: "Paid", type: "money", section: "Money" },
      { key: "payDue", label: "Pay the rest by", type: "date", section: "Money" },
      // Offered while empty («Use $2,500»), never forced.
      { key: "commission", label: "Agency commission", type: "money", suggest: (v) => Math.round(num(v.price) * 0.1), section: "Money" },
      { key: "notes", label: "Wishes and agreements", type: "textarea", section: "Notes" },
    ],
    // Worked out from the fields: shown under their section, usable in the face and in hints.
    computed: [
      { key: "back", label: "Return", type: "date", section: "Tour", value: (v) => (typeof v.depart === "string" && num(v.nights) > 0 ? inDays(num(v.nights), v.depart) : null) },
      { key: "left", label: "Left to pay", type: "money", section: "Money", value: (v) => Math.max(0, num(v.price) - num(v.paid)) },
    ],
    // The card's face under its title. Parts are split by " · "; an empty part is dropped.
    face: ["{destination} · {depart}", "{price} · {adults} ad. + {children} ch.", "{reason}"],
    sum: "price",
    hints: (v, { today, column, related }) => {
      if (column.kind) return []; // nothing to chase once the tour is done or refused
      const out = [];
      const due = daysBetween(today, v.payDue);
      if (num(v.left) > 0 && typeof v.payDue === "string") out.push({ text: `Pay ${money(num(v.left))} by ${shortDate(v.payDue, "en", today)}`, alert: due !== null && due <= 3 });
      const soon = daysBetween(today, v.depart);
      if (soon !== null && soon >= 0 && soon <= 7) out.push({ text: soon === 0 ? "Departure today" : `Departure in ${soon} d.` });
      // Most countries want the passport valid for six months after the trip.
      const valid = daysBetween(typeof v.back === "string" ? v.back : today, related("tourist")?.data.passportExpires);
      if (valid !== null && valid < 183) out.push({ text: "Check the passport", alert: true });
      return out;
    },
    refusalReasons: ["Too expensive", "Chose another agency", "No answer", "Changed their mind"],
    limit: "requests",
    // A relation's value in an example = the TITLE of an example record above.
    examples: () => [
      { column: "new", values: { tourist: "Paul Gromov", adults: 2, children: 1, destination: "UAE, Dubai" } },
      { column: "booking", values: { tourist: "Marina Sokolova", adults: 2, children: 2, destination: "Turkey, Belek", depart: inDays(6), nights: 7, operator: "Anex", hotel: "Rixos Premium Belek", price: 3180, paid: 1500, payDue: inDays(2), commission: 318 } },
      { column: "paid", values: { tourist: "Paul Gromov", adults: 2, children: 0, destination: "Egypt, Sharm El Sheikh", depart: inDays(20), nights: 10, price: 2120, paid: 2120, commission: 212 } },
    ],
  },
];
```

## `app/app/requests/page.tsx` — the board's page

```tsx
import { pageTitle } from "@/apiway-kit/design-system";
import { AddCardButton } from "@/components/board/AddCardButton";
import { Board } from "@/components/board/Board";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { loadBoard } from "@/lib/board/store";

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const data = await loadBoard("requests");
  return (
    <CabinetShell active="requests" action={<AddCardButton {...data} />}>
      <h1 className={pageTitle + " mb-3"}>Requests</h1>
      <Board {...data} openId={(await searchParams).open} />
    </CabinetShell>
  );
}
```

## `app/app/tourists/page.tsx` — the table's page

```tsx
import { pageTitle } from "@/apiway-kit/design-system";
import { AddRecordButton } from "@/components/records/AddRecordButton";
import { RecordsTable } from "@/components/records/RecordsTable";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { loadRecords } from "@/lib/records/store";

export default async function TouristsPage() {
  const data = await loadRecords("tourists");
  return (
    <CabinetShell active="tourists" action={<AddRecordButton kind={data.kind} relations={data.relations} />}>
      <h1 className={pageTitle + " mb-3"}>Tourists</h1>
      <RecordsTable {...data} />
    </CabinetShell>
  );
}
```

Then: two items in `lib/saas/cabinet-nav.tsx` (`requests`, `tourists`), the two limits and the feature in
`plans.config.ts` → `gates` (`requests`, `tourists`, `export`), and their counters in `lib/saas/usage.ts`:

```ts
import { registerUsage } from "@/lib/app-billing/gates";
import { countCards } from "@/lib/board/store";
import { countRecords } from "@/lib/records/store";

registerUsage("requests", (accountId) => countCards(accountId, "requests"));
registerUsage("tourists", (accountId) => countRecords(accountId, "tourists"));
```

## More, still by config

### Payments of a request — a list that points at a card, a sum counted on the server

```ts
// records.config.ts — named by its request (nobody types a name), newest first
{
  kind: "payments",
  path: "/app/payments",
  noun: { one: "Payment", many: "Payments", add: "New payment" },
  titleLabel: "Payment",
  title: "{request}",
  fields: [
    { key: "request", label: "Request", type: "relation", board: "requests", required: true },
    { key: "amount", label: "Amount", type: "money", required: true },
    { key: "date", label: "Date", type: "date", initial: () => today() },
  ],
  columns: ["amount", "date"],
  sort: { by: "date", desc: true },
},

// lib/trip/register.ts, imported from lib/records/setup.ts — «paid» of a request = the sum of its payments
registerCardExtra("requests", async (scope) => {
  const rows = await query<{ card: string; paid: number }>(
    "select data->>'request' as card, sum((data->>'amount')::numeric)::float8 as paid from records where scope = $1 and kind = 'payments' group by 1",
    [scope],
  );
  return Object.fromEntries(rows.map((r) => [r.card, { paid: Number(r.paid) || 0 }]));
});
// boards.config.ts then reads it like a field: computed «left» = price − v.paid, hints, the export.
```

### A request's manager, a date offered on a move, a download

```ts
{ key: "manager", label: "Manager", type: "relation", list: "team" }, // the signed-in person by default
moveAsk: (column, v, { today }) => (column.id === "offer" ? { field: "nextContact", value: inDays(3, today), title: "When to call back?" } : null),
exportFeature: "export",
```

### A task board — boards and columns the customer makes (a Trello-like product)

```ts
// records.config.ts — the labels a card can carry
{
  kind: "labels",
  path: "/app/labels",
  noun: { one: "Label", many: "Labels", add: "New label" },
  titleLabel: "Name",
  fields: [{ key: "color", label: "Colour", type: "select", options: [{ value: "danger", label: "Red", tone: "danger" }, { value: "ok", label: "Green", tone: "ok" }, { value: "info", label: "Blue", tone: "info" }] }],
  columns: ["color"],
  examples: [{ title: "Urgent", values: { color: "danger" } }, { title: "Design", values: { color: "ok" } }],
},

// boards.config.ts
{
  id: "projects",
  path: "/app/projects", // the tiles; one board opens at /app/projects/<id>
  noun: { one: "Task", many: "Tasks", add: "New task" },
  many: { noun: { one: "Board", many: "Boards", add: "New board" }, limit: "boards", example: "Website launch (example)",
          presets: [{ id: "simple", name: "Simple", columns: ["To do", "Doing", "Done"] }, { id: "review", name: "With a review", columns: ["To do", "Doing", "Review", "Done"] }] },
  columns: [{ id: "todo", name: "To do" }, { id: "doing", name: "Doing" }, { id: "done", name: "Done", kind: "success" }],
  fields: [
    { key: "due", label: "Due", type: "date" },
    { key: "people", label: "Assignees", type: "tags", list: "team" },
    { key: "labels", label: "Labels", type: "tags", kind: "labels" },
    { key: "steps", label: "Checklist", type: "checklist" },
    { key: "about", label: "Description", type: "textarea" },
  ],
  face: ["{steps}"], // «2/4»
  chips: ["labels", "people"],
  due: "due",
  quickAdd: true,
  addTo: "bottom",
  comments: true,
  examples: () => [{ column: "doing", title: "Draw the home page", values: { due: inDays(1), labels: "Design", steps: "[x] List the blocks\n[ ] Draw the scheme" } }],
},
```

The two pages (tiles, one board) are in `docs/modules/board.md` → «Many boards». A single board with the
customer's own columns: leave `many` out and set `customColumns: true`.
