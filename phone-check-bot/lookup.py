"""Логика проверки украинского номера по открытым источникам."""
from __future__ import annotations

import asyncio
import html as htmllib
import os
import re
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
    core: str = ""       # XXXXXXXXX — 9 цифр без кода страны и нуля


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
        f"+380{d}",                      # 0
        f"380{d}",                       # 1
        f"0{d}",                         # 2
        f"+38 (0{op}) {a}-{b}-{c}",      # 3
        f"(0{op}) {a}-{b}-{c}",          # 4
        f"0{op} {a} {b} {c}",            # 5
        f"0{op}-{a}-{b}-{c}",            # 6
        f"+380 {op} {a} {b} {c}",        # 7
        f"0{op} {a} {b}{c}",             # 8
        f"0{op}-{a}-{b}{c}",             # 9
        f"(0{op}) {a} {b} {c}",          # 10
        f"(0{op}){a}{b}{c}",             # 11
        f"+38 0{op} {a} {b} {c}",        # 12
        f"+38(0{op}){a}-{b}-{c}",        # 13
        f"0{op} {d[2:4]} {d[4:6]} {d[6:9]}",  # 14
        f"80{d}",                        # 15 (старый формат 8-0XX)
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
        core=digits[3:],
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
        ("Threads", "threads.net"),
        ("Pinterest", "pinterest.com"),
        ("Besplatka", "besplatka.ua"),
        ("Lun / Flatfy", "lun.ua"),
        ("Kidstaff", "kidstaff.com.ua"),
        ("Shafa", "shafa.ua"),
        ("Google Maps / отзывы", "google.com/maps"),
        ("YouControl", "youcontrol.com.ua"),
        ("Opendatabot", "opendatabot.ua"),
        ("Prozorro", "prozorro.gov.ua"),
        ("Telegraph", "telegra.ph"),
        ("Документы PDF", "__pdf__"),
    ]
    r.social_search = [("Весь интернет (Google)", _g(any_fmt)),
                       ("Весь интернет (Bing)", "https://www.bing.com/search?q=" + quote_plus(any_fmt)),
                       ("Весь интернет (DuckDuckGo)", "https://duckduckgo.com/?q=" + quote_plus(any_fmt))]
    r.social_search += [
        (name, _g(f"filetype:pdf ({any_fmt})" if site == "__pdf__" else f"site:{site} ({any_fmt})"))
        for name, site in sites
    ]

    # Базы отзывов о звонках / спам-номерах
    r.spam_db = [
        ("КтоЗвонил", f"https://ktozvonil.net/nomer/{digits}"),
        ("Телефонний довідник", f"https://www.telefonnyjdovidnyk.com.ua/nomer/{local}"),
        ("CallFilter", f"https://callfilter.app/{digits}"),
        ("Tellows", f"https://www.tellows.com/num/%2B{digits}"),
        ("Отзывы в Google", _g(f'"{local}" OR "{e164}" кто звонил отзывы')),
    ]
    return r


# ---------------------------------------------------------------------------
# Автоматические проверки
# ---------------------------------------------------------------------------

UA = {"User-Agent": "PhoneCheckBot/1.0 (Telegram bot; public phone reputation lookup)"}
TIMEOUT = aiohttp.ClientTimeout(total=15)


def _text(page: str) -> str:
    page = re.sub(r"(?s)<(script|style).*?</\1>", " ", page)
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", page)))


async def _get(s: aiohttp.ClientSession, url: str) -> str | None:
    try:
        async with s.get(url, headers=UA) as resp:
            return await resp.text() if resp.status == 200 else None
    except (aiohttp.ClientError, asyncio.TimeoutError, UnicodeDecodeError):
        return None


@dataclass
class SpamInfo:
    source: str
    url: str
    summary: str        # короткая строка для отчёта
    has_data: bool      # есть ли отзывы/оценки


