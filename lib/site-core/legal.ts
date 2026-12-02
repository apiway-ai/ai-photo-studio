/**
 * The legal pack — fixed templates filled from the config, never written by AI (owner's decision №49).
 *
 * A country's LAWS are named only when a person CONFIRMED the company's country (`locale.countryConfirmed`,
 * the brief's contacts step). The country is never taken from the site's language: a Russian-language
 * site may belong to a Ukrainian company. Unconfirmed → the NEUTRAL pack: "in accordance with the
 * applicable personal data protection law", no law or agency names.
 *
 *   neutral / UA — a one-screen privacy policy (who we are, what the form collects, why, not shared,
 *        retention, how to delete, date) and terms (informational site, content is ours, no warranties,
 *        contacts, date), a cookie policy only with analytics; UA confirmed adds the Ukrainian law's name;
 *   RU — personal-data policy (152-ФЗ), consent as a SEPARATE document, requisites, + offer and returns for a shop;
 *   EU / UK — GDPR privacy policy, Impressum for DE / AT;
 *   US — privacy policy with a CCPA block;
 *   every site — privacy policy and terms; a cookie policy (and the banner) only when analytics is on.
 * The original site's own legal pages (`legal.imported`, content import) replace the templates VERBATIM.
 * Documents are in the site's language (en / ru / uk; others → en). STATUS: DRAFTS pending the lawyer's
 * templates (docs/PLAN_2026_09_29.md, "Нужно от владельца"). Every template ends with "Template — not legal advice".
 */
import { formatAddress, formatDate, siteLocale } from "./locale";
import { slugify } from "./slug";
import type { SiteConfig } from "./schema";

export const LEGAL_TEMPLATES_STATUS = "draft" as const;

export type Jurisdiction = "ru" | "eu" | "uk" | "us" | "ua" | "generic";
export type LegalId = "privacy" | "consent" | "cookies" | "offer" | "returns" | "impressum" | "terms";
export type LegalBlock = { h?: string; p?: string; ul?: string[] };
/** `draft` — a template (ends with the not-legal-advice line); false — the original site's own text. */
export type LegalDoc = { id: LegalId; slug: string; title: string; draft: boolean; blocks: LegalBlock[] };

const EU = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH".split(" "));

/** The country's pack — say nothing about whether the country is confirmed (see `legalJurisdiction`). */
export function jurisdiction(country: string): Jurisdiction {
  const c = country.toUpperCase();
  if (c === "RU") return "ru";
  if (c === "UA") return "ua";
  if (c === "GB") return "uk";
  if (EU.has(c)) return "eu";
  if (c === "US") return "us";
  return "generic";
}

/** The pack THIS site gets: the country's only when a person confirmed it, else the neutral one. */
export function legalJurisdiction(config: SiteConfig): Jurisdiction {
  return config.locale.countryConfirmed ? jurisdiction(config.locale.country) : "generic";
}

export function analyticsOn(config: SiteConfig): boolean {
  return !!(config.analytics.yandexMetrika || config.analytics.googleAnalytics);
}

/** A cookie banner is shown only when analytics is on — everywhere, and analytics waits for "Allow". */
export function needsCookieBanner(config: SiteConfig): boolean {
  return analyticsOn(config);
}

type Meta = { id: LegalId; slug: string; title: string };

/** The template language: en / ru / uk (others read English). */
function lang3(config: SiteConfig): "en" | "ru" | "uk" {
  const l = siteLocale(config).lang;
  return l === "ru" || l === "uk" ? l : "en";
}

const NEUTRAL_META: Record<"en" | "ru" | "uk", Record<"privacy" | "terms" | "cookies", Meta>> = {
  en: { privacy: { id: "privacy", slug: "privacy", title: "Privacy policy" }, terms: { id: "terms", slug: "terms", title: "Terms of use" }, cookies: { id: "cookies", slug: "cookies", title: "Cookie policy" } },
  ru: { privacy: { id: "privacy", slug: "politika-konfidencialnosti", title: "Политика конфиденциальности" }, terms: { id: "terms", slug: "usloviya", title: "Условия использования" }, cookies: { id: "cookies", slug: "cookies", title: "Политика использования cookies" } },
  uk: { privacy: { id: "privacy", slug: "polityka-konfidentsiinosti", title: "Політика конфіденційності" }, terms: { id: "terms", slug: "umovy", title: "Умови використання" }, cookies: { id: "cookies", slug: "cookies", title: "Політика використання cookies" } },
};

