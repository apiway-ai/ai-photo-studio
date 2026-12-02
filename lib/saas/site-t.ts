/**
 * The words of the product's public site (home sections, the pages of features, plans and contacts). English is
 * the key; add a language by adding its dictionary. The cabinet's words are in `t.ts`; the menu's and the footer's —
 * in the site core. What the site SAYS about the product is not here: it is `product` in site.config.ts.
 */
import { makeT } from "@/lib/i18n";

export const t = makeT({
  ru: {
    "Start free": "Начать бесплатно",
    "See pricing": "Тарифы",
    "Sign in": "Войти",
    "Already have an account?": "Уже есть аккаунт?",
    "{n}-day free trial on every plan": "{n} дней бесплатно на любом тарифе",
    Blog: "Блог",
    "All articles": "Все статьи",
    // Home.
    // A product's name is put in as it is, so the Russian lines keep it in the nominative or leave it out — «с Рейка» reads wrong.
    "What changes with {name}": "Что изменится",
    Before: "Было",
    "With {name}": "Стало",
    "What {name} does": "Что умеет {name}",
    "Learn more": "Подробнее",
    Pricing: "Тарифы",
    "Compare plans in detail": "Сравнить тарифы подробно",
    "Try {name} free": "Попробуйте бесплатно",
    "Sign up and see it on example data — it takes a minute.": "Зарегистрируйтесь и посмотрите на примерах — это займёт минуту.",
    // Plan cards.
    Monthly: "Помесячно",
    Yearly: "За год",
    "save {n}%": "выгода {n}%",
    "/ month": "/ мес",
    "/ year": "/ год",
    Free: "Бесплатно",
    "Most popular": "Популярный",
    "Start {n}-day free trial": "{n} дней бесплатно",
    "Choose {plan}": "Выбрать {plan}",
    // The plans page.
    "Plans and prices": "Тарифы и цены",
    "Every plan starts with {n} free days. Change or cancel at any time.": "Любой тариф начинается с {n} бесплатных дней. Сменить или отменить можно в любой момент.",
    "Simple plans. Change or cancel at any time.": "Простые тарифы. Сменить или отменить можно в любой момент.",
    "Compare the plans": "Сравнение тарифов",
    "Questions about payment": "Вопросы об оплате",
    "Is there a free trial?": "Есть ли пробный период?",
    "Yes — every plan starts with {n} free days. You pay only if you stay.": "Да — любой тариф начинается с {n} бесплатных дней. Платите, только если решите остаться.",
    "How do I pay?": "Как проходит оплата?",
    "By card. Payments are handled by Stripe — we never see or store your card number.": "Картой. Платежи проводит Stripe — мы не видим и не храним номер вашей карты.",
    "Can I cancel at any time?": "Можно ли отменить в любой момент?",
    "Yes — in your account, on the Billing tab. You keep access until the end of the paid period.": "Да — в аккаунте, на вкладке «Оплата». Доступ останется до конца оплаченного периода.",
    "Can I change the plan later?": "Можно ли потом сменить тариф?",
    "Yes, at any time on the Billing tab. A higher plan starts at once, a lower one — from the next period.": "Да, в любой момент на вкладке «Оплата». Тариф выше включается сразу, ниже — со следующего периода.",
    "What if I was charged by mistake?": "Что делать, если деньги списали по ошибке?",
    "Write to us — the address is on the contacts page — and we will sort it out.": "Напишите нам — адрес на странице контактов — и мы разберёмся.",
    // A feature's page.
    "Included in every plan": "Есть на любом тарифе",
    "Available from the {plan} plan": "Доступно с тарифа «{plan}»",
    unlimited: "без ограничений",
    "How it works": "Как это работает",
    Now: "Стало",
    "More of {name}": "Что ещё умеет {name}",
    // Contacts.
    Contacts: "Контакты",
    "A question about the service, the payment or your account — write to us, we answer within a working day.": "Вопрос о сервисе, оплате или аккаунте — напишите нам, отвечаем в течение рабочего дня.",
    "Support email": "Почта поддержки",
    "Ask a question": "Задать вопрос",
    "Send the question": "Отправить вопрос",
  },
});
