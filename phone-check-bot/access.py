"""Доступ к боту, дневные лимиты и журнал проверок (аудит).

Переменные окружения:
  ALLOWED_USERS   — Telegram ID через запятую, кому можно пользоваться ботом.
                    Пусто — бот открыт для всех.
  ADMIN_IDS       — ID администраторов: команды /log, /export_log, всегда есть доступ.
  DAILY_LIMIT     — проверок в сутки на пользователя (0 или пусто — без лимита).
  DATA_DIR        — куда писать журнал (на Railway — подключённый том, напр. /data).
"""
from __future__ import annotations

import json
import os
import threading
from datetime import datetime, timezone


def _ids(var: str) -> set[int]:
    return {int(x) for x in os.getenv(var, "").replace(" ", "").split(",") if x.strip().isdigit()}


ADMINS = _ids("ADMIN_IDS")
ALLOWED = _ids("ALLOWED_USERS")
DAILY_LIMIT = int(os.getenv("DAILY_LIMIT", "0") or 0)
DATA_DIR = os.getenv("DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))
LOG_PATH = os.path.join(DATA_DIR, "audit.jsonl")
_lock = threading.Lock()


def is_admin(uid: int) -> bool:
    return uid in ADMINS


def is_allowed(uid: int) -> bool:
    return not ALLOWED or uid in ALLOWED or uid in ADMINS


def _today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def used_today(uid: int) -> int:
    if not os.path.exists(LOG_PATH):
        return 0
    day, n = _today(), 0
    with _lock, open(LOG_PATH, encoding="utf-8") as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if e.get("uid") == uid and e.get("ts", "").startswith(day):
                n += 1
    return n


_reserved: dict[tuple[int, str], int] = {}


def reserve(uid: int) -> bool:
    """Атомарно занимает одну проверку из дневного лимита. False — лимит исчерпан.
    Считаем в памяти сразу при старте, иначе параллельные запросы проскакивают лимит."""
    if not DAILY_LIMIT or is_admin(uid):
        return True
    today = _today()
    key = (uid, today)
    n = None if key in _reserved else used_today(uid)   # чтение файла — вне блокировки
    with _lock:
        for k in [k for k in _reserved if k[1] != today]:  # вчерашние счётчики не нужны
            del _reserved[k]
        if n is not None:
            _reserved.setdefault(key, n)
        if _reserved[key] >= DAILY_LIMIT:
            return False
        _reserved[key] += 1
        return True


def audit(uid: int, username: str | None, number: str, **extra) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    entry = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"),
             "uid": uid, "user": username, "number": number, **extra}
    with _lock, open(LOG_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


def tail(n: int = 30) -> list[dict]:
    if not os.path.exists(LOG_PATH):
        return []
    with _lock, open(LOG_PATH, encoding="utf-8") as f:
        lines = f.readlines()[-n:]
    out = []
    for line in lines:
        try:
            out.append(json.loads(line))
        except ValueError:
            pass
    return out
