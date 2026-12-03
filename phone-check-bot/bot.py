"""Telegram-бот: проверка украинского номера по открытым источникам."""
import asyncio
import html
import logging
import os

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (BufferedInputFile, FSInputFile, InlineKeyboardButton,
                           InlineKeyboardMarkup, Message)

import access
import hashlib
import phonenumbers
import re
import uuid
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from lookup import (Findings, InvalidNumber, Report, build_report, check_spam_dbs, coverage,
                    deep_search, enrich, enrich_companies, extract_companies, number_pattern,
                    risk_verdict, search_configured)
from report import build_document

try:
    from report_pdf import build_pdf
except Exception:  # noqa: BLE001 — без reportlab отчёт уйдёт текстом
    build_pdf = None

import opendata
import tg_check
from tg_check import tg_configured, tg_lookup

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
    "Для каждой находки — <b>текст страницы вокруг номера</b>, дата загрузки и SHA-256.\n"
    "Можно указать основание или номер дела через пробел после номера:\n"
    "<code>0671234567 справа 2-123/2026</code> — попадёт в отчёт и журнал.\n\n"
    "Итог — PDF-отчёт. /myid — ваш Telegram ID."
)


# ── Клавиатура и сообщения ───────────────────────────────────────────────────
def links_kb(r: Report) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=n, url=u) for n, u in r.messengers if u.startswith("http")]])


def _short(t: str, n: int = 220) -> str:
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0] + "…"


def render_summary(f: Findings) -> list[str]:
    r = f.r
    text, level = risk_verdict(f.spam, f)
    out = [
        f"📱 <b>{e(r.e164)}</b>  ({e(r.national)})\n"
        f"{e(r.operator)} · {e(r.kind)} · {e(r.region)}\n\n"
        f"{LEVEL_ICON[level]} <b>{e(text)}</b>"
    ]
    if f.notes:
        out.append("\n".join(f"❗️ {e(n)}" for n in f.notes))

    if f.registry:
        blk = [f"🏛 <b>Номер в официальных госреестрах: {len(f.registry)}</b>"]
        for m in f.registry[:8]:
            blk.append(f"• <b>{e(m.role)}</b>: {e(_short(m.name, 160))}")
            if m.details:
                blk.append(f"   {e(_short(m.details, 200))}")
            blk.append(f"   <i>источник: <a href=\"{e(m.url)}\">{e(m.source)}</a></i>")
        out.append("\n".join(blk))
    elif f.registry_ready:
        out.append("🏛 В реестрах адвокатов, нотариусов и судебных экспертов номера нет.")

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
            link = c.card_url or c.youcontrol or c.source
            blk.append(f"• <a href=\"{e(link)}\"><b>{e(c.name or 'без названия')}</b></a>{code}")
            for label, val in (("статус", c.status), ("руководитель", c.director),
                               ("адрес", c.address), ("деятельность", c.kved),
                               ("зарегистрирована", c.reg_date)):
                if val:
                    blk.append(f"   {label}: {e(_short(val, 120))}")
        out.append("\n".join(blk))

    if f.tg is not None:
        t = f.tg
        if t.error:
            out.append(f"✈️ <b>Telegram:</b> проверка не удалась — {e(t.error)}")
        elif t.found:
            bits = [f"имя: <b>{e(t.name or '—')}</b>"]
            if t.username:
                bits.append(f"@{e(t.username)}")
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
            pat = number_pattern(f.r)
            blk = [f"🌐 <b>Номер найден на страницах: {f.exact_count}</b>"]
            for cat, hs in groups:
                blk.append(f"\n<b>{e(cat)}</b> — {len(hs)}")
                for h in hs[:4]:
                    blk.append(f"• <a href=\"{e(h.url)}\">{e(h.page_title or h.title or h.url)}</a>")
                    quote = _quote(h.contexts[0], pat) if h.contexts else _short(h.snippet or "")
                    if quote:
                        blk.append(f"  <i>«{e(quote)}»</i>")
                if len(hs) > 4:
                    blk.append(f"  …ещё {len(hs) - 4} — в PDF")
            out.append("\n".join(blk))

    return split_messages(out)