/** The templates this site's pack has, before the original site's own pages replace any of them. */
function templateList(config: SiteConfig): Meta[] {
  const j = legalJurisdiction(config);
  const cookies = analyticsOn(config);
  if (j === "ru") {
    return [
      { id: "privacy", slug: "politika-konfidencialnosti", title: "Политика обработки персональных данных" },
      { id: "consent", slug: "soglasie", title: "Согласие на обработку персональных данных" },
      { id: "terms", slug: "usloviya", title: "Условия использования" },
      ...(cookies ? [{ id: "cookies" as const, slug: "cookies", title: "Политика использования cookies" }] : []),
      ...(config.shop
        ? [
            { id: "offer" as const, slug: "oferta", title: "Публичная оферта" },
            { id: "returns" as const, slug: "vozvrat", title: "Возврат и обмен" },
          ]
        : []),
    ];
  }
  const c = config.locale.country.toUpperCase();
  if (j === "eu" || j === "uk" || j === "us") {
    return [
      { id: "privacy", slug: "privacy", title: "Privacy policy" },
      { id: "terms", slug: "terms", title: "Terms of use" },
      ...(cookies ? [{ id: "cookies" as const, slug: "cookies", title: "Cookie policy" }] : []),
      ...(j === "eu" && (c === "DE" || c === "AT") ? [{ id: "impressum" as const, slug: "impressum", title: "Impressum" }] : []),
    ];
  }
  const m = NEUTRAL_META[lang3(config)];
  return [m.privacy, m.terms, ...(cookies ? [m.cookies] : [])];
}

/** Where privacy and terms live for a site with this locale — before the config exists (the redesign's redirects). */
export function legalPaths(locale: { country: string; countryConfirmed?: boolean; lang: string }): { privacy: string; terms: string } {
  const c = { locale: { country: locale.country, countryConfirmed: !!locale.countryConfirmed, languages: [locale.lang], currency: "USD" }, analytics: {}, shop: false } as unknown as SiteConfig;
  const d = templateList(c);
  return { privacy: `/${d.find((x) => x.id === "privacy")!.slug}`, terms: `/${d.find((x) => x.id === "terms")!.slug}` };
}

function docList(config: SiteConfig): Meta[] {
  const own = config.legal.imported;
  const list: Meta[] = templateList(config).map((m) => {
    const o = own.find((x) => x.id === m.id);
    return o ? { id: m.id, slug: o.slug || m.slug, title: o.title } : m;
  });
  for (const o of own) if (!list.some((m) => m.id === o.id)) list.push({ id: o.id, slug: o.slug || slugify(o.title) || o.id, title: o.title });
  return list;
}

/** The documents this site has — ids, addresses and titles (the bodies come from `legalDocument`). */
export function legalDocs(config: SiteConfig): Meta[] {
  return docList(config);
}

/** The document the form's consent tick links to: the separate consent in Russia, the privacy policy elsewhere. */
export function consentDoc(config: SiteConfig): Meta {
  const docs = docList(config);
  return docs.find((d) => d.id === "consent") ?? docs.find((d) => d.id === "privacy")!;
}

const BLANK = "________";

function v(s: string | undefined): string {
  return s && s.trim() ? s.trim() : BLANK;
}

/** "ИП Иванова Анна Сергеевна" / "Studio Nord GmbH" — who is responsible for the data. */
export function operatorName(config: SiteConfig): string {
  const r = config.business.requisites;
  const name = [r?.form, r?.name].filter((x) => x && x.trim()).join(" ");
  return name || config.business.name;
}

export function requisitesLine(config: SiteConfig): string {
  const r = config.business.requisites;
  if (!r) return "";
  const j = jurisdiction(config.locale.country);
  const parts = [operatorName(config)];
  if (j === "ru") {
    if (r.inn) parts.push(`ИНН ${r.inn}`);
    if (r.ogrn) parts.push(`${r.form === "ИП" ? "ОГРНИП" : "ОГРН"} ${r.ogrn}`);
  } else {
    if (r.register) parts.push(r.register);
    if (r.vat) parts.push(`VAT ${r.vat}`);
  }
  if (r.address) parts.push(r.address);
  return parts.join(" · ");
}

