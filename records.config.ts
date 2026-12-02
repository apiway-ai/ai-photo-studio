// The ONE place the product's tables of records are described: clients, tourists, students… — each a
// `kind` with its own fields and columns. The table, the search, the card's pop-up and the saving are
// ready (docs/modules/records.md); you only describe WHAT is kept. Labels are written in the app's language.
import type { RecordsConfig } from "@/lib/records/fields";

export const recordsConfig: RecordsConfig[] = [];