def _quote(t: str, pat, n: int = 220) -> str:
    """Кусок цитаты, в котором точно виден номер (а не 220 символов перед ним)."""
    m = pat.search(t)
    if not m or len(t) <= n:
        return _short(t, n)
    a = max(0, m.start() - n // 2)
    b = min(len(t), a + n)
    return ("…" if a else "") + t[a:b].strip(" …") + ("…" if b < len(t) else "")


def split_messages(blocks: list[str], limit: int = 3500) -> list[str]:
    """Режет по лимиту Telegram (4096) построчно: блок может быть длиннее одного сообщения.
    Строки не разрываются посередине, поэтому HTML-теги внутри строки остаются целыми."""
    msgs, cur = [], ""
    for block in blocks:
        for line in (block + "\n").split("\n"):
            if len(line) > limit:                      # аварийно: очень длинная строка
                line = html.escape(re.sub(r"<[^>]+>", "", line))[:limit - 10] + "…"
            if cur and len(cur) + len(line) + 1 > limit:
                msgs.append(cur.rstrip())
                cur = ""
            cur += line + "\n"
    if cur.strip():
        msgs.append(cur.rstrip())
    return msgs or ["—"]


# ── Команды ──────────────────────────────────────────────────────────────────
@dp.message(CommandStart())
@dp.message(Command("help"))
async def start(m: Message) -> None:
    await m.answer(HELP)


@dp.message(Command("claim"))
async def claim_admin(m: Message) -> None:
    code = (m.text or "").partition(" ")[2]
    if access.claim(m.from_user.id, code):
        await m.answer("👑 Вы администратор. Бот теперь закрыт для посторонних.\n\n"
                       "• /allow <code>ID</code> — дать доступ сотруднику (ID он узнает командой /myid)\n"
                       "• /deny <code>ID</code> — забрать доступ · /users — список\n"
                       "• /tg_login — подключить проверку Telegram\n"
                       "• /sources — госреестры · /log — журнал проверок")
    else:
        await m.answer("Код неверный или администратор уже назначен.")


@dp.message(Command("allow", "deny"))
async def allow_user(m: Message) -> None:
    if not access.is_admin(m.from_user.id):
        return
    arg = (m.text or "").partition(" ")[2].strip()
    if not arg.isdigit():
        await m.answer("Формат: <code>/allow 123456789</code> (ID пользователь узнаёт командой /myid).")
        return
    allow = m.text.startswith("/allow")
    access.set_allowed(int(arg), allow)
    await m.answer(("✅ Доступ выдан: " if allow else "🚫 Доступ закрыт: ") + f"<code>{arg}</code>")


@dp.message(Command("users"))
async def list_users(m: Message) -> None:
    if not access.is_admin(m.from_user.id):
        return
    ids = access.allowed_list()
    await m.answer("👥 Доступ есть у: " + (", ".join(f"<code>{i}</code>" for i in ids) or "только администраторы"))


@dp.message(Command("myid"))
async def myid(m: Message) -> None:
    await m.answer(f"Ваш Telegram ID: <code>{m.from_user.id}</code>")


@dp.message(Command("sources"))
async def show_sources(m: Message) -> None:
    """Состояние госреестров; «/sources update» — принудительно обновить."""
    if not access.is_admin(m.from_user.id):
        return
    if "update" in (m.text or ""):
        await m.answer("⏳ Обновляю реестры с data.gov.ua (около минуты)…")
        res = await opendata.sync(force=True)
        await m.answer("\n".join(f"• {e(k)}: {e(v)}" for k, v in res.items()))
        return
    st = opendata.status()
    lines = ["🏛 <b>Госреестры</b>"]
    for src, meta in opendata.SOURCES.items():
        x = st.get(src)
        when = datetime.fromtimestamp(x["updated"], timezone.utc).strftime("%Y-%m-%d") if x else ""
        lines.append(f"• {e(meta['title'])}: " + (f"{x['rows']} записей, обновлено {when}" if x else "не загружен"))
    lines.append("\nОбновить сейчас: <code>/sources update</code>")
    await m.answer("\n".join(lines))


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
class TgLogin(StatesGroup):
    api_id = State()
    api_hash = State()
    phone = State()
    code = State()
    password = State()


async def _drop(m: Message) -> None:
    """Удаляем из чата сообщения с кодом/паролем."""
    try:
        await m.delete()
    except Exception:  # noqa: BLE001
        pass


@dp.message(Command("tg_login"))
async def tg_login(m: Message, state: FSMContext) -> None:
    if not access.is_admin(m.from_user.id):
        return
    if not tg_check.HAVE_TELETHON:
        await m.answer("На сервере не установлена библиотека telethon.")
        return
    if not tg_check.api_configured():
        await state.set_state(TgLogin.api_id)
        await m.answer("🔐 Подключение проверки Telegram — 3 шага, всё здесь в чате.\n\n"
                       "<b>Шаг 1.</b> Откройте https://my.telegram.org → войдите номером "
                       "<b>служебного</b> аккаунта → <b>API development tools</b> → заполните "
                       "App title / Short name любыми словами → <b>Create application</b>.\n\n"
                       "Пришлите сюда <b>App api_id</b> (число). /cancel — отмена.")
        return
    await state.set_state(TgLogin.phone)
    await m.answer("🔐 Вход служебного аккаунта для проверки номеров в Telegram.\n"
                   "Используйте <b>отдельный</b> аккаунт, не личный.\n\n"
                   "Пришлите номер служебного аккаунта (+380…). /cancel — отмена.")


@dp.message(Command("cancel"), StateFilter(TgLogin))
async def tg_cancel(m: Message, state: FSMContext) -> None:
    await state.clear()
    await tg_check.login_cancel()
    await m.answer("Вход отменён.")


@dp.message(TgLogin.api_id, F.text)
async def tg_api_id(m: Message, state: FSMContext) -> None:
    v = m.text.strip()
    if not v.isdigit():
        await m.answer("api_id — это число, например <code>1234567</code>. Пришлите ещё раз или /cancel.")
        return
    await state.update_data(api_id=int(v))
    await state.set_state(TgLogin.api_hash)
    await m.answer("<b>Шаг 2.</b> Теперь <b>App api_hash</b> — строка из 32 символов (сообщение удалю).")


@dp.message(TgLogin.api_hash, F.text)
async def tg_api_hash(m: Message, state: FSMContext) -> None:
    v = m.text.strip()
    await _drop(m)
    if not re.fullmatch(r"[0-9a-fA-F]{32}", v):
        await m.answer("api_hash — 32 символа (цифры и буквы a–f). Пришлите ещё раз или /cancel.")
        return
    tg_check.save_api((await state.get_data())["api_id"], v.lower())
    await state.set_state(TgLogin.phone)
    await m.answer("✅ Ключи сохранены.\n\n<b>Шаг 3.</b> Пришлите номер служебного аккаунта (+380…) — "
                   "Telegram пришлёт в него код входа.")


@dp.message(TgLogin.phone, F.text)
async def tg_phone(m: Message, state: FSMContext) -> None:
    try:
        await tg_check.login_start(m.text.strip())
    except Exception as ex:  # noqa: BLE001
        await state.clear()
        await m.answer(f"❌ Не удалось отправить код: {e(str(ex))}")
        return
    await state.set_state(TgLogin.code)
    await m.answer("Telegram прислал код в служебный аккаунт.\n"
                   "⚠️ Пришлите его <b>с пробелами между цифрами</b> (например <code>1 2 3 4 5</code>) — "
                   "иначе Telegram заметит пересылку кода и аннулирует его.")


@dp.message(TgLogin.code, F.text)
async def tg_code(m: Message, state: FSMContext) -> None:
    code = re.sub(r"\D", "", m.text)
    await _drop(m)
    try:
        res = await tg_check.login_code(code)
    except tg_check.errors.PhoneCodeInvalidError:
        # не сбрасываем вход: повторный запрос кода Telegram быстро блокирует на часы
        await m.answer("❌ Код неверный — пришлите ещё раз (с пробелами между цифрами) или /cancel.")
        return
    except Exception as ex:  # noqa: BLE001
        await state.clear()
        await tg_check.login_cancel()
        await m.answer(f"❌ Код не подошёл: {e(str(ex))}. Начните заново: /tg_login")
        return
    if res == "password":
        await state.set_state(TgLogin.password)
        await m.answer("Включена двухэтапная проверка — пришлите пароль (сообщение удалю).")
        return
    await state.clear()
    await m.answer("✅ Готово. Проверка номеров в Telegram включена.")


@dp.message(TgLogin.password, F.text)
async def tg_password(m: Message, state: FSMContext) -> None:
    pw = m.text
    await _drop(m)
    try:
        await tg_check.login_password(pw)
    except tg_check.errors.PasswordHashInvalidError:
        await m.answer("❌ Пароль неверный — пришлите ещё раз или /cancel.")
        return
    except Exception as ex:  # noqa: BLE001
        await state.clear()
        await tg_check.login_cancel()
        await m.answer(f"❌ Пароль не подошёл: {e(str(ex))}. Начните заново: /tg_login")
        return
    await state.clear()
    await m.answer("✅ Готово. Проверка номеров в Telegram включена.")


_NUM = re.compile(r"(?:\+?3?8)?[\s(\-]*0[\d\s()\-]{8,14}\d|\+?380\d{9}")


def split_input(text: str) -> tuple[str, str]:
    """Номер и необязательное основание/номер дела из одного сообщения."""
    try:   # libphonenumber не «съедает» соседние цифры номера дела, в отличие от регулярки
        # номера дел вида 1-кп/123/2026 маскируем пробелами, чтобы их цифры не прилипли к телефону
        masked = re.sub(r"\S*/\S*", lambda x: " " * len(x.group(0)), text)
        for pm in phonenumbers.PhoneNumberMatcher(masked, "UA", leniency=phonenumbers.Leniency.VALID):
            if pm.number.country_code == 380:
                return text[pm.start:pm.end], (text[:pm.start] + " " + text[pm.end:]).strip(" ,;:-—")[:200]
    except Exception:  # noqa: BLE001
        pass
    m = _NUM.search(text)
    if not m:
        return text.strip(), ""
    return m.group(0), (text[:m.start()] + " " + text[m.end():]).strip(" ,;:-—")[:200]


@dp.message(F.text)
async def check(m: Message) -> None:
    uid = m.from_user.id
    if not access.is_allowed(uid):
        await m.answer("⛔️ Нет доступа. Передайте администратору ваш ID: "
                       f"<code>{uid}</code>")
        return
    raw_num, purpose = split_input(m.text)
    try:
        r = build_report(raw_num)
    except InvalidNumber as ex:
        await m.answer(f"❌ {e(str(ex))}\n\n{HELP}")
        return
    if not access.reserve(uid):
        await m.answer(f"⏳ Дневной лимит исчерпан ({access.DAILY_LIMIT} проверок). Попробуйте завтра.")
        return

    req_id = uuid.uuid4().hex[:10].upper()
    now = datetime.now(timezone.utc)
    started = (now.astimezone(ZoneInfo("Europe/Kyiv")).strftime("%Y-%m-%d %H:%M:%S Київ")
               + now.strftime(" (%H:%M:%S UTC)"))
    status = await m.answer(f"🔍 Запрос <code>{req_id}</code>: проверяю <b>{e(r.e164)}</b> по базам, "
                            "реестрам, соцсетям и объявлениям, открываю найденные страницы — до 1–2 минут…")

    spam_t = asyncio.create_task(check_spam_dbs(r))
    tg_t = asyncio.create_task(tg_lookup(r.e164)) if tg_configured() and tg_lookup else None
    hits, err, errs = [], None, []
    if search_configured():
        try:
            hits, err, errs = await deep_search(r)
        except Exception as ex:  # noqa: BLE001
            logging.exception("search failed")
            hits, err, errs = [], str(ex) or type(ex).__name__, []
        if hits:
            try:
                await enrich(r, hits)
            except Exception:  # noqa: BLE001
                logging.exception("enrich failed")
    try:
        spam = await spam_t
    except Exception:  # noqa: BLE001
        logging.exception("spam db check failed")
        spam = []
    tg = None
    if tg_t:
        try:
            tg = await asyncio.wait_for(tg_t, timeout=45)
        except asyncio.TimeoutError:
            tg = tg_check.TgInfo(found=False, error="Telegram не ответил за 45 с (очередь проверок) — повторите позже")
        except Exception:  # noqa: BLE001
            logging.exception("telegram check failed")

    companies = extract_companies(hits or [])
    if companies:
        try:
            await enrich_companies(companies)
        except Exception:  # noqa: BLE001
            logging.exception("company enrichment failed")

    who = f"@{m.from_user.username}" if m.from_user.username else (m.from_user.full_name or str(uid))
    try:
        registry = await asyncio.to_thread(opendata.lookup, r.core)
        registry_ready = bool(opendata.status())
    except Exception:  # noqa: BLE001
        logging.exception("registry lookup failed")
        registry, registry_ready = [], False
    f = Findings(r=r, spam=spam, registry=registry, registry_ready=registry_ready, hits=hits if search_configured() and not err else None,
                 searched=search_configured(), search_error=err,
                 companies=companies, tg=tg,
                 search_partial=len(errs) if not err else 0, request_id=req_id,
                 purpose=purpose, requested_by=f"{who} (ID {uid})", started_at=started)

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
        data, name = pdf, f"zvit_{r.digits}_{req_id}.pdf"
    else:
        data, name = build_document(f).encode("utf-8"), f"report_{r.digits}_{req_id}.txt"
    digest = hashlib.sha256(data).hexdigest()
    access.audit(uid, m.from_user.username, r.e164, request_id=req_id, purpose=purpose,
                 found=f.exact_count, companies=len(f.companies),
                 registry=len(f.registry), tg_found=bool(tg and tg.found), report_sha256=digest)
    await m.answer_document(BufferedInputFile(data, filename=name),
                            caption=f"📄 Отчёт по запросу <code>{req_id}</code>\n"
                                    f"SHA-256 файла: <code>{digest}</code>")


async def main() -> None:
    token = os.getenv("BOT_TOKEN")
    if not token:
        raise SystemExit("Задай переменную окружения BOT_TOKEN (токен от @BotFather)")
    bot = Bot(token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    sync_task = asyncio.create_task(opendata.sync_forever())   # госреестры: загрузка/обновление раз в неделю
    try:
        await dp.start_polling(bot)
    finally:
        sync_task.cancel()


if __name__ == "__main__":
    asyncio.run(main())
