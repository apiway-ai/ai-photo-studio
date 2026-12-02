import { btnRow, card, StatusPill, tableWrap, td, th, tr, type StatusTone } from "@/apiway-kit/design-system";
import { AdminOnly } from "@/components/saas-admin/AdminOnly";
import { dateText } from "@/lib/i18n";
import { isAdmin } from "@/lib/saas-admin/access";
import { setMessageStatus } from "@/lib/saas-admin/actions";
import { t } from "@/lib/saas-admin/t";
import { listRequests, type SiteRequest } from "@/lib/site-core/requests";

const STATUS: Record<SiteRequest["status"], { label: string; tone: StatusTone }> = {
  new: { label: "New", tone: "info" },
  "in-work": { label: "In work", tone: "warn" },
  done: { label: "Answered", tone: "ok" },
};

/** The message's status and the buttons that move it. */
function StatusControls({ message }: { message: SiteRequest }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill tone={STATUS[message.status].tone} size="row">{t(STATUS[message.status].label)}</StatusPill>
      {(["new", "in-work", "done"] as const).filter((s) => s !== message.status).map((s) => (
        <form key={s} action={setMessageStatus}>
          <input type="hidden" name="id" value={message.id} />
          <input type="hidden" name="status" value={s} />
          <button type="submit" className={btnRow}>{t(STATUS[s].label)}</button>
        </form>
      ))}
    </div>
  );
}

/**
 * What visitors wrote through the form on the site (questions before buying — not the service's customers).
 * Only real messages: example rows are never shown here.
 */
export default async function MessagesPage() {
  if (!(await isAdmin())) return <AdminOnly active="messages">{null}</AdminOnly>;
  const messages = (await listRequests()).filter((r) => !r.is_example);
  return (
    <AdminOnly active="messages">
      <h1 className="sr-only">{t("Messages from the site")}</h1>
      {messages.length ? (
        <div className={tableWrap}>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th + " hidden w-[120px] md:table-cell"}>{t("Date")}</th>
                <th className={th + " md:w-[26%]"}>{t("From")}</th>
                <th className={th + " hidden md:table-cell"}>{t("Message")}</th>
                <th className={th + " hidden whitespace-nowrap xl:table-cell"}>{t("Came from")}</th>
                <th className={th + " hidden w-[250px] md:table-cell"}>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((r) => (
                <tr key={r.id} className={tr}>
                  <td className={td + " hidden whitespace-nowrap align-top md:table-cell"}>{dateText(r.created_at)}</td>
                  <td className={td + " align-top [overflow-wrap:anywhere]"}>
                    {r.name ? <span className="block text-[13px] font-medium">{r.name}</span> : null}
                    {r.email ? <a href={`mailto:${r.email}`} className="block hover:underline">{r.email}</a> : null}
                    {r.phone ? <a href={`tel:${r.phone}`} className="block hover:underline">{r.phone}</a> : null}
                    {/* On a phone the row is one column: who, what they wrote, when, and the status under it. */}
                    <div className="md:hidden">
                      {r.message ? <p className="mt-2 whitespace-pre-line text-app-foreground">{r.message}</p> : null}
                      <p className="mb-2 mt-2 text-app-ink-muted">{dateText(r.created_at)}</p>
                      <StatusControls message={r} />
                    </div>
                  </td>
                  <td className={td + " hidden whitespace-pre-line align-top [overflow-wrap:anywhere] md:table-cell"}>{r.message || "—"}</td>
                  <td className={td + " hidden align-top [overflow-wrap:anywhere] xl:table-cell"}>
                    {[r.source.utm_source, r.source.utm_campaign].filter(Boolean).join(" / ") || r.source.referrer || r.page || "—"}
                  </td>
                  <td className={td + " hidden align-top md:table-cell"}>
                    <StatusControls message={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <section className={card}>
          <p className="text-pretty text-[13px] text-app-ink-muted">{t("No messages yet — they appear here the moment someone sends the form on your site.")}</p>
        </section>
      )}
    </AdminOnly>
  );
}
