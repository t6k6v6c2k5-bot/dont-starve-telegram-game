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
    category: str = "Прочее"


def number_pattern(r: Report) -> re.Pattern[str]:
    """Регэксп: те же 9 цифр номера по порядку, с любыми разделителями между ними.

    Совпадает с тем, как номер реально пишут на страницах («(067) 452-12-12»,
    «+380 67 452 1212», «0674521212»), но не поймает чужой, более длинный номер:
    слева и справа от совпадения не должно быть лишних цифр.
    """
    sep = r"[\s\-.()/]{0,3}"
    body = sep.join(r.core)                      # 4·4·4·9·0·7·0·7·0 с разделителями
    return re.compile(rf"(?<!\d)(?:\+?380|0)?{sep}{body}(?!\d)")


# Категории площадок (по домену найденной страницы). Список временных SMS-сервисов —
# из сканера googlesearch проекта PhoneInfoga (sundowndev/phoneinfoga, GPL-3.0).
CATEGORIES: dict[str, list[str]] = {
    "Соцсети и мессенджеры": [
        "facebook.com", "instagram.com", "tiktok.com", "linkedin.com", "x.com", "twitter.com",
        "t.me", "telegram.me", "youtube.com", "vk.com", "threads.net", "ok.ru", "pinterest.com"],
    "Объявления и маркетплейсы": [
        "olx.ua", "prom.ua", "rozetka.com.ua", "ria.com", "besplatka.ua", "lun.ua", "flatfy.ua",
        "kidstaff.com.ua", "shafa.ua", "izi.ua", "kabanchik.ua", "bon.ua", "all.biz", "epicentrk.ua",
        "skidka.ua", "obyava.ua", "ukrboard.com.ua"],
    "Работа и резюме": ["work.ua", "robota.ua", "jooble.org", "grc.ua", "jobs.ua", "rabota.ua"],
    "Компании и госреестры": [
        "youcontrol.com.ua", "opendatabot.ua", "clarity-project.info", "prozorro.gov.ua", "vkursi.pro",
        "e-construction.gov.ua", "zvitnist.com", "kompass.com", "ua-region.com.ua", "edr.data-gov-ua.org",
        "data.gov.ua", "smida.gov.ua", "gov.ua", "spending.gov.ua", "infobank.ua", "catalog.ua",
        "2gis.ua", "zoon.com.ua", "ukrbiz.net", "business-guide.com.ua", "dzo.com.ua"],
    "Суды": ["reyestr.court.gov.ua", "court.gov.ua", "conp.com.ua", "zakononline.com.ua"],
    "Отзывы о звонках": [
        "ktozvonil.net", "telefonnyjdovidnyk.com.ua", "callfilter.app", "tellows", "shouldianswer",
        "neberitrubku", "zvonili.com", "kto-zvonil", "nomer.org", "whocalled", "who-calledme",
        "findwhocallsme", "cejnomer"],
    "Временные SMS-номера": [
        "hs3x.com", "receive-sms-now.com", "smslisten.com", "smsnumbersonline.com", "freesmscode.com",
        "catchsms.com", "smstibo.com", "smsreceiving.com", "getfreesmsnumber.com", "sellaite.com",
        "receive-sms-online.info", "receivesmsonline.com", "receive-a-sms.com", "sms-receive.net",
        "receivefreesms.com", "receive-sms.com", "receivetxt.com", "freephonenum.com",
        "freesmsverification.com", "receive-sms-online.com", "smslive.co", "sms24.me",
        "quackr.io", "temp-number.com", "anonymsms.com"],
    "Утечки и пасты (только ссылка)": ["pastebin.com", "ghostbin", "rentry.co", "justpaste.it"],
    "Документы": ["docs.google.com", "drive.google.com", "scribd.com", "studfile", "pdf"],
}


def classify(url: str) -> str:
    """Категория по домену; при нескольких совпадениях побеждает самый длинный домен
    (reyestr.court.gov.ua → «Суды», а не общий gov.ua → «Госреестры»)."""
    host = re.sub(r"^https?://(www\.|m\.)?", "", url.lower()).split("/")[0]
    path = url.lower().split("?")[0]
    best, best_len = "Прочее", 0
    for cat, domains in CATEGORIES.items():
        for d in domains:
            if "." in d:
                ok = host == d or host.endswith("." + d)
            elif d == "pdf":
                ok = path.endswith(".pdf")
            else:
                ok = d in host
            if ok and len(d) > best_len:
                best, best_len = cat, len(d)
    return best