async def check_spam_dbs(r: Report) -> list[SpamInfo]:
    """Сам заходит в базы отзывов о звонках и вытаскивает сводку."""
    out: list[SpamInfo] = []
    async with aiohttp.ClientSession(timeout=TIMEOUT) as s:
        kz_url = f"https://ktozvonil.net/nomer/{r.digits}"
        td_url = f"https://www.telefonnyjdovidnyk.com.ua/nomer/{r.local}"
        kz, td = await asyncio.gather(_get(s, kz_url), _get(s, td_url))

    if kz:
        t = _text(kz)
        reviews = re.search(r"(\d+)\s+отзыв", t)
        views = re.search(r"(\d[\d\s]*)\s+просмотр", t)
        n = int(reviews.group(1)) if reviews else 0
        parts = [f"отзывов: {n}"]
        if views:
            parts.append(f"просмотров: {views.group(1).strip()}")
        out.append(SpamInfo("КтоЗвонил", kz_url, ", ".join(parts), n > 0))

    if td:
        t = _text(td)
        parts = []
        owner = re.search(r"<title>\s*\d+:\s*([^<]+?)(?:\s+[–-]\s[^<]*)?</title>", td)
        has_owner = bool(owner) and "належить компанії" in t
        if has_owner:
            parts.append(f"в справочнике записан на: {htmllib.unescape(owner.group(1)).strip()[:80]}")
        danger = re.search(r"Ступінь небезпеки:\s*(\d+)\s*%", t)
        marks = re.search(r"Кількість оцінок:\s*(\d+)", t)
        views = re.search(r"Кількість переглядів:\s*([\d\s]+?)\s*×", t)
        n = int(marks.group(1)) if marks else 0
        if n and danger:
            parts.append(f"опасность {danger.group(1)}% по {n} оценкам")
        else:
            parts.append("оценок нет")
        if views:
            parts.append(f"просмотров: {views.group(1).strip()}")
        out.append(SpamInfo("Телефонний довідник", td_url, ", ".join(parts), n > 0 or has_owner))
    return out


@dataclass
class Hit:
    title: str
    url: str
    snippet: str
    exact: bool         # номер прямо виден в заголовке/описании/адресе


def number_pattern(r: Report) -> re.Pattern[str]:
    """Регэксп: те же 9 цифр номера по порядку, с любыми разделителями между ними.

    Совпадает с тем, как номер реально пишут на страницах («(067) 452-12-12»,
    «+380 67 452 1212», «0674521212»), но не поймает чужой, более длинный номер:
    слева и справа от совпадения не должно быть лишних цифр.
    """
    sep = r"[\s\-.()/]{0,3}"
    body = sep.join(r.core)                      # 4·4·4·9·0·7·0·7·0 с разделителями
    return re.compile(rf"(?<!\d)(?:\+?380|0)?{sep}{body}(?!\d)")


SOCIAL = ["facebook.com", "instagram.com", "tiktok.com", "linkedin.com", "x.com", "twitter.com",
          "t.me", "youtube.com", "vk.com", "threads.net", "ok.ru", "pinterest.com"]
ADS = ["olx.ua", "prom.ua", "rozetka.com.ua", "work.ua", "robota.ua", "auto.ria.com", "dom.ria.com",
       "besplatka.ua", "lun.ua", "flatfy.ua", "kidstaff.com.ua", "shafa.ua", "izi.ua", "kabanchik.ua"]
REGISTRY = ["youcontrol.com.ua", "opendatabot.ua", "clarity-project.info", "prozorro.gov.ua",
            "telegra.ph", "docs.google.com", "2gis.ua", "zoon.com.ua"]


