"""Проверка номера в Telegram официальным API — метод bellingcat/telegram-phone-number-checker.

Номер временно добавляется в контакты служебного аккаунта; Telegram отдаёт только то,
что пользователь сам разрешил показывать (имя, username). Если человек запретил поиск
по номеру — ответ «не найден». Контакт сразу удаляется. Фото не скачивается.

Нужны переменные окружения: TG_API_ID, TG_API_HASH (my.telegram.org) и TG_SESSION —
строка сессии служебного аккаунта (создаётся скриптом make_tg_session.py).
Используйте ОТДЕЛЬНЫЙ аккаунт: за частые проверки Telegram может его ограничить.
"""
from __future__ import annotations

import asyncio
import logging
import os
import random
import time
from dataclasses import dataclass

log = logging.getLogger(__name__)

MIN_INTERVAL = float(os.getenv("TG_MIN_INTERVAL", "10"))  # секунд между проверками

try:
    from telethon import TelegramClient, errors, functions, types
    from telethon.sessions import StringSession
    HAVE_TELETHON = True
except ImportError:  # библиотека не установлена — проверка просто выключена
    HAVE_TELETHON = False

    class errors:  # noqa: N801 — заглушки, чтобы except-блоки в bot.py не падали
        class PhoneCodeInvalidError(Exception): ...
        class PasswordHashInvalidError(Exception): ...

_client = None
_lock = asyncio.Lock()
_last = 0.0


@dataclass
class TgInfo:
    found: bool
    user_id: int | None = None
    username: str | None = None
    name: str | None = None
    premium: bool = False
    verified: bool = False
    bot: bool = False
    last_seen: str | None = None
    error: str | None = None


SESSION_FILE = os.path.join(os.getenv("DATA_DIR", os.path.join(os.path.dirname(__file__), "data")),
                            "tg_session.txt")


def _session_string() -> str:
    """Сессия из файла /tg_login (свежее) или из переменной TG_SESSION."""
    try:
        with open(SESSION_FILE, encoding="utf-8") as fh:
            if s := fh.read().strip():
                return s
    except OSError:
        pass
    return os.getenv("TG_SESSION", "")


API_FILE = os.path.join(os.path.dirname(SESSION_FILE), "tg_api.json")


def _api() -> tuple[int, str] | None:
    """api_id/api_hash из переменных окружения или из файла, сохранённого через /tg_login."""
    if os.getenv("TG_API_ID") and os.getenv("TG_API_HASH"):
        return int(os.environ["TG_API_ID"]), os.environ["TG_API_HASH"]
    try:
        import json
        with open(API_FILE, encoding="utf-8") as fh:
            d = json.load(fh)
        return int(d["api_id"]), str(d["api_hash"])
    except (OSError, ValueError, KeyError):
        return None


def save_api(api_id: int, api_hash: str) -> None:
    import json
    os.makedirs(os.path.dirname(API_FILE), exist_ok=True)
    fd = os.open(API_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        json.dump({"api_id": api_id, "api_hash": api_hash}, fh)


def api_configured() -> bool:
    return HAVE_TELETHON and _api() is not None


def tg_configured() -> bool:
    return api_configured() and bool(_session_string())


# ── Вход служебного аккаунта прямо из чата с ботом (/tg_login) ────────────────
_login: dict = {}


def _new_client(session: str = ""):
    # flood_sleep_threshold=0: FloodWait возвращается ошибкой, а не тихим сном под блокировкой
    api_id, api_hash = _api()
    return TelegramClient(StringSession(session), api_id, api_hash,
                          flood_sleep_threshold=0, connection_retries=2, timeout=10)


async def login_start(phone: str) -> None:
    await login_cancel()                  # закрываем предыдущую попытку входа
    client = _new_client()
    await client.connect()
    try:
        sent = await client.send_code_request(phone)
    except Exception:
        await client.disconnect()
        raise
    _login.clear()
    _login.update(client=client, phone=phone, hash=sent.phone_code_hash)


async def login_code(code: str) -> str:
    """'ok' — вошли, 'password' — нужен пароль двухэтапной проверки."""
    client = _login["client"]
    try:
        await client.sign_in(_login["phone"], code, phone_code_hash=_login["hash"])
    except errors.SessionPasswordNeededError:
        return "password"
    _save(client)
    return "ok"


async def login_password(password: str) -> None:
    client = _login["client"]
    await client.sign_in(password=password)
    _save(client)


def _save(client) -> None:
    global _client
    os.makedirs(os.path.dirname(SESSION_FILE), exist_ok=True)
    fd = os.open(SESSION_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        fh.write(client.session.save())
    old, _client = _client, client        # сразу используем для проверок
    _login.clear()
    if old is not None and old is not client:
        asyncio.ensure_future(old.disconnect())


async def login_cancel() -> None:
    c = _login.get("client")
    _login.clear()
    if c is not None:
        await c.disconnect()


def _status(user) -> str | None:
    from telethon.tl import types as t
    st = getattr(user, "status", None)
    if st is None:
        return None
    if isinstance(st, t.UserStatusOnline):
        return "сейчас в сети"
    if isinstance(st, t.UserStatusOffline):
        return "был(а) " + st.was_online.strftime("%d.%m.%Y %H:%M UTC")
    if isinstance(st, t.UserStatusRecently):
        return "был(а) недавно"
    if isinstance(st, t.UserStatusLastWeek):
        return "был(а) на этой неделе"
    if isinstance(st, t.UserStatusLastMonth):
        return "был(а) в этом месяце"
    return "скрыто"


async def _get_client():
    global _client
    if _client is None:
        _client = _new_client(_session_string())
    if not _client.is_connected():
        await _client.connect()
    if not await _client.is_user_authorized():
        raise RuntimeError("сессия Telegram недействительна — администратору нужно заново выполнить /tg_login")
    return _client


async def tg_lookup(e164: str) -> TgInfo:
    global _last
    async with _lock:  # по одной проверке за раз и не чаще MIN_INTERVAL
        wait = MIN_INTERVAL - (time.monotonic() - _last)
        if wait > 0:
            await asyncio.sleep(wait)
        _last = time.monotonic()
        try:
            client = await _get_client()
            contact = types.InputPhoneContact(client_id=random.randrange(-2**63, 2**63),
                                              phone=e164, first_name="check", last_name="")
            res = await client(functions.contacts.ImportContactsRequest([contact]))
            if not res.users:
                if getattr(res, "retry_contacts", None):
                    return TgInfo(found=False, error="Telegram временно ограничил проверку — повторите позже")
                return TgInfo(found=False)
            u = res.users[0]
            try:
                await client(functions.contacts.DeleteContactsRequest(id=[u.id]))
                # Пока номер был в контактах, Telegram отдаёт НАШУ подпись («check»).
                # После удаления запрашиваем профиль заново — имя, которое человек указал сам.
                fresh = await client(functions.users.GetUsersRequest(
                    [types.InputUser(u.id, u.access_hash)]))
                if fresh:
                    u = fresh[0]
            except Exception:  # noqa: BLE001
                log.warning("could not delete temp contact / refetch user", exc_info=True)
            name = " ".join(x for x in (u.first_name, u.last_name) if x) or None
            return TgInfo(found=True, user_id=u.id, username=u.username, name=name,
                          premium=bool(u.premium), verified=bool(u.verified), bot=bool(u.bot))
        except errors.FloodWaitError as e:
            return TgInfo(found=False, error=f"Telegram просит подождать {e.seconds} с")
        except Exception as e:  # noqa: BLE001
            log.exception("tg lookup failed")
            return TgInfo(found=False, error=str(e) or type(e).__name__)
