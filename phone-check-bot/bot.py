"""Telegram-бот: проверка украинского номера по открытым источникам."""
import asyncio
import html
import logging
import os

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, Message

from lookup import InvalidNumber, Report, auto_web_search, build_report

logging.basicConfig(level=logging.INFO)
dp = Dispatcher()

HELP = (
    "📞 Пришли украинский номер в любом формате:\n"
    "<code>+380671234567</code>, <code>0671234567</code>, <code>067 123 45 67</code>\n\n"
    "Я покажу:\n"
    "• оператора и тип номера\n"
    "• ссылки на Telegram / WhatsApp / Viber по номеру\n"
    "• поиск упоминаний в соцсетях, OLX, сайтах работы и т.д.\n"
    "• базы отзывов о звонках (спам/мошенники)\n\n"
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
    rows.append([InlineKeyboardButton(text=f"⚠️ {n}", url=u) for n, u in r.spam_db[2:]])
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
    if r.web_hits is not None:
        lines += ["", "<b>Найденные упоминания в интернете:</b>"]
        if r.web_hits:
            lines += [f"• <a href=\"{e(u)}\">{e(t) or e(u)}</a>" for t, u in r.web_hits]
        else:
            lines.append("ничего не найдено")
    lines += ["", "👇 Поиск по соцсетям и базам — кнопки ниже"]
    return "\n".join(lines)


@dp.message(CommandStart())
@dp.message(Command("help"))
async def start(m: Message) -> None:
    await m.answer(HELP)


@dp.message(F.text)
async def check(m: Message) -> None:
    try:
        r = build_report(m.text)
    except InvalidNumber as ex:
        await m.answer(f"❌ {ex}\n\n{HELP}")
        return
    r.web_hits = await auto_web_search(r)
    await m.answer(render(r), reply_markup=links_kb(r), disable_web_page_preview=True)


async def main() -> None:
    token = os.getenv("BOT_TOKEN")
    if not token:
        raise SystemExit("Задай переменную окружения BOT_TOKEN (токен от @BotFather)")
    bot = Bot(token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
