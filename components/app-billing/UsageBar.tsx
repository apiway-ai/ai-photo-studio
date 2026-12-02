import { t } from "@/lib/app-billing/t";

/**
 * «Used X of Y» with a bar: black while there is room, amber from 80%, red at the limit. Unlimited — the number
 * alone. One look everywhere a limit is shown (the «Plan» card, the Usage tab, the current plan's card).
 */
export function UsageBar({ label, used, limit, locale }: { label: string; used: number; limit: number | null; locale?: string }) {
  const n = (v: number) => new Intl.NumberFormat(locale || "en").format(v);
  const share = limit === null ? 0 : limit <= 0 ? 1 : Math.min(1, used / limit);
  const tone = share >= 1 ? "bg-app-danger-soft" : share >= 0.8 ? "bg-app-warn" : "bg-app-primary";
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[12px]">
        <span className="min-w-0 truncate text-app-ink-muted" title={label}>{label}</span>
        <span className="whitespace-nowrap font-medium text-app-foreground">
          {limit === null ? `${n(used)} · ${t("No limit")}` : t("{used} of {limit}", { used: n(used), limit: n(limit) })}
        </span>
      </div>
      {limit === null ? null : (
        <div className="h-1.5 overflow-hidden rounded-full bg-app-edge" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)}>
          <div className={"h-full rounded-full " + tone} style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