function disclaimer(lang: string): LegalBlock {
  return { p: lang === "ru" ? "Шаблон — не юридическая консультация. Проверьте документ с юристом." : lang === "uk" ? "Шаблон — не юридична консультація. Перевірте документ з юристом." : lang === "de" ? "Vorlage — keine Rechtsberatung. Lassen Sie das Dokument von einer Anwältin oder einem Anwalt prüfen." : "Template — not legal advice. Have a lawyer check this document." };
}

function dataList(config: SiteConfig, lang: string): string[] {
  const f = new Set(config.leads.fields);
  const ru = lang === "ru";
  const out: string[] = [];
  if (f.has("name")) out.push(ru ? "имя" : "name");
  if (f.has("phone")) out.push(ru ? "номер телефона" : "phone number");
  if (f.has("email")) out.push(ru ? "адрес электронной почты" : "email address");
  if (f.has("message")) out.push(ru ? "текст обращения" : "the text of your message");
  out.push(ru ? "адрес страницы и источник перехода (метки UTM), с которых отправлена заявка" : "the page and the source (UTM tags) the request was sent from");
  if (analyticsOn(config)) out.push(ru ? "данные cookies и сведения о посещении сайта (при вашем согласии)" : "cookies and data about your visit (with your consent)");
  return out;
}

/** The newsletter tick is pre-set on every site (owner's decision, 2026-10-01) — the policy says so and how to undo it. */
const NEWS: Record<"en" | "ru" | "uk", string> = {
  en: "The newsletter tick in the request form is set by default. You can untick it before sending, and every letter we send has an unsubscribe link.",
  ru: "Отметка о получении новостей в форме заявки стоит по умолчанию. Её можно снять перед отправкой, а в каждом нашем письме есть ссылка для отписки.",
  uk: "Позначка про отримання новин у формі заявки стоїть за замовчуванням. Її можна зняти перед надсиланням, а в кожному нашому листі є посилання для відписки.",
};

/** The newsletter line — only where the form has an email (no email field, no tick). */
function newsBlock(config: SiteConfig, l: "en" | "ru" | "uk"): LegalBlock[] {
  return config.leads.fields.includes("email") ? [{ p: NEWS[l] }] : [];
}

function ruPrivacy(config: SiteConfig): LegalBlock[] {
  const r = config.business.requisites;
  const op = operatorName(config);
  const email = v(config.business.email);
  const consent = consentDoc(config);
  return [
    { h: "1. Общие положения" },
    { p: `Настоящая политика определяет порядок обработки и защиты персональных данных посетителей сайта в соответствии с Федеральным законом от 27.07.2006 № 152-ФЗ «О персональных данных». Оператор — ${op}, ИНН ${v(r?.inn)}, ${r?.form === "ИП" ? "ОГРНИП" : "ОГРН"} ${v(r?.ogrn)}, адрес: ${v(r?.address)}.` },
    { h: "2. Какие данные мы обрабатываем" },
    { ul: dataList(config, "ru") },
    { h: "3. Цели обработки" },
    { ul: ["ответ на заявку и обратная связь", "заключение и исполнение договора", ...(analyticsOn(config) ? ["статистика посещений сайта (только с вашего согласия)"] : [])] },
    { h: "4. Правовые основания" },
    { p: `Ваше согласие на обработку персональных данных (документ «${consent.title}» — отдельный документ, который вы подтверждаете галочкой в форме), а также заключение и исполнение договора, стороной которого вы являетесь.` },
    { h: "5. Действия с данными и сроки" },
    { p: "Сбор, запись, систематизация, накопление, хранение, уточнение, извлечение, использование, удаление и уничтожение — с использованием средств автоматизации и без них. Данные хранятся до достижения целей обработки, но не дольше трёх лет с последнего обращения, либо до отзыва согласия. Запись, систематизация, накопление, хранение, уточнение и извлечение персональных данных граждан РФ осуществляются с использованием баз данных, находящихся на территории Российской Федерации." },
    { h: "6. Передача данных" },
    { p: "Мы не продаём и не передаём ваши данные третьим лицам, кроме случаев, предусмотренных законом, и лиц, которые обрабатывают данные по нашему поручению (хостинг сайта, сервис уведомлений) с обязательством соблюдать конфиденциальность." },
    { h: "7. Ваши права" },
    { p: `Вы можете узнать, какие ваши данные мы обрабатываем, потребовать их уточнения или удаления и отозвать согласие, написав на ${email}. Мы ответим в течение 10 рабочих дней.` },
    ...newsBlock(config, "ru"),
    { h: "8. Защита данных" },
    { p: "Мы принимаем правовые, организационные и технические меры для защиты данных от неправомерного доступа, изменения, распространения и уничтожения." },
    { h: "9. Контакты оператора" },
    { p: `${op}, ${v(r?.address)}, ${email}${config.business.phone ? `, ${config.business.phone}` : ""}.` },
    disclaimer("ru"),
  ];
}

