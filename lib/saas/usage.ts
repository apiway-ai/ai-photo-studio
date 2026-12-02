/**
 * How the product counts what its plans limit — ONE line per limit of `plans.config.ts → gates`:
 *
 *   import { registerUsage } from "@/lib/app-billing/gates";
 *   registerUsage("items", (accountId) => countItems(accountId));
 *
 * The same counter feeds the Usage tab of the account page, the bar in its «Plan» card and `checkLimitNow`.
 * People in the account («team.seats») are counted by the kit itself. Imported once by the cabinet's layout.
 */
export {};
