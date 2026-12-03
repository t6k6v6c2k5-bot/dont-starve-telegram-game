"""Логика проверки украинского номера по открытым источникам."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from urllib.parse import quote_plus

import aiohttp
import phonenumbers
from phonenumbers import carrier, geocoder, number_type, PhoneNumberType

TYPE_NAMES = {
    PhoneNumberType.MOBILE: "мобильный",
    PhoneNumberType.FIXED_LINE: "стационарный",
    PhoneNumberType.FIXED_LINE_OR_MOBILE: "стационарный/мобильный",
    PhoneNumberType.TOLL_FREE: "бесплатный (0-800)",
    PhoneNumberType.PREMIUM_RATE: "платный",
    PhoneNumberType.VOIP: "VoIP",
}

# Префиксы операторов Украины (код после 0) — на случай, если phonenumbers не знает оператора.
UA_OPERATORS = {
    "39": "Kyivstar (ex-Golden Telecom)", "67": "Kyivstar", "68": "Kyivstar",
    "96": "Kyivstar", "97": "Kyivstar", "98": "Kyivstar", "77": "Kyivstar",
    "50": "Vodafone", "66": "Vodafone", "95": "Vodafone", "99": "Vodafone", "75": "Vodafone",
    "63": "lifecell", "73": "lifecell", "93": "lifecell",
    "91": "3Mob (Тримоб)", "92": "PEOPLEnet", "94": "Интертелеком",
}


class InvalidNumber(ValueError):
    pass


@dataclass
class Report:
    e164: str            # +380XXXXXXXXX
    national: str        # 0XX XXX XX XX
    digits: str          # 380XXXXXXXXX
    local: str           # 0XXXXXXXXX
    operator: str
    kind: str
    region: str
    variants: list[str] = field(default_factory=list)
    messengers: list[tuple[str, str]] = field(default_factory=list)
    social_search: list[tuple[str, str]] = field(default_factory=list)
    spam_db: list[tuple[str, str]] = field(default_factory=list)
    web_hits: list[tuple[str, str]] | None = None  # результаты авто-поиска (если настроен API)


def parse_ua(raw: str) -> phonenumbers.PhoneNumber:
    raw = raw.strip()
    try:
        num = phonenumbers.parse(raw, "UA")
    except phonenumbers.NumberParseException as e:
        raise InvalidNumber("Не похоже на номер телефона.") from e
    if num.country_code != 380:
        raise InvalidNumber("Это не украинский номер (нужен +380).")
    if not phonenumbers.is_valid_number(num):
        raise InvalidNumber("Номер некорректный для Украины.")
    return num


def text_variants(local: str) -> list[str]:
    """Разные записи номера, как их пишут в объявлениях и постах."""
    d = local[1:]  # XXXXXXXXX без ведущего 0
    op, a, b, c = d[:2], d[2:5], d[5:7], d[7:9]
    return [
        f"+380{d}",
        f"380{d}",
        f"0{d}",
        f"+38 (0{op}) {a}-{b}-{c}",
        f"(0{op}) {a}-{b}-{c}",
        f"0{op} {a} {b} {c}",
        f"0{op}-{a}-{b}-{c}",
        f"+380 {op} {a} {b} {c}",
    ]


def _g(q: str) -> str:
    return "https://www.google.com/search?q=" + quote_plus(q)


def build_report(raw: str) -> Report:
    num = parse_ua(raw)
    e164 = phonenumbers.format_number(num, phonenumbers.PhoneNumberFormat.E164)
    digits = e164[1:]
    local = "0" + digits[3:]
    op_code = local[1:3]

    operator = carrier.name_for_number(num, "ru") or UA_OPERATORS.get(op_code, "неизвестен")
    region = geocoder.description_for_number(num, "ru") or "Украина"

    r = Report(
        e164=e164,
        national=phonenumbers.format_number(num, phonenumbers.PhoneNumberFormat.NATIONAL),
        digits=digits,
        local=local,
        operator=operator,
        kind=TYPE_NAMES.get(number_type(num), "неизвестно"),
        region=region,
    )
    r.variants = text_variants(local)

    any_fmt = " OR ".join(f'"{v}"' for v in (e164, local, r.variants[3], r.variants[5]))

    # Публичные ссылки мессенджеров — откроют профиль/чат, если номер там зарегистрирован
    # и владелец не скрыл его настройками приватности.
    r.messengers = [
        ("Telegram", f"https://t.me/{e164}"),
        ("WhatsApp", f"https://wa.me/{digits}"),
        ("Viber", f"viber://chat?number=%2B{digits}"),
    ]

    # Поиск упоминаний номера на площадках
    sites = [
        ("Facebook", "facebook.com"),
        ("Instagram", "instagram.com"),
        ("TikTok", "tiktok.com"),
        ("LinkedIn", "linkedin.com"),
        ("X / Twitter", "x.com"),
        ("Telegram (каналы/чаты)", "t.me"),
        ("OLX", "olx.ua"),
        ("Prom.ua", "prom.ua"),
        ("Rozetka", "rozetka.com.ua"),
        ("Work.ua", "work.ua"),
        ("Robota.ua", "robota.ua"),
        ("Auto.ria", "auto.ria.com"),
        ("Dom.ria", "dom.ria.com"),
        ("YouTube", "youtube.com"),
        ("VK", "vk.com"),
    ]
    r.social_search = [("Весь интернет (Google)", _g(any_fmt)),
                       ("Весь интернет (Bing)", "https://www.bing.com/search?q=" + quote_plus(any_fmt)),
                       ("Весь интернет (DuckDuckGo)", "https://duckduckgo.com/?q=" + quote_plus(any_fmt))]
    r.social_search += [(name, _g(f"site:{site} ({any_fmt})")) for name, site in sites]

    # Базы отзывов о звонках / спам-номерах
    r.spam_db = [
        ("CallFilter", f"https://callfilter.app/{digits}"),
        ("Should I Answer", f"https://www.shouldianswer.com/phone-number/{local}"),
        ("Tellows", f"https://www.tellows.com/num/%2B{digits}"),
        ("Отзывы в Google", _g(f'"{local}" OR "{e164}" кто звонил отзывы')),
    ]
    return r


async def auto_web_search(r: Report) -> list[tuple[str, str]] | None:
    """Автопоиск упоминаний через Google Programmable Search API (опционально).

    Нужны переменные окружения GOOGLE_API_KEY и GOOGLE_CSE_ID.
    Без них возвращает None — бот просто отдаст ссылки для ручной проверки.
    """
    key, cx = os.getenv("GOOGLE_API_KEY"), os.getenv("GOOGLE_CSE_ID")
    if not key or not cx:
        return None

    query = " OR ".join(f'"{v}"' for v in (r.e164, r.local, r.variants[3], r.variants[5]))
    params = {"key": key, "cx": cx, "q": query, "num": 10}
    hits: list[tuple[str, str]] = []
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as s:
            async with s.get("https://www.googleapis.com/customsearch/v1", params=params) as resp:
                if resp.status != 200:
                    return []
                data = await resp.json()
    except (aiohttp.ClientError, TimeoutError):
        return []
    for item in data.get("items", []):
        hits.append((item.get("title", "")[:80], item.get("link", "")))
    return hits