CATEGORY_ORDER = list(CATEGORIES) + ["Прочее"]


@dataclass
class Company:
    code: str           # ЄДРПОУ (8 цифр) или пусто
    name: str
    source: str         # URL, где нашли связь с номером

    @property
    def youcontrol(self) -> str:
        return f"https://youcontrol.com.ua/catalog/company_details/{self.code}/" if self.code else ""


_EDRPOU = re.compile(r"(?:ЄДРПОУ|ЕДРПОУ|EDRPOU|код)\D{0,6}(\d{8})(?!\d)", re.I)
_YC_URL = re.compile(r"youcontrol\.com\.ua/catalog/company_details/(\d{8})")
_OWNER = re.compile(r"належить компанії:\s*([^.(]{3,120})", re.I)
_NAME_AFTER_CODE = re.compile(r"\d{8}\s*[-–—]\s*([^|.]{3,100})")
_NAME_BEFORE_CODE = re.compile(r"^(.{3,100}?)\s*[-–—,(]\s*(?:Код\s*)?(?:ЄДРПОУ|ЕДРПОУ)", re.I)


def extract_companies(hits: list[Hit]) -> list[Company]:
    """Компании/ФОП, у которых этот номер указан в открытых реестрах и справочниках."""
    found: dict[str, Company] = {}
    for h in hits:
        if not h.exact:
            continue
        text = f"{h.title} {h.snippet}"
        codes = set(_EDRPOU.findall(text)) | set(_YC_URL.findall(h.url))
        name = ""
        for part in (h.title, h.snippet):          # заголовок надёжнее описания
            for rx in (_OWNER, _NAME_AFTER_CODE, _NAME_BEFORE_CODE):
                m = rx.search(part)
                if m:
                    name = m.group(1).strip(" ,;:-–—\"«»…")
                    break
            if name:
                break
        if codes:
            for code in codes:
                if code not in found or (name and not found[code].name):
                    found[code] = Company(code, name, h.url)
        elif name and h.category in ("Компании и госреестры", "Отзывы о звонках"):
            key = "n:" + name.lower()
            found.setdefault(key, Company("", name, h.url))
    return list(found.values())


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
        f"0{d} ЄДРПОУ",              # компании/ФОП с этим номером в реестрах
        f"380{d} receive sms",       # публичные «одноразовые» SMS-номера
        f"0{d} оголошення",          # объявления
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
        hits.append(Hit(_text(item["title"])[:90], url, _text(item["snippet"])[:200], exact,
                        classify(url)))
    hits.sort(key=lambda h: not h.exact)
    err = None
    if errors and not hits:
        err = errors[0]
    return hits, err


@dataclass
class Findings:
    """Всё, что собрано по номеру — для чата, PDF и текстового отчёта."""
    r: Report
    spam: list[SpamInfo]
    hits: list[Hit] | None          # None — поиск не делался или упал
    searched: bool
    search_error: str | None = None
    companies: list[Company] = field(default_factory=list)
    tg: object | None = None        # tg_check.TgInfo, если проверка подключена

    def by_category(self) -> list[tuple[str, list[Hit]]]:
        groups: dict[str, list[Hit]] = {}
        for h in self.hits or []:
            if h.exact:
                groups.setdefault(h.category, []).append(h)
        return [(c, groups[c]) for c in CATEGORY_ORDER if c in groups]

    @property
    def maybe(self) -> list[Hit]:
        return [h for h in self.hits or [] if not h.exact]

    @property
    def exact_count(self) -> int:
        return sum(1 for h in self.hits or [] if h.exact)


def risk_verdict(spam: list[SpamInfo], f: "Findings | None" = None) -> tuple[str, str]:
    """(текст, уровень: high/mid/low/info/clean) — общий для чата и PDF."""
    pct = None
    for i in spam:
        m = re.search(r"опасность (\d+)%", i.summary)
        if m:
            pct = max(pct or 0, int(m.group(1)))
    disposable = bool(f and any(c == "Временные SMS-номера" for c, _ in f.by_category()))
    if disposable:
        return "Номер засвечен на сервисах временных SMS — им может пользоваться кто угодно", "high"
    if pct is not None:
        if pct >= 50:
            return f"Высокий риск спама — {pct}% по оценкам в базах", "high"
        if pct >= 20:
            return f"Есть жалобы — риск {pct}%", "mid"
        return f"Низкий риск — {pct}%", "low"
    if any(i.has_data for i in spam):
        return "Есть сведения в справочниках номеров", "info"
    return "Жалоб в базах отзывов о звонках нет", "clean"
