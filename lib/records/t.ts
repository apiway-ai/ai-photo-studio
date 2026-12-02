/** The records module's words (shared with the board's card pop-up). English is the key. */
import { makeT } from "@/lib/i18n";

export const t = makeT({
  ru: {
    Open: "Открыть",
    "New…": "Новый…",
    "Not chosen": "Не выбрано",
    "Nothing matches this search.": "Ничего не нашлось.",
    "Delete «{name}»?": "Удалить «{name}»?",
    "This cannot be undone.": "Отменить это нельзя.",
    "Fill in: {fields}": "Заполните: {fields}",
    "Check: {fields}": "Проверьте: {fields}",
    "This record no longer exists — refresh the page.": "Этой записи уже нет — обновите страницу.",
    "Check the fields and try again.": "Проверьте поля и попробуйте ещё раз.",
    "Your plan keeps up to {n}. Upgrade to add more.": "На вашем тарифе — до {n}. Смените тариф, чтобы добавить ещё.",
    "This is available on a higher plan.": "Это доступно на тарифе выше.",
    Upgrade: "Сменить тариф",
    "Use {value}": "Подставить {value}",
    "Download as a table": "Скачать таблицей",
    "Examples are not downloaded — the file will have your own records once you add them.": "Примеры в файл не попадают — в нём будут ваши записи, когда вы их добавите.",
    "Nothing here yet. Add the first one with the button above.": "Здесь пока пусто. Добавьте первую запись кнопкой сверху.",
    "These are examples": "Это примеры",
    "They show how the screen looks when it is filled in. Remove them when you are ready — your own data stays.":
      "Они показывают, как выглядит заполненный экран. Удалите их, когда будете готовы, — ваши данные останутся.",
    "Remove examples": "Удалить примеры",
    "Examples removed": "Примеры удалены",
    Name: "Название",
    "{field}: all": "{field}: все",
    "Add an item": "Добавить пункт",
    Comments: "Комментарии",
    "Write a comment": "Написать комментарий",
    Send: "Отправить",
  },
});