function ruConsent(config: SiteConfig): LegalBlock[] {
  const r = config.business.requisites;
  return [
    { p: `Отправляя форму на сайте и отмечая галочку согласия, я свободно, своей волей и в своём интересе даю согласие ${operatorName(config)} (ИНН ${v(r?.inn)}, ${r?.form === "ИП" ? "ОГРНИП" : "ОГРН"} ${v(r?.ogrn)}, адрес: ${v(r?.address)}) на обработку моих персональных данных на следующих условиях.` },
    { h: "Какие данные" },
    { ul: dataList(config, "ru") },
    { h: "Цели" },
    { p: "Ответ на мою заявку, связь со мной по телефону, в мессенджерах или по электронной почте, заключение и исполнение договора." },
    { h: "Действия и способы" },
    { p: "Сбор, запись, систематизация, накопление, хранение, уточнение, извлечение, использование, передача лицам, обрабатывающим данные по поручению оператора, удаление и уничтожение — с использованием средств автоматизации и без них." },
    { h: "Срок и отзыв" },
    { p: `Согласие действует до достижения целей обработки, но не дольше трёх лет. Я могу отозвать его в любой момент, написав на ${v(config.business.email)}.` },
    disclaimer("ru"),
  ];
}

function ruCookies(config: SiteConfig): LegalBlock[] {
  const tools = [config.analytics.yandexMetrika ? "Яндекс Метрика" : "", config.analytics.googleAnalytics ? "Google Analytics" : ""].filter(Boolean).join(", ");
  return [
    { p: `Сайт использует cookies — небольшие файлы, которые браузер хранит на вашем устройстве. Счётчики статистики (${tools}) включаются только после того, как вы нажмёте «Разрешить» в окне на сайте.` },
    { p: "Отказаться можно в том же окне или в настройках браузера — сайт продолжит работать." },
    { p: `Оператор — ${operatorName(config)}. Вопросы: ${v(config.business.email)}.` },
    disclaimer("ru"),
  ];
}

function ruOffer(config: SiteConfig): LegalBlock[] {
  return [
    { p: `Настоящий документ — публичная оферта ${operatorName(config)} (далее — Продавец) в соответствии со ст. 437 Гражданского кодекса РФ. Оформление заказа на сайте означает полное принятие её условий.` },
    { h: "Предмет" },
    { p: "Продавец передаёт покупателю товары или оказывает услуги, представленные на сайте, по ценам, указанным на момент заказа." },
    { h: "Оплата и доставка" },
    { p: "Способы оплаты и доставки, сроки и стоимость указываются на сайте и подтверждаются при согласовании заказа." },
    { h: "Реквизиты" },
    { p: requisitesLine(config) || BLANK },
    disclaimer("ru"),
  ];
}

function ruReturns(config: SiteConfig): LegalBlock[] {
  return [
    { p: "Товар надлежащего качества, купленный дистанционно, можно вернуть в течение 7 дней после получения, если сохранены его товарный вид и потребительские свойства (ст. 26.1 Закона РФ «О защите прав потребителей»)." },
    { p: "Товар ненадлежащего качества можно вернуть или обменять в сроки, установленные законом. Деньги возвращаются не позднее 10 дней с даты получения требования." },
    { p: `Как оформить возврат: напишите на ${v(config.business.email)}${config.business.phone ? ` или позвоните ${config.business.phone}` : ""}.` },
    disclaimer("ru"),
  ];
}

