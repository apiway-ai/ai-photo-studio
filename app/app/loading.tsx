/**
 * The product's own side (/app/…): painted the moment a link is clicked, while the screen's data is coming. The
 * landing and the other public pages have no loading screen — a visitor's page comes whole (site-core's module.json
 * `drops` takes the starter's root one out).
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent text-app-ink-muted motion-reduce:animate-none" />
      <p className="text-[15px] text-app-foreground">Loading…</p>
    </div>
  );
}
