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


def tg_configured() -> bool:
    return all(os.getenv(k) for k in ("TG_API_ID", "TG_API_HASH", "TG_SESSION"))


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
        from telethon import TelegramClient
        from telethon.sessions import StringSession
        _client = TelegramClient(StringSession(os.environ["TG_SESSION"]),
                                 int(os.environ["TG_API_ID"]), os.environ["TG_API_HASH"])
    if not _client.is_connected():
        await _client.connect()
    if not await _client.is_user_authorized():
        raise RuntimeError("сессия TG_SESSION недействительна — создайте заново make_tg_session.py")
    return _client


async def tg_lookup(e164: str) -> TgInfo:
    global _last
    from telethon import errors, functions, types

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
                return TgInfo(found=False)
            u = res.users[0]
            try:
                await client(functions.contacts.DeleteContactsRequest(id=[u.id]))
            except Exception:  # noqa: BLE001
                log.warning("could not delete temp contact", exc_info=True)
            name = " ".join(x for x in (u.first_name, u.last_name) if x) or None
            return TgInfo(found=True, user_id=u.id, username=u.username, name=name,
                          premium=bool(u.premium), verified=bool(u.verified), bot=bool(u.bot),
                          last_seen=_status(u))
        except errors.FloodWaitError as e:
            return TgInfo(found=False, error=f"Telegram просит подождать {e.seconds} с")
        except Exception as e:  # noqa: BLE001
            log.exception("tg lookup failed")
            return TgInfo(found=False, error=str(e) or type(e).__name__)