function gdprPrivacy(config: SiteConfig, uk: boolean): LegalBlock[] {
  const r = config.business.requisites;
  const loc = siteLocale(config);
  const address = r?.address || formatAddress(config.business.address, loc);
  return [
    { h: "Who is responsible" },
    { p: `${operatorName(config)}, ${v(address)}, ${v(config.business.email)} is the controller of your personal data under the ${uk ? "UK GDPR and the Data Protection Act 2018" : "General Data Protection Regulation (GDPR)"}.` },
    { h: "What we process" },
    { ul: dataList(config, "en") },
    { h: "Why, and on what legal basis" },
    { ul: ["to answer your request and take steps before a contract — Art. 6(1)(b)", ...(analyticsOn(config) ? ["visit statistics, only after you allow cookies — your consent, Art. 6(1)(a)"] : [])] },
    { h: "Who receives it" },
    { p: "Our hosting and notification providers, who process it on our behalf under a data processing agreement. We do not sell your data." },
    { h: "How long we keep it" },
    { p: "Until your request is answered and any resulting contract is fulfilled, then as long as the law requires us to keep records; at most three years after our last contact unless the law says otherwise." },
    { h: "Your rights" },
    { p: `You may ask for access, correction, erasure, restriction, portability, object to processing, and withdraw consent at any time — write to ${v(config.business.email)}. You may also complain to ${uk ? "the Information Commissioner's Office (ico.org.uk)" : "your data protection supervisory authority"}.` },
    ...newsBlock(config, "en"),
    disclaimer("en"),
  ];
}

function cookiesEn(config: SiteConfig): LegalBlock[] {
  const tools = [config.analytics.yandexMetrika ? "Yandex Metrica" : "", config.analytics.googleAnalytics ? "Google Analytics" : ""].filter(Boolean).join(", ");
  return [
    { p: `This site uses only the cookies it needs to work. Statistics (${tools}) start only after you press "Allow" in the banner; "Decline" keeps them off and the site works the same.` },
    { p: `You can change your choice by clearing this site's data in your browser. Questions: ${v(config.business.email)}.` },
    disclaimer("en"),
  ];
}

function impressum(config: SiteConfig): LegalBlock[] {
  const r = config.business.requisites;
  const law = config.locale.country.toUpperCase() === "AT" ? "§ 5 ECG" : "§ 5 DDG";
  return [
    { h: `Angaben gemäß ${law}` },
    { p: `${operatorName(config)}\n${v(r?.address)}` },
    { h: "Vertreten durch" },
    { p: v(r?.representative) },
    { h: "Kontakt" },
    { p: `E-Mail: ${v(config.business.email)}${config.business.phone ? `\nTelefon: ${config.business.phone}` : ""}` },
    ...(r?.register ? [{ h: "Registereintrag" }, { p: r.register }] : []),
    ...(r?.vat ? [{ h: "Umsatzsteuer-ID" }, { p: r.vat }] : []),
    disclaimer("de"),
  ];
}

function usPrivacy(config: SiteConfig): LegalBlock[] {
  return [
    { h: "What we collect" },
    { ul: dataList(config, "en") },
    { h: "How we use it" },
    { p: "To answer your request and provide our services. We do not sell or share your personal information for cross-context behavioral advertising." },
    ...newsBlock(config, "en"),
    { h: "Who receives it" },
    { p: "Service providers that host this site and deliver notifications, under contracts that limit their use of it." },
    { h: "Your California privacy rights (CCPA / CPRA)" },
    { p: `If you are a California resident you have the right to know what personal information we collect, to delete it, to correct it, and to opt out of its sale or sharing (we do neither). We will not discriminate against you for using these rights. To make a request, write to ${v(config.business.email)}.` },
    { h: "Contact" },
    { p: `${operatorName(config)}, ${v(config.business.email)}` },
    disclaimer("en"),
  ];
}

type L3 = "en" | "ru" | "uk";