def build_queries(r: Report) -> list[str]:
    """Запросы в разных форматах записи номера.

    Бесплатный тариф Serper отклоняет операторы (кавычки, OR, site:, filetype:),
    поэтому используем простые запросы без операторов, а точность обеспечивает
    фильтр по цифрам номера в deep_search. Дубликаты убираются по порядку.
    """
    d = r.core                       # XXXXXXXXX
    op, a, b, c = d[:2], d[2:5], d[5:7], d[7:9]
    candidates = [
        f"0{d}",                     # 0674521212
        f"380{d}",                   # 380674521212
        f"0{op} {a} {b} {c}",        # 067 452 12 12
        f"0{op}-{a}-{b}-{c}",        # 067-452-12-12
        f"0{op} {a} {b}{c}",         # 067 452 1212
        f"0{d} хто дзвонив",         # отзывы/жалобы
        f"0{d} відгуки",
    ]
    seen: set[str] = set()
    out: list[str] = []
    for q in candidates:
        if q not in seen:
            seen.add(q)
            out.append(q)
    return out


async def _brave(s: aiohttp.ClientSession, key: str, q: str) -> list[dict]:
    async with s.get("https://api.search.brave.com/res/v1/web/search",
                     params={"q": q, "count": 20},
                     headers={"X-Subscription-Token": key, "Accept": "application/json"}) as resp:
        if resp.status != 200:
            raise RuntimeError(f"Brave HTTP {resp.status}")
        data = await resp.json()
    return [{"title": i.get("title", ""), "url": i.get("url", ""), "snippet": i.get("description", "")}
            for i in data.get("web", {}).get("results", [])]


async def _serper(s: aiohttp.ClientSession, key: str, q: str) -> list[dict]:
    async with s.post("https://google.serper.dev/search",
                      json={"q": q, "gl": "ua", "hl": "uk", "num": 20},
                      headers={"X-API-KEY": key}) as resp:
        data = await resp.json(content_type=None)
        if resp.status != 200:
            msg = (data or {}).get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Serper HTTP {resp.status}")
    return [{"title": i.get("title", ""), "url": i.get("link", ""), "snippet": i.get("snippet", "")}
            for i in data.get("organic", [])]


def search_configured() -> bool:
    return bool(os.getenv("SERPER_API_KEY") or os.getenv("BRAVE_API_KEY"))


async def deep_search(r: Report) -> tuple[list[Hit], str | None]:
    """Прогоняет номер во всех форматах через поисковый API.

    Возвращает (находки, текст ошибки). Нужен SERPER_API_KEY (Google) и/или BRAVE_API_KEY.
    """
    serper, brave = os.getenv("SERPER_API_KEY"), os.getenv("BRAVE_API_KEY")
    queries = build_queries(r)
    raw: list[dict] = []
    errors: list[str] = []

    async with aiohttp.ClientSession(timeout=TIMEOUT) as s:
        async def run_serper() -> None:
            res = await asyncio.gather(*(_serper(s, serper, q) for q in queries), return_exceptions=True)
            for x in res:
                if isinstance(x, Exception):
                    errors.append(str(x) or type(x).__name__)
                else:
                    raw.extend(x)

        async def run_brave() -> None:
            for q in queries:  # последовательно: у Brave жёсткий лимит запросов в секунду
                try:
                    raw.extend(await _brave(s, brave, q))
                except Exception as e:  # noqa: BLE001
                    errors.append(str(e) or type(e).__name__)
                await asyncio.sleep(1.1)

        await asyncio.gather(*([run_serper()] if serper else []), *([run_brave()] if brave else []))

    seen: set[str] = set()
    hits: list[Hit] = []
    for item in raw:
        url = item["url"]
        key = re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
        if not url or key in seen:
            continue
        seen.add(key)
        blob = _text(f'{item["title"]} {item["snippet"]}') + " " + url
        exact = bool(number_pattern(r).search(blob))
        hits.append(Hit(_text(item["title"])[:90], url, _text(item["snippet"])[:160], exact))
    hits.sort(key=lambda h: not h.exact)
    err = None
    if errors and not hits:
        err = errors[0]
    return hits, err
