"""Telegram-бот: проверка украинского номера по открытым источникам."""
import asyncio
import html
import logging
import os

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import (BufferedInputFile, FSInputFile, InlineKeyboardButton,
                           InlineKeyboardMarkup, Message)

import access
from lookup import (Findings, InvalidNumber, Report, build_report, check_spam_dbs, deep_search,
                    extract_companies, risk_verdict, search_configured)
from report import build_document

try:
    from report_pdf import build_pdf
except Exception:  # noqa: BLE001 — без reportlab отчёт уйдёт текстом
    build_pdf = None

try:
    from tg_check import tg_configured, tg_lookup
except Exception:  # noqa: BLE001 — telethon не установлен
    def tg_configured() -> bool:
        return False
    tg_lookup = None

logging.basicConfig(level=logging.INFO)
dp = Dispatcher()
e = html.escape

LEVEL_ICON = {"high": "🔴", "mid": "🟠", "low": "🟢", "info": "🔵", "clean": "🟢"}

HELP = (
    "📞 Пришлите украинский номер в любом формате:\n"
    "<code>+380671234567</code>, <code>0671234567</code>, <code>067 123 45 67</code>\n\n"
    "Бот соберёт из <b>открытых источников</b>:\n"
    "• оператора, тип номера, регион\n"
    "• отзывы о номере в базах спам-звонков\n"
    "• компании и ФОП, у которых этот номер указан в реестрах и справочниках\n"
    "• упоминания в интернете по категориям: соцсети, объявления, работа, реестры, суды, документы\n"
    "• засвечен ли номер на сервисах временных SMS\n"
    "• публичный профиль Telegram (если подключено и владелец не скрыл)\n\n"
    "Итог — PDF-отчёт. Команды: /myid — ваш Telegram ID."
)


# ── Клавиатура и сообщения ───────────────────────────────────────────────────
def links_kb(r: Report) -> InlineKeyboardMarkup:
    rows = [[InlineKeyboardButton(text=n, url=u) for n, u in r.messengers if u.startswith("http")]]
    pair: list[InlineKeyboardButton] = []
    for name, url in r.social_search + r.spam_db:
        pair.append(InlineKeyboardButton(text=f"🔎 {name}", url=url))
        if len(pair) == 2:
            rows.append(pair)
            pair = []
    if pair:
        rows.append(pair)
    return InlineKeyboardMarkup(inline_keyboard=rows)


def render_summary(f: Findings) -> list[str]:
    r = f.r
    text, level = risk_verdict(f.spam, f)
    out = [
        f"📱 <b>{e(r.e164)}</b>  ({e(r.national)})\n"
        f"{e(r.operator)} · {e(r.kind)} · {e(r.region)}\n\n"
        f"{LEVEL_ICON[level]} <b>{e(text)}</b>"
    ]

    blk = ["⚠️ <b>Базы отзывов о звонках</b>"]
    if f.spam:
        blk += [f"{'•' if i.has_data else '◦'} <a href=\"{e(i.url)}\">{e(i.source)}</a>: {e(i.summary)}"
                for i in f.spam]
    else:
        blk.append("не ответили — проверьте кнопками ниже")
    out.append("\n".join(blk))

    if f.companies:
        blk = [f"🏢 <b>Связанные компании / ФОП: {len(f.companies)}</b>"]
        for c in f.companies[:10]:
            code = f" · ЄДРПОУ <code>{c.code}</code>" if c.code else ""
            link = c.youcontrol or c.source
            blk.append(f"• <a href=\"{e(link)}\">{e(c.name or 'без названия')}</a>{code}")
        out.append("\n".join(blk))

    if f.tg is not None:
        t = f.tg
        if t.error:
            out.append(f"✈️ <b>Telegram:</b> проверка не удалась — {e(t.error)}")
        elif t.found:
            bits = [f"имя: <b>{e(t.name or '—')}</b>"]
            if t.username:
                bits.append(f"@{e(t.username)}")
            if t.last_seen:
                bits.append(e(t.last_seen))
            if t.premium:
                bits.append("Premium")
            out.append("✈️ <b>Telegram:</b> аккаунт есть — " + ", ".join(bits))
        else:
            out.append("✈️ <b>Telegram:</b> аккаунт не найден или владелец скрыл поиск по номеру")

    if not f.searched:
        out.append("🌐 Автопоиск по интернету не подключён — пользуйтесь кнопками ниже.")
    elif f.search_error:
        out.append(f"🌐 Поиск по интернету не сработал: {e(f.search_error)}")
    else:
        groups = f.by_category()
        if not groups:
            out.append("🌐 <b>Точных упоминаний номера в интернете не найдено.</b>\n"
                       "Закрытые профили и непроиндексированные страницы поисковикам не видны.")
        else:
            blk = [f"🌐 <b>Номер найден на страницах: {f.exact_count}</b>"]
            for cat, hs in groups:
                blk.append(f"\n<b>{e(cat)}</b> — {len(hs)}")
                for h in hs[:5]:
                    blk.append(f"• <a href=\"{e(h.url)}\">{e(h.title) or e(h.url)}</a>")
                if len(hs) > 5:
                    blk.append(f"  …ещё {len(hs) - 5} в PDF")
            out.append("\n".join(blk))

    # Режем по лимиту Telegram (4096)
    msgs, cur = [], ""
    for b in out:
        if len(cur) + len(b) + 2 > 3800:
            msgs.append(cur)
            cur = ""
        cur += b + "\n\n"
    msgs.append(cur)
    return msgs