/** The neutral one-screen texts. No law, agency or country is named here — `law` is added only for a confirmed UA. */
const N = {
  en: {
    who: "Who we are", what: "What we collect", why: "Why", whyP: "Only to reply to your request and to discuss the work you asked about.",
    share: "Who receives it", shareP: "We do not sell your data or pass it to anyone else, except the services that host this site and deliver its messages to us, and where the law requires it.",
    keep: "How long we keep it", keepP: "As long as it takes to handle your request and the work that follows, then we delete it.",
    del: "How to see or delete your data", delP: (e: string) => `Write to ${e} — we will tell you what we hold, correct it or delete it.`,
    law: "We process personal data in accordance with the applicable personal data protection law.",
    lawUa: "We process personal data in accordance with the Law of Ukraine “On Personal Data Protection”.",
    fields: { name: "your name", email: "your email address", phone: "your phone number", message: "the text of your message" } as Record<string, string>,
    page: "the page the request was sent from", cookies: "cookies and visit statistics — only if you allow them in the banner",
    updated: "Last updated", contact: "Contact",
    terms: (op: string) => [
      `This website is informational: it tells about ${op} and its services. Nothing on it is a public offer — the price and terms of any work are agreed with you individually.`,
      `The texts, photos and projects on this site belong to ${op} or to clients who allowed them to be shown. Please do not copy them without permission.`,
      "The site is provided “as is”, without warranties of any kind. We try to keep it accurate but are not liable for decisions made on its content alone.",
    ],
    cookiesP: (tools: string) => [`This site uses only the cookies it needs to work. Statistics (${tools}) start only after you press “Allow” in the banner; “Decline” keeps them off and the site works the same.`, "You can change your choice at any time by clearing this site's data in your browser."],
  },
  ru: {
    who: "Кто мы", what: "Какие данные мы получаем", why: "Зачем", whyP: "Только чтобы ответить на вашу заявку и обсудить работу, о которой вы спросили.",
    share: "Кому передаём", shareP: "Мы не продаём ваши данные и никому их не передаём, кроме сервисов, на которых работает сайт и которые доставляют нам заявки, и случаев, когда этого требует закон.",
    keep: "Сколько храним", keepP: "Столько, сколько нужно, чтобы ответить на заявку и выполнить работу, затем удаляем.",
    del: "Как узнать или удалить свои данные", delP: (e: string) => `Напишите на ${e} — расскажем, что храним, исправим или удалим.`,
    law: "Мы обрабатываем персональные данные в соответствии с применимым законодательством о защите персональных данных.",
    lawUa: "Мы обрабатываем персональные данные в соответствии с Законом Украины «О защите персональных данных».",
    fields: { name: "имя", email: "адрес электронной почты", phone: "номер телефона", message: "текст обращения" } as Record<string, string>,
    page: "страница, с которой отправлена заявка", cookies: "cookies и статистика посещений — только если вы разрешите их в окне на сайте",
    updated: "Дата обновления", contact: "Контакты",
    terms: (op: string) => [
      `Сайт носит информационный характер: он рассказывает о ${op} и её услугах. Информация на сайте не является публичной офертой — стоимость и условия работы согласуются с вами индивидуально.`,
      `Тексты, фото и проекты на сайте принадлежат ${op} или клиентам, разрешившим их показать. Не копируйте их без разрешения.`,
      "Сайт предоставляется «как есть», без каких-либо гарантий. Мы стараемся поддерживать информацию актуальной, но не отвечаем за решения, принятые только на её основании.",
    ],
    cookiesP: (tools: string) => [`Сайт использует только необходимые для работы cookies. Статистика (${tools}) включается только после того, как вы нажмёте «Разрешить» в окне на сайте; «Отказаться» оставляет её выключенной — сайт работает так же.`, "Изменить выбор можно в любой момент, очистив данные этого сайта в браузере."],
  },
  uk: {
    who: "Хто ми", what: "Які дані ми отримуємо", why: "Навіщо", whyP: "Лише щоб відповісти на вашу заявку та обговорити роботу, про яку ви запитали.",
    share: "Кому передаємо", shareP: "Ми не продаємо ваші дані й нікому їх не передаємо, крім сервісів, на яких працює сайт і які доставляють нам заявки, та випадків, коли цього вимагає закон.",
    keep: "Скільки зберігаємо", keepP: "Стільки, скільки потрібно, щоб відповісти на заявку й виконати роботу, потім видаляємо.",
    del: "Як дізнатися або видалити свої дані", delP: (e: string) => `Напишіть на ${e} — розповімо, що зберігаємо, виправимо або видалимо.`,
    law: "Ми обробляємо персональні дані відповідно до чинного законодавства про захист персональних даних.",
    lawUa: "Ми обробляємо персональні дані відповідно до Закону України «Про захист персональних даних».",
    fields: { name: "ім'я", email: "адреса електронної пошти", phone: "номер телефону", message: "текст звернення" } as Record<string, string>,
    page: "сторінка, з якої надіслано заявку", cookies: "cookies та статистика відвідувань — лише якщо ви дозволите їх у вікні на сайті",
    updated: "Дата оновлення", contact: "Контакти",
    terms: (op: string) => [
      `Сайт має інформаційний характер: він розповідає про ${op} та її послуги. Інформація на сайті не є публічною офертою — вартість і умови роботи узгоджуються з вами індивідуально.`,
      `Тексти, фото та проєкти на сайті належать ${op} або клієнтам, які дозволили їх показати. Не копіюйте їх без дозволу.`,
      "Сайт надається «як є», без будь-яких гарантій. Ми намагаємося підтримувати інформацію актуальною, але не відповідаємо за рішення, ухвалені лише на її підставі.",
    ],
    cookiesP: (tools: string) => [`Сайт використовує лише необхідні для роботи cookies. Статистика (${tools}) вмикається лише після того, як ви натиснете «Дозволити» у вікні на сайті; «Відмовитися» залишає її вимкненою — сайт працює так само.`, "Змінити вибір можна будь-коли, очистивши дані цього сайту в браузері."],
  },
} satisfies Record<L3, unknown>;

