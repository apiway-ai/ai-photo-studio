import { apiway } from "@/apiway-kit/sdk";
import { card, Notice, pageTitle } from "@/apiway-kit/design-system";
import { ReelPanel } from "@/components/studio/ReelPanel";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { requireUser } from "@/lib/app-auth/session";
import { itemsOf, jobsOf } from "@/lib/studio/store";
import { t } from "@/lib/studio/t";

/** A Reel from the customer's shots: each picked shot becomes a short clip, joined with music into one vertical video. */
export default async function ReelPage() {
  const user = await requireUser("/app/reel");
  const [items, jobs] = [await itemsOf(user.accountId, ["shot", "photo", "reel"]), await jobsOf(user.accountId, "reel", 5)];
  return (
    <CabinetShell active="reel">
      <h1 className={pageTitle}>{t("Make a Reel")}</h1>
      {/* The pictures are made through Apiway; a copy without Apiway's key (a bare `npm run dev`, an open-source copy
          hosted elsewhere) says so instead of failing on the first upload. */}
      {apiway.connected() ? null : (
        <div className="mt-3">
          <Notice tone="info" title={t("Generation runs through Apiway")}>
            {t("Put this app on Apiway to make pictures and videos: npx -y apiway deploy")}
          </Notice>
        </div>
      )}
      <section className={card + " max-lg:mt-3"}>
        <ReelPanel
          shots={items.filter((i) => i.kind !== "reel")}
          reels={items.filter((i) => i.kind === "reel")}
          running={jobs.find((j) => j.status === "running")?.jobId ?? null}
        />
      </section>
    </CabinetShell>
  );
}
