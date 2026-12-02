import { apiway } from "@/apiway-kit/sdk";
import { card, Notice, pageTitle } from "@/apiway-kit/design-system";
import { PhotoshootPanel } from "@/components/studio/PhotoshootPanel";
import { CabinetShell } from "@/components/saas/CabinetShell";
import { requireUser } from "@/lib/app-auth/session";
import { itemsOf, jobsOf } from "@/lib/studio/store";
import { t } from "@/lib/studio/t";

/** The product photoshoot: one photo in, a set of shots out — kept in the customer's library for good. */
export default async function PhotoshootPage() {
  const user = await requireUser("/app/photoshoot");
  const [items, jobs] = [await itemsOf(user.accountId, ["photo", "shot"]), await jobsOf(user.accountId, "photoshoot", 5)];
  return (
    <CabinetShell active="photoshoot">
      <h1 className={pageTitle}>{t("Product photoshoot")}</h1>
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
        <PhotoshootPanel photos={items.filter((i) => i.kind === "photo")} shots={items.filter((i) => i.kind === "shot")} running={jobs.find((j) => j.status === "running")?.jobId ?? null} />
      </section>
    </CabinetShell>
  );
}