function contactLine(config: SiteConfig): string {
  return [operatorName(config), v(config.business.email), config.business.phone].filter(Boolean).join(" · ");
}

function updatedBlock(config: SiteConfig, l: L3): LegalBlock[] {
  const d = config.legal.updated;
  return d ? [{ p: `${N[l].updated}: ${formatDate(`${d}T12:00:00Z`, siteLocale(config))}` }] : [];
}

/** The one-screen privacy policy (owner's skeleton, №49). `ua` = the company is confirmed Ukrainian. */
function neutralPrivacy(config: SiteConfig, l: L3, ua: boolean): LegalBlock[] {
  const t = N[l];
  const data = [...config.leads.fields.map((f) => t.fields[f]).filter(Boolean), t.page, ...(analyticsOn(config) ? [t.cookies] : [])];
  return [
    { h: t.who },
    { p: contactLine(config) },
    { h: t.what },
    { ul: data },
    { h: t.why },
    { p: t.whyP },
    { h: t.share },
    { p: t.shareP },
    { h: t.keep },
    { p: t.keepP },
    { h: t.del },
    { p: t.delP(v(config.business.email)) },
    ...newsBlock(config, l),
    { p: ua ? t.lawUa : t.law },
    ...updatedBlock(config, l),
    disclaimer(l),
  ];
}

function neutralTerms(config: SiteConfig, l: L3): LegalBlock[] {
  const t = N[l];
  return [...t.terms(operatorName(config)).map((p) => ({ p })), { h: t.contact }, { p: contactLine(config) }, ...updatedBlock(config, l), disclaimer(l)];
}

function neutralCookies(config: SiteConfig, l: L3): LegalBlock[] {
  const tools = [config.analytics.yandexMetrika ? (l === "en" ? "Yandex Metrica" : "Яндекс Метрика") : "", config.analytics.googleAnalytics ? "Google Analytics" : ""].filter(Boolean).join(", ");
  return [...N[l].cookiesP(tools).map((p) => ({ p })), { p: contactLine(config) }, ...updatedBlock(config, l), disclaimer(l)];
}

const KIND: [LegalId, RegExp][] = [
  ["cookies", /cookie|куки/i],
  ["privacy", /privacy|privacidad|datenschutz|prywatno|конфиденц|конфіденц|персональн|personal[- ]data/i],
  ["offer", /оферт|oferta|public-offer/i],
  ["terms", /terms|agb\b|regulamin|umovy|uslovi|умови використання|условия использования|угод|соглашени/i],
  ["impressum", /impressum|imprint/i],
  ["returns", /returns?\b|refund|возврат|поверненн/i],
];

