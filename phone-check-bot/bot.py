"""Telegram-бот: проверка украинского номера по открытым источникам."""
import asyncio
import html
import logging
import os

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import (BufferedInputFile, InlineKeyboardButton, InlineKeyboardMarkup,
                           Message)

from lookup import (Hit, InvalidNumber, Report, SpamInfo, build_report, check_spam_dbs,
                    deep_search, search_configured)
from report import build_document

try:
    from report_pdf import build_pdf
except Exception:  # noqa: BLE001 — без reportlab отчёт уйдёт текстом
    build_pdf = None

logging.basicConfig(level=logging.INFO)
dp = Dispatcher()

HELP = (
    "📞 Пришли украинский номер в любом формате:\n"
    "<code>+380671234567</code>, <code>0671234567</code>, <code>067 123 45 67</code>\n\n"
    "Я покажу:\n"
    "• оператора и тип номера\n"
    "• ссылки на Telegram / WhatsApp / Viber по номеру\n"
    "• что о номере пишут в базах отзывов о звонках (спам/мошенники)\n"
    "• упоминания номера в интернете: соцсети, объявления, реестры, документы\n"
    "• кнопки для ручного поиска по 25+ площадкам\n\n"
    "Используются только открытые источники."
)


def links_kb(r: Report) -> InlineKeyboardMarkup:
    rows = [[InlineKeyboardButton(text=n, url=u) for n, u in r.messengers if u.startswith("http")]]
    pair: list[InlineKeyboardButton] = []
    for name, url in r.social_search:
        pair.append(InlineKeyboardButton(text=f"🔎 {name}", url=url))
        if len(pair) == 2:
            rows.append(pair)
            pair = []
    if pair:
        rows.append(pair)
    rows.append([InlineKeyboardButton(text=f"⚠️ {n}", url=u) for n, u in r.spam_db[:2]])
    rows.append([InlineKeyboardButton(text=f"⚠️ {n}", url=u) for n, u in r.spam_db[2:4]])
    rows.append([InlineKeyboardButton(text=f"⚠️ {n}", url=u) for n, u in r.spam_db[4:]])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def render(r: Report) -> str:
    e = html.escape
    lines = [
        f"📱 <b>{e(r.e164)}</b>  ({e(r.national)})",
        f"Оператор: <b>{e(r.operator)}</b>",
        f"Тип: {e(r.kind)} · {e(r.region)}",
        "",
        "<b>Мессенджеры</b> (откроются, если номер там есть и не скрыт):",
        f"Viber: <code>{e(r.messengers[2][1])}</code>",
        "",
        "<b>Варианты записи для ручного поиска:</b>",
        *(f"<code>{e(v)}</code>" for v in r.variants),
    ]
    lines += ["", "👇 Поиск по соцсетям и базам — кнопки ниже"]
    return "\n".join(lines)


@dp.message(CommandStart())
@dp.message(Command("help"))
async def start(m: Message) -> None:
    await m.answer(HELP)


def render_spam(infos: list[SpamInfo]) -> str:
    e = html.escape
    if not infos:
        return "⚠️ <b>Базы отзывов о звонках:</b> не ответили, проверь кнопками выше."
    lines = ["⚠️ <b>Базы отзывов о звонках:</b>"]
    lines += [f"{'🔴' if i.has_data else '⚪️'} <a href=\"{e(i.url)}\">{e(i.source)}</a>: {e(i.summary)}"
              for i in infos]
    return "\n".join(lines)


def render_hits(hits: list[Hit], err: str | None) -> list[str]:
    """Возвращает список сообщений (режет по лимиту Telegram)."""
    e = html.escape
    if err:
        return [f"🌐 Поиск по интернету не сработал: {e(err)}"]
    exact = [h for h in hits if h.exact]
    maybe = [h for h in hits if not h.exact][:8]
    if not hits:
        return ["🌐 <b>Упоминаний в интернете не найдено.</b>\n"
                "Поисковики видят не всё: закрытые профили и то, что не проиндексировано, сюда не попадает."]
    blocks = [f"🌐 <b>Номер найден на страницах: {len(exact)}</b>" if exact
              else "🌐 <b>Точных совпадений нет.</b>"]
    for h in exact:
        blocks.append(f"• <a href=\"{e(h.url)}\">{e(h.title) or e(h.url)}</a>\n<i>{e(h.snippet)}</i>")
    if maybe:
        blocks.append("<b>Возможные совпадения</b> (номера не видно в описании, открой и проверь):")
        blocks += [f"• <a href=\"{e(h.url)}\">{e(h.title) or e(h.url)}</a>" for h in maybe]
    msgs, cur = [], ""
    for b in blocks:
        if len(cur) + len(b) + 2 > 3800:
            msgs.append(cur)
            cur = ""
        cur += b + "\n\n"
    msgs.append(cur)
    return msgs[:6]


@dp.message(F.text)
async def check(m: Message) -> None:
    try:
        r = build_report(m.text)
    except InvalidNumber as ex:
        await m.answer(f"❌ {ex}\n\n{HELP}")
        return
    await m.answer(render(r), reply_markup=links_kb(r), disable_web_page_preview=True)

    status = await m.answer("🔍 Проверяю базы отзывов и ищу упоминания, это займёт до минуты…")
    spam_task = asyncio.create_task(check_spam_dbs(r))
    searched = search_configured()
    hits: list[Hit] = []
    err: str | None = None
    if searched:
        hits, err = await deep_search(r)
        parts = render_hits(hits, err)
    else:
        parts = ["🌐 Автопоиск по интернету не подключён — пользуйся кнопками поиска выше."]
    try:
        spam = await spam_task
    except Exception:  # noqa: BLE001
        logging.exception("spam db check failed")
        spam = []
    await status.edit_text(render_spam(spam), disable_web_page_preview=True)
    for p in parts:
        await m.answer(p, disable_web_page_preview=True)

    # Отдельный отчёт со всем, что собрано — красивым PDF (txt как запасной вариант)
    found = hits if not err else None
    pdf = None
    if build_pdf is not None:
        try:
            pdf = await asyncio.to_thread(build_pdf, r, spam, found, searched)
        except Exception:  # noqa: BLE001
            logging.exception("pdf build failed")
    if pdf:
        doc_file = BufferedInputFile(pdf, filename=f"zvit_{r.digits}.pdf")
    else:
        txt = build_document(r, spam, found, searched)
        doc_file = BufferedInputFile(txt.encode("utf-8"), filename=f"report_{r.digits}.txt")
    await m.answer_document(doc_file, caption="📄 Полный отчёт по номеру — открытые источники")


async def main() -> None:
    token = os.getenv("BOT_TOKEN")
    if not token:
        raise SystemExit("Задай переменную окружения BOT_TOKEN (токен от @BotFather)")
    bot = Bot(token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
