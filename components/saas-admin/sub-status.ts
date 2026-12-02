import type { StatusTone } from "@/apiway-kit/design-system";

/** A subscription's status in the owner's words (pass the label through `t`). Shared by the list and the customer's card. */
export const SUB_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "ok" },
  trialing: { label: "Trial", tone: "info" },
  past_due: { label: "Past due", tone: "warn" },
  canceled: { label: "Canceled", tone: "neutral" },
};