/** Which legal document a page of the original site is (by its address and title) — content import keeps those verbatim. */
export function legalIdOf(url: string, title: string): LegalId | null {
  const s = `${decodeURIComponent(url.replace(/^https?:\/\/[^/]+/i, ""))} ${title}`;
  return KIND.find(([, re]) => re.test(s))?.[0] ?? null;
}

/** The original site's text as blocks: paragraphs by blank lines, "# " → heading, "- " lines → a list. Words untouched. */
export function textBlocks(text: string): LegalBlock[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x): LegalBlock => {
      const lines = x.split("\n");
      if (lines.length === 1 && /^#{1,4}\s/.test(x)) return { h: x.replace(/^#{1,4}\s+/, "") };
      if (lines.every((y) => /^[-•*]\s/.test(y.trim()))) return { ul: lines.map((y) => y.trim().replace(/^[-•*]\s+/, "")) };
      return { p: x };
    });
}

/** The full document, or null when this site does not have it. */
export function legalDocument(config: SiteConfig, id: string): LegalDoc | null {
  const meta = docList(config).find((d) => d.id === id);
  if (!meta) return null;
  const own = config.legal.imported.find((x) => x.id === meta.id);
  if (own) return { ...meta, draft: false, blocks: textBlocks(own.text) };
  const j = legalJurisdiction(config);
  const l = lang3(config);
  let blocks: LegalBlock[];
  if (meta.id === "terms") blocks = neutralTerms(config, l);
  else if (j === "ru") {
    blocks = { privacy: ruPrivacy, consent: ruConsent, cookies: ruCookies, offer: ruOffer, returns: ruReturns }[meta.id as "privacy"]?.(config) ?? [];
  } else if (j === "eu" || j === "uk") {
    blocks = meta.id === "privacy" ? gdprPrivacy(config, j === "uk") : meta.id === "cookies" ? cookiesEn(config) : impressum(config);
  } else if (j === "us") {
    blocks = meta.id === "privacy" ? usPrivacy(config) : cookiesEn(config);
  } else {
    blocks = meta.id === "privacy" ? neutralPrivacy(config, l, j === "ua") : neutralCookies(config, l);
  }
  return { ...meta, draft: true, blocks };
}

export type Issue = { code: string; message: string; path: string };

/** What the legal pack is missing — a warning at publish (Russia: the requisites the law asks for). */
export function legalWarnings(config: SiteConfig): Issue[] {
  const j = legalJurisdiction(config);
  const r = config.business.requisites;
  const out: Issue[] = [];
  const need = (ok: boolean, code: string, message: string, path: string) => {
    if (!ok) out.push({ code, message, path });
  };
  need(!!config.business.email.trim(), "legal.email", "No email for requests about personal data.", "business.email");
  need(config.locale.countryConfirmed, "legal.country", "The company's country is not confirmed — the legal pages use neutral wording, without naming laws.", "locale.countryConfirmed");
  if (j === "ru") {
    need(!!r?.name?.trim(), "legal.requisites.name", "Requisites: the seller's name (ИП or company) is missing.", "business.requisites.name");
    need(!!r?.inn?.trim(), "legal.requisites.inn", "Requisites: ИНН is missing.", "business.requisites.inn");
    need(!!r?.ogrn?.trim(), "legal.requisites.ogrn", "Requisites: ОГРН / ОГРНИП is missing.", "business.requisites.ogrn");
    need(!!r?.address?.trim(), "legal.requisites.address", "Requisites: the legal address is missing.", "business.requisites.address");
  } else if (j === "eu" || j === "uk") {
    need(!!(r?.address?.trim() || config.business.address?.street), "legal.address", "The controller's address is missing (GDPR).", "business.requisites.address");
    const c = config.locale.country.toUpperCase();
    if (c === "DE" || c === "AT") need(!!r?.representative?.trim(), "legal.impressum.representative", "Impressum: the person responsible is missing.", "business.requisites.representative");
  }
  return out;
}
