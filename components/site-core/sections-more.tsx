/**
 * The other sections: contacts with a map, team, the CTA band with the page's one form (headed by the offer), lead-magnet offer button,
 * clients, stats (numbers from the brand only), about, gallery, video.
 */
import { phoneLink } from "@/lib/site-core/fields";
import { formatAddress, mapLinks } from "@/lib/site-core/locale";
import { variantOf } from "@/lib/site-core/schema";
import { slotAttrs as at } from "@/lib/site-core/slots";

import { Img, leadHref, Platforms, Section, titleOf, type Ctx } from "./bits";
import { Lead } from "./Lead";
import { RatingBadge } from "./sections-main";

export function Contacts({ ctx }: { ctx: Ctx }) {
  const { config, ty, t, loc } = ctx;
  const b = config.business;
  const v = variantOf(ctx.passport, "contacts");
  const phone = phoneLink(b.phone, loc.country);
  const address = formatAddress(b.address, loc);
  const map = address ? mapLinks(address, loc.country, b.geo) : null;
  const details = (
    <div className="grid content-start gap-5">
      {phone ? (
        <a href={phone.href} className="text-[26px] font-semibold md:text-[32px]">
          {phone.display}
        </a>
      ) : null}
      {b.email ? (
        <a href={`mailto:${b.email}`} className="s-link text-[18px]">
          {b.email}
        </a>
      ) : null}
      {address ? (
        <p className="text-[18px]">
          {ty(address)}
          {map ? (
            <>
              <br />
              <a href={map.open} target="_blank" rel="noopener noreferrer" className="s-link text-[15px] s-muted">
                {t("Open the map")}
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {b.hours.length ? (
        <div>
          <p className="text-[14px] s-muted">{t("Hours")}</p>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
            {b.hours.map((h) => (
              <div key={h.days} className="contents">
                <dt>{h.days}</dt>
                <dd>{h.time}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
      <Platforms ctx={ctx} messengers slot="contacts" />
    </div>
  );
  const frame = map ? (
    <iframe
      src={map.embed}
      title={address}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="h-[320px] w-full rounded-[var(--s-radius)] border-0 bg-[var(--s-surface)] md:h-[420px]"
    />
  ) : null;
  return (
    <Section id="contacts">
      <h2 className="s-h2" {...at("titles.contacts", "text")}>{titleOf(ctx, "contacts", "Contacts")}</h2>
      {v === "map-below" ? (
        <div className="grid gap-8">
          {details}
          {frame}
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-[1fr_1.4fr] md:gap-12">
          {details}
          {frame}
        </div>
      )}
    </Section>
  );
}

export function Team({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const row = variantOf(ctx.passport, "team") === "row";
  return (
    <Section id="team">
      <h2 className="s-h2" {...at("titles.team", "text")}>{titleOf(ctx, "team", "Team")}</h2>
      <div className={row ? "flex snap-x gap-4 overflow-x-auto pb-2" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-4"}>
        {config.team.map((p, i) => (
          <figure key={p.name + i} className={row ? "w-[240px] shrink-0 snap-start" : ""} {...at(`team.${i}`, "item")}>
            {p.photo ? <Img ctx={ctx} media={p.photo} ratio="4/5" slot={`team.${i}.photo`} /> : null}
            <figcaption className="mt-3">
              <p className="font-semibold" {...at(`team.${i}.name`, "text")}>{p.name}</p>
              <p className="text-[15px] s-muted" {...at(`team.${i}.role`, "text")}>{ty(p.role)}</p>
              {p.bio ? <p className="mt-2 text-[15px] s-muted" {...at(`team.${i}.bio`, "text")}>{ty(p.bio)}</p> : null}
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

/** The page's ONE form (rule 8), headed by the business's offer when it has one (rule 6). */
export function Cta({ ctx }: { ctx: Ctx }) {
  const { config, ty, t } = ctx;
  const card = variantOf(ctx.passport, "cta") === "card";
  const o = config.offer;
  const title = ty(config.titles.cta ?? o?.title ?? t("Leave a request"));
  const text = config.titles["cta-text"] ?? (o ? o.text : t("We will call you back"));
  const inner = (
    <div className="grid gap-8 md:grid-cols-[1fr_1.3fr] md:gap-12">
      <div>
        <h2 className="s-h2" {...at("titles.cta", "text")}>{title}</h2>
        {text ? <p className="s-lead" {...at("titles.cta-text", "text")}>{ty(text)}</p> : null}
      </div>
      <Lead ctx={ctx} formId="lead" submit={o?.cta || undefined} />
    </div>
  );
  return card ? (
    <Section id="cta">
      <div className="s-card p-6 md:p-12">{inner}</div>
    </Section>
  ) : (
    <Section id="cta" surface>
      {inner}
    </Section>
  );
}

export function Offer({ ctx }: { ctx: Ctx }) {
  const o = ctx.config.offer;
  if (!o) return null;
  const { ty, t } = ctx;
  const body = (
    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div className="max-w-[60ch]">
        <h2 className="s-h2 !mb-3" {...at("offer.title", "text")}>{ty(o.title)}</h2>
        {o.text ? <p className="s-lead" {...at("offer.text", "text")}>{ty(o.text)}</p> : null}
      </div>
      <a href={leadHref(ctx)} className="s-btn shrink-0" {...at("offer.cta", "button")}>
        {ty(o.cta || t("Leave a request"))}
      </a>
    </div>
  );
  return variantOf(ctx.passport, "offer") === "card" ? (
    <Section id="offer">
      <div className="s-card p-6 md:p-10">{body}</div>
    </Section>
  ) : (
    <section id="offer" className="bg-[var(--s-primary)] py-12 text-[var(--s-primary-text)] md:py-16 [&_.s-lead]:text-current [&_.s-lead]:opacity-80 [&_.s-btn]:border-[var(--s-primary-text)] [&_.s-btn]:bg-[var(--s-primary-text)] [&_.s-btn]:text-[var(--s-primary)]">
      <div className="s-wrap">{body}</div>
    </section>
  );
}

export function Clients({ ctx }: { ctx: Ctx }) {
  const grid = variantOf(ctx.passport, "clients") === "grid";
  return (
    <Section id="clients">
      <h2 className="s-h2" {...at("titles.clients", "text")}>{titleOf(ctx, "clients", "Clients")}</h2>
      <ul className={grid ? "grid grid-cols-2 gap-4 md:grid-cols-4" : "flex flex-wrap items-center gap-x-10 gap-y-6"}>
        {ctx.config.clients.map((c, i) => (
          <li key={c.name + i} className={grid ? "s-card flex h-24 items-center justify-center p-4" : ""} {...at(`clients.${i}`, "item")}>
            {c.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.logo} alt={c.name} loading="lazy" className="h-10 w-auto max-w-[160px] object-contain opacity-80 grayscale" {...at(`clients.${i}.logo`, "image")} />
            ) : (
              <span className="text-[18px] font-semibold s-muted" {...at(`clients.${i}.name`, "text")}>{c.name}</span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Trust numbers — only what the brand says, never made up. */
export function Stats({ ctx }: { ctx: Ctx }) {
  const { config, ty } = ctx;
  const cards = variantOf(ctx.passport, "stats") === "cards";
  const stats = config.business.stats;
  return (
    <Section id="stats">
      {stats.length ? (
        <dl className={cards ? "grid grid-cols-2 gap-4 lg:grid-cols-4" : "grid grid-cols-2 gap-x-6 gap-y-8 border-y border-[var(--s-border)] py-10 lg:grid-cols-4"}>
          {stats.map((s, i) => (
            <div key={s.label + i} className={cards ? "s-card flex flex-col p-6" : "flex flex-col"} {...at(`business.stats.${i}`, "item")}>
              <dt className="order-2 mt-1 text-[15px] s-muted" {...at(`business.stats.${i}.label`, "text")}>{ty(s.label)}</dt>
              <dd className="text-[36px] font-semibold leading-none md:text-[48px]" style={{ fontFamily: "var(--s-font-heading)" }} {...at(`business.stats.${i}.value`, "text")}>
                {ty(s.value)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {config.business.rating ? (
        <div className={stats.length ? "mt-6" : ""}>
          <RatingBadge ctx={ctx} />
        </div>
      ) : null}
    </Section>
  );
}

export function About({ ctx }: { ctx: Ctx }) {
  const a = ctx.config.about;
  if (!a) return null;
  const { ty } = ctx;
  const split = variantOf(ctx.passport, "about") === "split" && a.image;
  const text = (
    <div>
      <h2 className="s-h2" {...at("about.title", "text")}>{ty(a.title || ctx.t("About"))}</h2>
      <div {...at("about.text", "text")}>
        {a.text.split(/\n{2,}/).map((p, i) => (
          <p key={i} className="mb-4 max-w-[62ch] text-[17px] s-muted">
            {ty(p)}
          </p>
        ))}
      </div>
    </div>
  );
  return (
    <Section id="about">
      {split && a.image ? (
        <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
          <Img ctx={ctx} media={a.image} slot="about.image" />
          {text}
        </div>
      ) : (
        text
      )}
    </Section>
  );
}

export function Gallery({ ctx }: { ctx: Ctx }) {
  const strip = variantOf(ctx.passport, "gallery") === "strip";
  return (
    <Section id="gallery">
      <h2 className="s-h2" {...at("titles.gallery", "text")}>{titleOf(ctx, "gallery", "Gallery")}</h2>
      <div className={strip ? "flex snap-x gap-4 overflow-x-auto pb-2" : "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4"}>
        {ctx.config.gallery.map((m, i) => (
          <div key={m.src + i} className={strip ? "w-[78vw] max-w-[420px] shrink-0 snap-start" : ""} {...at(`gallery.${i}`, "item")}>
            <Img ctx={ctx} media={m} slot={`gallery.${i}`} />
          </div>
        ))}
      </div>
    </Section>
  );
}

/** A player without trackers: the file itself, or the platform's own embed. */
export function videoEmbed(kind: string, src: string): string | null {
  const yt = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(src)?.[1];
  if (kind === "youtube" && yt) return `https://www.youtube-nocookie.com/embed/${yt}`;
  if (kind === "rutube") {
    const id = /rutube\.ru\/(?:video|play\/embed)\/([\w]+)/.exec(src)?.[1];
    return id ? `https://rutube.ru/play/embed/${id}` : null;
  }
  if (kind === "vk") {
    if (src.includes("video_ext.php")) return src;
    const m = /video(-?\d+)_(\d+)/.exec(src);
    return m ? `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}&hd=2` : null;
  }
  if (kind === "vimeo") {
    const id = /vimeo\.com\/(?:video\/)?(\d+)/.exec(src)?.[1];
    return id ? `https://player.vimeo.com/video/${id}?dnt=1` : null;
  }
  return null;
}

export function Video({ ctx }: { ctx: Ctx }) {
  const video = ctx.config.video;
  if (!video) return null;
  const { ty } = ctx;
  const embed = video.kind === "file" ? null : videoEmbed(video.kind, video.src);
  const player =
    video.kind === "file" ? (
      <video src={video.src} poster={video.poster} controls preload="metadata" playsInline className="aspect-video w-full rounded-[var(--s-radius)] bg-black" />
    ) : embed ? (
      <iframe src={embed} title={video.title || "video"} loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen className="aspect-video w-full rounded-[var(--s-radius)] border-0 bg-black" />
    ) : null;
  if (!player) return null;
  const split = variantOf(ctx.passport, "video") === "split";
  return (
    <Section id="video">
      {split ? (
        <div className="grid items-center gap-8 md:grid-cols-[1fr_1.6fr]">
          <h2 className="s-h2" {...at("video.title", "text")}>{ty(video.title || ctx.t("Video"))}</h2>
          {player}
        </div>
      ) : (
        <>
          <h2 className="s-h2" {...at("video.title", "text")}>{ty(video.title || ctx.t("Video"))}</h2>
          {player}
        </>
      )}
    </Section>
  );
}
