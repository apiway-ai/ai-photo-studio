import { btnCard, btnRow, card, panelTitle, StatusPill } from "@/apiway-kit/design-system";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { appUrl, publishedUrl } from "@/lib/app-url";
import { isAdmin } from "@/lib/saas-admin/access";
import { landingState, type LandingNote } from "@/lib/saas-admin/landing";
import { t } from "@/lib/saas-admin/t";

const BADGE: Record<string, { label: string; tone: "ok" | "info" | "warn" }> = {
  own: { label: "yours", tone: "ok" },
  rewritten: { label: "rewritten by AI", tone: "info" },
  ai: { label: "written by AI", tone: "warn" },
  generated: { label: "has a generated picture", tone: "warn" },
};

function Notes({ notes, tone }: { notes: LandingNote[]; tone: "danger" | "warn" }) {
  return (
    <ul className="grid gap-2.5 text-[13px]">
      {notes.map((n, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span aria-hidden="true" className={"mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full " + (tone === "danger" ? "bg-app-danger-soft" : "bg-app-warn")} />
          <span className="min-w-0 text-pretty [overflow-wrap:anywhere]">
            {n.text}
            {n.where ? <span className="text-app-ink-muted"> · {n.where}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The site customers come from: can it be published, what is left to fix, and how much of it is the owner's own words. */
export default async function LandingPage() {
  if (!(await isAdmin())) return <AdminOnly active="landing">{null}</AdminOnly>;
  const s = landingState();
  const address = publishedUrl() || appUrl();
  const inApiway = process.env.APIWAY_APP_SETTINGS_URL?.trim();
  return (
    <AdminOnly active="landing">
      <h1 className="sr-only">{t("Landing")}</h1>
      <div className="grid gap-4">
        <section className={card + " flex flex-wrap items-center justify-between gap-x-6 gap-y-3"}>
          <div className="min-w-[240px] flex-1">
            <h2 className={panelTitle}>{t("Your site")}</h2>
            <p className="mt-1 max-w-[720px] text-pretty text-[13px] text-app-ink-muted">
              {t("The page people see before they sign up: what the service does, the plans, the questions. Texts and pictures are changed in Apiway — open this app in App Factory and edit right on the page.")}
            </p>
            {address ? <p className="mt-2 text-[13px] [overflow-wrap:anywhere]">{address.replace(/^https?:\/\//, "")}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href="/" target="_blank" rel="noopener noreferrer" className={btnRow}>{t("Open the site")}</a>
            {inApiway ? <a href={inApiway} target="_blank" rel="noopener noreferrer" className={btnCard}>{t("Edit in Apiway")}</a> : null}
          </div>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={panelTitle}>{s.ready ? t("Ready to publish") : t("Before publishing")}</h2>
              <StatusPill tone={s.ready ? "ok" : "danger"} size="row">{s.ready ? t("Nothing blocks it") : t("To fix: {n}", { n: s.blocking.length })}</StatusPill>
            </div>
            {s.blocking.length ? (
              <div className="mt-3">
                <Notes notes={s.blocking} tone="danger" />
              </div>
            ) : (
              <p className="mt-2 text-pretty text-[13px] text-app-ink-muted">{t("Your own texts are in, nothing blocks publishing.")}</p>
            )}
            {s.warnings.length ? (
              <>
                <h3 className="mb-2 mt-5 text-[13px] font-medium text-app-foreground">{t("Worth a look")}</h3>
                <Notes notes={s.warnings} tone="warn" />
              </>
            ) : null}
          </section>

          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={panelTitle}>{t("Your own content")}</h2>
              <StatusPill tone={s.ownPercent >= 70 ? "ok" : "warn"} size="row">{s.ownPercent}%</StatusPill>
            </div>
            <p className="mt-1 text-pretty text-[13px] text-app-ink-muted">{t("How much of the site is said in your words. The more is yours, the better it is found and trusted.")}</p>
            <ul className="mt-3 grid">
              {s.sections.map((sec, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 border-t border-app-rule py-2.5 text-[13px] first:border-t-0">
                  <span className="min-w-0 text-pretty">
                    {sec.name}
                    {sec.title && sec.title !== sec.name ? <span className="text-app-ink-muted"> · {sec.title}</span> : null}
                  </span>
                  <StatusPill tone={BADGE[sec.badge].tone} size="row">{t(BADGE[sec.badge].label)}</StatusPill>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AdminOnly>
  );
}
