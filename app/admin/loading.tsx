/**
 * The owner's side only. The site's own pages have NO loading screen (module.json `drops` takes the starter's out):
 * a visitor who came from a link or an ad gets the whole page in the first answer — behind a loading screen the
 * first screen stood hidden until the page's end arrived and React lifted the cover (owner, 2026-10-13).
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-app-plane p-6 text-center">
      <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent text-app-ink-muted motion-reduce:animate-none" />
      <p className="text-[15px] text-app-foreground">Loading…</p>
    </div>
  );
}
