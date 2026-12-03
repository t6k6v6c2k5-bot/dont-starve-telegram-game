"""Доступ к боту, дневные лимиты и журнал проверок (аудит).

Переменные окружения:
  ALLOWED_USERS   — Telegram ID через запятую, кому можно пользоваться ботом.
                    Пусто — бот открыт для всех.
  ADMIN_IDS       — ID администраторов: команды /log, /export_log, всегда есть доступ.
  DAILY_LIMIT     — проверок в сутки на пользователя (0 или пусто — без лимита).
  DATA_DIR        — куда писать журнал (на Railway — подключённый том, напр. /data).

Без переменных администратора можно назначить из чата: при старте бот пишет в лог
одноразовый код, владелец отправляет боту «/claim КОД». После этого бот закрыт для чужих:
доступ — администраторам и тем, кого они добавили командой /allow.
"""
from __future__ import annotations

import json
import logging
import os
import secrets
import threading
from datetime import datetime, timezone


def _ids(var: str) -> set[int]:
    return {int(x) for x in os.getenv(var, "").replace(" ", "").split(",") if x.strip().isdigit()}


ADMINS = _ids("ADMIN_IDS")
ALLOWED = _ids("ALLOWED_USERS")
DAILY_LIMIT = int(os.getenv("DAILY_LIMIT", "0") or 0)
DATA_DIR = os.getenv("DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))
LOG_PATH = os.path.join(DATA_DIR, "audit.jsonl")
ROLES_PATH = os.path.join(DATA_DIR, "roles.json")
_lock = threading.Lock()


def _roles() -> dict:
    try:
        with open(ROLES_PATH, encoding="utf-8") as fh:
            d = json.load(fh)
        return {"admins": set(d.get("admins", [])), "allowed": set(d.get("allowed", []))}
    except (OSError, ValueError):
        return {"admins": set(), "allowed": set()}


def _save_roles(d: dict) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = ROLES_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump({k: sorted(v) for k, v in d.items()}, fh)
    os.replace(tmp, ROLES_PATH)


def is_admin(uid: int) -> bool:
    return uid in ADMINS or uid in _roles()["admins"]


def has_admin() -> bool:
    return bool(ADMINS or _roles()["admins"])


def is_allowed(uid: int) -> bool:
    if is_admin(uid) or uid in ALLOWED:
        return True
    r = _roles()
    if uid in r["allowed"]:
        return True
    # пока ни администратора, ни белого списка нет — бот открыт (первичная настройка)
    return not (ALLOWED or r["allowed"] or has_admin())


CLAIM_CODE = "" if has_admin() else secrets.token_hex(4).upper()
if CLAIM_CODE:
    logging.getLogger(__name__).warning("ADMIN CLAIM CODE: %s  (отправьте боту: /claim %s)",
                                        CLAIM_CODE, CLAIM_CODE)


def claim(uid: int, code: str) -> bool:
    """Назначить первого администратора по коду из лога. Срабатывает один раз."""
    global CLAIM_CODE
    with _lock:
        if not CLAIM_CODE or has_admin() or not secrets.compare_digest(code.strip().upper(), CLAIM_CODE):
            return False
        r = _roles()
        r["admins"].add(uid)
        _save_roles(r)
        CLAIM_CODE = ""
        return True


def set_allowed(uid: int, allowed: bool) -> None:
    with _lock:
        r = _roles()
        (r["allowed"].add if allowed else r["allowed"].discard)(uid)
        _save_roles(r)


def allowed_list() -> list[int]:
    return sorted(_roles()["allowed"] | ALLOWED)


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