# ── Команды ──────────────────────────────────────────────────────────────────
@dp.message(CommandStart())
@dp.message(Command("help"))
async def start(m: Message) -> None:
    await m.answer(HELP)


@dp.message(Command("myid"))
async def myid(m: Message) -> None:
    await m.answer(f"Ваш Telegram ID: <code>{m.from_user.id}</code>")


@dp.message(Command("log"))
async def show_log(m: Message) -> None:
    if not access.is_admin(m.from_user.id):
        return
    rows = access.tail(30)
    if not rows:
        await m.answer("Журнал пуст.")
        return
    lines = [f"<code>{e(x['ts'][5:16])}</code> {e(str(x.get('user') or x['uid']))} → "
             f"<code>{e(x['number'])}</code>" for x in rows]
    await m.answer("🗂 <b>Последние проверки</b>\n" + "\n".join(lines))


@dp.message(Command("export_log"))
async def export_log(m: Message) -> None:
    if not access.is_admin(m.from_user.id):
        return
    if not os.path.exists(access.LOG_PATH):
        await m.answer("Журнал пуст.")
        return
    await m.answer_document(FSInputFile(access.LOG_PATH, filename="audit.jsonl"),
                            caption="Журнал всех проверок (JSON Lines)")


# ── Проверка номера ──────────────────────────────────────────────────────────
@dp.message(F.text)
async def check(m: Message) -> None:
    uid = m.from_user.id
    if not access.is_allowed(uid):
        await m.answer("⛔️ Нет доступа. Передайте администратору ваш ID: "
                       f"<code>{uid}</code>")
        return
    try:
        r = build_report(m.text)
    except InvalidNumber as ex:
        await m.answer(f"❌ {e(str(ex))}\n\n{HELP}")
        return
    if access.over_limit(uid):
        await m.answer(f"⏳ Дневной лимит исчерпан ({access.DAILY_LIMIT} проверок). Попробуйте завтра.")
        return

    status = await m.answer(f"🔍 Проверяю <b>{e(r.e164)}</b> по базам, реестрам и поисковикам — "
                            "это займёт до минуты…")

    spam_t = asyncio.create_task(check_spam_dbs(r))
    search_t = asyncio.create_task(deep_search(r)) if search_configured() else None
    tg_t = asyncio.create_task(tg_lookup(r.e164)) if tg_configured() and tg_lookup else None

    try:
        spam = await spam_t
    except Exception:  # noqa: BLE001
        logging.exception("spam db check failed")
        spam = []
    hits, err = (await search_t) if search_t else ([], None)
    tg = await tg_t if tg_t else None

    f = Findings(r=r, spam=spam, hits=hits if search_t and not err else None,
                 searched=search_t is not None, search_error=err,
                 companies=extract_companies(hits or []), tg=tg)

    access.audit(uid, m.from_user.username, r.e164, found=f.exact_count,
                 companies=len(f.companies), tg_found=bool(tg and tg.found))

    msgs = render_summary(f)
    await status.edit_text(msgs[0], disable_web_page_preview=True,
                           reply_markup=links_kb(r) if len(msgs) == 1 else None)
    for i, p in enumerate(msgs[1:], 1):
        await m.answer(p, disable_web_page_preview=True,
                       reply_markup=links_kb(r) if i == len(msgs) - 1 else None)

    pdf = None
    if build_pdf is not None:
        try:
            pdf = await asyncio.to_thread(build_pdf, f)
        except Exception:  # noqa: BLE001
            logging.exception("pdf build failed")
    if pdf:
        doc = BufferedInputFile(pdf, filename=f"zvit_{r.digits}.pdf")
    else:
        doc = BufferedInputFile(build_document(f).encode("utf-8"), filename=f"report_{r.digits}.txt")
    await m.answer_document(doc, caption="📄 Полный отчёт — открытые источники")


async def main() -> None:
    token = os.getenv("BOT_TOKEN")
    if not token:
        raise SystemExit("Задай переменную окружения BOT_TOKEN (токен от @BotFather)")
    bot = Bot(token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
