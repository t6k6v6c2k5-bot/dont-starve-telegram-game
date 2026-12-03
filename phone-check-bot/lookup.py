"""Логика проверки украинского номера по открытым источникам."""
from __future__ import annotations

import asyncio
import html as htmllib
import logging
import os
import re
from dataclasses import dataclass, field
from urllib.parse import quote_plus

import aiohttp
import phonenumbers
log = logging.getLogger(__name__)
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
    area_len: int = 0    # длина кода города (для стационарных)
    allocated_to: str = ""   # кому выделен блок номеров — по реестру НКЕК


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


_ORG_FORMS = {"приватне акціонерне товариство": "ПрАТ", "публічне акціонерне товариство": "ПАТ",
              "акціонерне товариство": "АТ", "товариство з обмеженою відповідальністю": "ТОВ",
              "державне підприємство": "ДП", "комунальне підприємство": "КП"}


def _short_org(name: str) -> str:
    low = name.lower()
    for full, short in _ORG_FORMS.items():
        if low.startswith(full):
            return f"{short} {name[len(full):].strip()}"
    return name


def build_report(raw: str) -> Report:
    num = parse_ua(raw)
    e164 = phonenumbers.format_number(num, phonenumbers.PhoneNumberFormat.E164)
    digits = e164[1:]
    local = "0" + digits[3:]
    op_code = local[1:3]

    operator = carrier.name_for_number(num, "uk") or UA_OPERATORS.get(op_code, "")
    if operator and number_type(num) == PhoneNumberType.MOBILE:
        operator += " (по коду сети; номер мог быть перенесён к другому оператору)"
    region = geocoder.description_for_number(num, "uk") or "Україна"

    r = Report(
        e164=e164,
        national=phonenumbers.format_number(num, phonenumbers.PhoneNumberFormat.NATIONAL),
        digits=digits,
        local=local,
        operator=operator,
        kind=TYPE_NAMES.get(number_type(num), "неизвестно"),
        region=region,
        core=digits[3:],
        area_len=phonenumbers.length_of_geographical_area_code(num),
    )
    if r.area_len:
        try:
            import opendata
            r.allocated_to = opendata.numbering_owner(r.core, r.area_len, region) or ""
        except Exception:  # noqa: BLE001
            log.exception("numbering lookup failed")
    if r.allocated_to and not operator:
        r.operator = _short_org(r.allocated_to.split(" (ЄДРПОУ")[0])
    r.operator = r.operator or "неизвестен"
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
    txt = htmllib.unescape(re.sub(r"<[^>]+>", " ", page))
    if "&" in txt:                      # часть сайтов кодирует кавычки дважды (&amp;quot;)
        txt = htmllib.unescape(txt)
    return re.sub(r"\s+", " ", txt)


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
    found_by: str = ""                 # каким запросом/площадкой найдено
    archive_url: str = ""              # копия в Internet Archive, если сама страница не открылась
    contexts: list[str] = field(default_factory=list)  # текст страницы вокруг номера
    page_title: str = ""
    page_desc: str = ""
    details: list[str] = field(default_factory=list)   # цены, даты и т.п. рядом с номером
    fetched_at: str = ""               # когда страница загружена (UTC)
    sha256: str = ""                   # хэш загруженной страницы — для фиксации
    fetch_status: str = ""             # «страница», «закрыта для ботов», «не загрузилась»


def number_pattern(r: Report) -> re.Pattern[str]:
    """Регэксп: номер в любом написании — 0XX…, 80XX…, 380XX…, +38 (0XX) … — с любыми
    разделителями между цифрами. Ведущий 0 обязателен (иначе «+48 674 521 212» или
    «ID 674521212» дали бы ложное совпадение), слева и справа не должно быть цифр."""
    sep = r"[\s\-.()/]{0,3}"
    body = sep.join(r.core)
    prefix = rf"(?:\+?38{sep})?8?0"
    return re.compile(rf"(?<![\d+]){prefix}{sep}{body}(?!\d)")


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
    # Карточка из ЄДР (открытые зеркала реестра), заполняется enrich_companies()
    full_name: str = ""
    status: str = ""
    director: str = ""
    address: str = ""
    kved: str = ""
    reg_date: str = ""
    capital: str = ""
    card_url: str = ""

    @property
    def youcontrol(self) -> str:
        return f"https://youcontrol.com.ua/catalog/company_details/{self.code}/" if self.code else ""


# Поля карточки компании: подпись на странице → атрибут Company
_CARD_FIELDS = {
    "Повна назва": "full_name", "Статус": "status", "Дата реєстрації": "reg_date",
    "Основний КВЕД": "kved", "Юридична адреса": "address", "Статутний капітал": "capital",
    "Керівник": "director",
}


def _parse_card(page: str) -> dict[str, str]:
    """Карточка в виде «подпись | значение» (pravosvit.com.ua, ua-region.com.ua)."""
    page = re.sub(r"(?s)<(script|style).*?</\1>", " ", page)
    cells = [htmllib.unescape(re.sub(r"\s+", " ", c)).strip()
             for c in re.split(r"<[^>]+>", page)]
    cells = [c for c in cells if c]
    out: dict[str, str] = {}
    for i, c in enumerate(cells[:-1]):
        attr = _CARD_FIELDS.get(c)
        if attr and attr not in out:
            val = cells[i + 1]
            if attr == "kved" and "—" not in val and i + 2 < len(cells):
                continue                       # «Основний КВЕД | 01.11» без расшифровки — ищем дальше
            val = htmllib.unescape(val)
            if 2 <= len(val) <= 250 and val not in _CARD_FIELDS:
                out[attr] = val
    return out


async def enrich_companies(companies: list[Company], limit: int = 6) -> None:
    """По коду ЄДРПОУ подтягивает карточку из открытых зеркал ЄДР: статус, руководитель,
    адрес, КВЕД, дата регистрации, уставный капитал."""
    async def one(s: aiohttp.ClientSession, c: Company) -> None:
        for url in (f"https://pravosvit.com.ua/company/{c.code}",
                    f"https://www.ua-region.com.ua/{c.code}"):
            page = await _get(s, url)
            if not page or c.code not in page:
                continue
            data = _parse_card(page)
            if not data:
                continue
            for k, v in data.items():
                if not getattr(c, k):
                    setattr(c, k, v)
            c.card_url = c.card_url or url
            if c.status and c.director and c.address:
                return

    async def find_code(s: aiohttp.ClientSession, c: Company) -> None:
        """Только название (из телефонного справочника) → ищем код ЄДРПОУ по названию."""
        key = os.getenv("SERPER_API_KEY")
        core = re.sub(r"\b(ТОВ|ПАТ|ПрАТ|АТ|ФОП|ТОВАРИСТВО З ОБМЕЖЕНОЮ ВІДПОВІДАЛЬНІСТЮ)\b|[\"«»,]", " ",
                      c.name, flags=re.I).split()
        if not key or not core:
            return
        try:
            res = await _serper(s, key, f"{' '.join(core[:4])} ЄДРПОУ")
        except Exception:  # noqa: BLE001
            return
        word = max(core, key=len).lower()
        for item in res:
            if word not in item["title"].lower():
                continue
            # код берём из заголовка или из адреса карточки реестра — не любые 8 цифр в URL (даты, id)
            m = (re.search(r"(?<!\d)(\d{8})(?!\d)", item["title"])
                 or re.search(r"(?:company_details|company|edr|/c)/(\d{8})(?!\d)", item["url"]))
            if m:
                c.code = m.group(1)
                return

    async with aiohttp.ClientSession(timeout=TIMEOUT) as s:
        await asyncio.gather(*[find_code(s, c) for c in companies if not c.code][:3],
                             return_exceptions=True)
        todo = [c for c in companies if c.code][:limit]
        await asyncio.gather(*(one(s, c) for c in todo), return_exceptions=True)
    # после поиска кода одна компания могла найтись дважды — склеиваем
    seen: dict[str, Company] = {}
    for c in list(companies):
        if c.code and c.code in seen:
            companies.remove(c)
        elif c.code:
            seen[c.code] = c
    for c in companies:
        for attr in ("name", "full_name", "director", "address", "kved"):
            setattr(c, attr, htmllib.unescape(htmllib.unescape(getattr(c, attr))))
        if not c.name and c.full_name:
            c.name = c.full_name


_EDRPOU = re.compile(r"(?:ЄДРПОУ|ЕДРПОУ|EDRPOU|код)\D{0,6}(\d{8})(?!\d)", re.I)
_YC_URL = re.compile(r"youcontrol\.com\.ua/catalog/company_details/(\d{8})")
_OWNER = re.compile(r"належить компанії:\s*([^.(]{3,120})", re.I)




def extract_companies(hits: list[Hit]) -> list[Company]:
    """Компании/ФОП, у которых этот номер указан в открытых реестрах и справочниках."""
    found: dict[str, Company] = {}
    for h in hits:
        if not h.exact:
            continue
        # Код компании берём из текста рядом с номером (если страница загружена) —
        # иначе на страницах-списках к номеру приклеится чужой код.
        text = " ".join(h.contexts) if h.contexts else f"{h.title} {h.snippet}"
        codes = set(_EDRPOU.findall(text)) | set(_YC_URL.findall(h.url))
        def name_for(code: str | None) -> str:
            """Название рядом с конкретным кодом (или «належить компанії: …»)."""
            for part in (h.title, h.snippet, text):
                if code:
                    for rx in (rf"(?<!\d){code}(?!\d)\s*[-–—]\s*([^|.\d]{{3,100}})",
                               rf"(?:^|[;|.])\s*([^|\d;.]{{3,100}}?)\s*[-–—,(]\s*(?:Код\s*)?(?:ЄДРПОУ|ЕДРПОУ)\D{{0,4}}{code}"):
                        m = re.search(rx, part, re.I)
                        if m:
                            return m.group(1).strip(" ,;:-–—\"«»…")
                m = _OWNER.search(part)
                if m:
                    return m.group(1).strip(" ,;:-–—\"«»…")
            return ""

        name = name_for(None)
        if codes:
            for code in codes:
                nm = name_for(code) if len(codes) > 1 else (name_for(code) or name)
                if code not in found or (nm and not found[code].name):
                    found[code] = Company(code, nm, h.url)
        elif name and h.category in ("Компании и госреестры", "Отзывы о звонках"):
            key = "n:" + name.lower()
            found.setdefault(key, Company("", name, h.url))
    return list(found.values())


# Площадки, по которым бот ищет отдельно. Бесплатный Serper не пропускает site:,
# поэтому к номеру добавляется ключевое слово площадки, а принадлежность результата
# к площадке проверяется по домену.
PROBES: list[tuple[str, str, tuple[str, ...]]] = [
    # (название, ключевое слово, домены площадки)
    ("Facebook", "facebook", ("facebook.com",)),
    ("Instagram", "instagram", ("instagram.com",)),
    ("TikTok", "tiktok", ("tiktok.com",)),
    ("Telegram-каналы", "telegram", ("t.me", "telegram.me", "tgstat.ru", "telemetr.io")),
    ("YouTube", "youtube", ("youtube.com",)),
    ("LinkedIn", "linkedin", ("linkedin.com",)),
    ("X / Twitter", "twitter", ("x.com", "twitter.com")),
    ("Threads", "threads", ("threads.net",)),
    ("OLX", "olx", ("olx.ua",)),
    ("Prom.ua", "prom.ua", ("prom.ua",)),
    ("Auto.ria / Dom.ria", "ria", ("ria.com",)),
    ("Work.ua / Robota.ua", "резюме вакансія", ("work.ua", "robota.ua", "rabota.ua", "jooble.org")),
    ("Реестры компаний", "ЄДРПОУ", ("youcontrol.com.ua", "opendatabot.ua", "clarity-project.info",
                                    "vkursi.pro", "zvitnist.com", "ua-region.com.ua", "kompass.com")),
    ("Prozorro / госзакупки", "prozorro", ("prozorro.gov.ua", "dozorro.org", "spending.gov.ua")),
    ("Суды", "суд рішення", ("court.gov.ua", "conp.com.ua", "zakononline.com.ua")),
    ("Отзывы о звонках", "хто дзвонив відгуки", ("ktozvonil.net", "telefonnyjdovidnyk.com.ua",
                                                  "callfilter.app", "tellows.com", "zvonili.com")),
    ("Временные SMS-номера", "receive sms", tuple(CATEGORIES["Временные SMS-номера"])),
    ("Документы (PDF)", "pdf", ()),
]

SEARCH_DEPTH = os.getenv("SEARCH_DEPTH", "deep")   # deep — все площадки, basic — только общий поиск


def build_queries(r: Report) -> list[tuple[str, str]]:
    """(метка, запрос). Простые запросы без операторов — их пропускает бесплатный Serper."""
    d = r.core                       # XXXXXXXXX
    op, a, b, c = d[:2], d[2:5], d[5:7], d[7:9]
    general = "Весь интернет"
    out = [(general, f"0{d}"), (general, f"380{d}"), (general, f"0{op} {a} {b} {c}"),
           (general, f"0{op}-{a}-{b}-{c}"), (general, f"0{op} {a} {b}{c}")]
    if SEARCH_DEPTH != "basic":
        out += [(label, f"0{d} {kw}") for label, kw, _ in PROBES]
    return out


def _probe_for(url: str) -> str | None:
    host = re.sub(r"^https?://(www\.|m\.)?", "", url.lower()).split("/")[0]
    path = url.lower().split("?")[0]
    for label, _, domains in PROBES:
        if not domains and path.endswith(".pdf"):
            return label
        if any(host == dm or host.endswith("." + dm) for dm in domains):
            return label
    return None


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


@dataclass
class Coverage:
    source: str
    status: str          # «найдено», «нет данных», «ошибка»
    found: int = 0
    note: str = ""


async def deep_search(r: Report) -> tuple[list[Hit], str | None, list[str]]:
    """Прогоняет номер по всем форматам и площадкам через поисковый API.

    Возвращает (находки, текст ошибки если ничего не получилось, ошибки отдельных запросов).
    """
    serper, brave = os.getenv("SERPER_API_KEY"), os.getenv("BRAVE_API_KEY")
    queries = build_queries(r)
    raw: list[tuple[str, dict]] = []
    errors: list[str] = []

    async with aiohttp.ClientSession(timeout=TIMEOUT) as s:
        async def run_serper() -> None:
            sem = asyncio.Semaphore(6)

            async def one(label: str, q: str):
                async with sem:
                    return label, await _serper(s, serper, q)
            res = await asyncio.gather(*(one(lb, q) for lb, q in queries), return_exceptions=True)
            for x in res:
                if isinstance(x, Exception):
                    errors.append(str(x) or type(x).__name__)
                else:
                    raw.extend((x[0], item) for item in x[1])

        async def run_brave() -> None:
            for label, q in queries:  # последовательно: у Brave жёсткий лимит запросов в секунду
                try:
                    raw.extend((label, item) for item in await _brave(s, brave, q))
                except Exception as e:  # noqa: BLE001
                    errors.append(str(e) or type(e).__name__)
                await asyncio.sleep(1.1)

        await asyncio.gather(*([run_serper()] if serper else []), *([run_brave()] if brave else []))

    pat = number_pattern(r)
    seen: set[str] = set()
    hits: list[Hit] = []
    for label, item in raw:
        url = item["url"]
        key = re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
        if not url or key in seen:
            continue
        seen.add(key)
        blob = _text(f'{item["title"]} {item["snippet"]}') + " " + url
        hits.append(Hit(_text(item["title"])[:120], url, _text(item["snippet"])[:300],
                        bool(pat.search(blob)), classify(url), _probe_for(url) or label))
    err = errors[0] if errors and not hits else None
    return hits, err, errors


# ── Загрузка найденных страниц: что именно написано рядом с номером ─────────────
FETCH_LIMIT = int(os.getenv("FETCH_LIMIT", "30"))
MAX_PAGE = 3_000_000
_PRICE = re.compile(r"\d[\d\s]{0,9}\s?(?:грн|₴|uah|\$|usd|€|eur)\b", re.I)
_DATE = re.compile(r"\b(?:[0-3]?\d[./][01]?\d[./](?:19|20)\d\d|(?:19|20)\d\d-[01]\d-[0-3]\d)\b")
_META = re.compile(r'<meta[^>]+(?:property|name)=["\'](og:title|og:description|description)["\'][^>]*'
                   r'content=["\']([^"\']{3,400})', re.I)
_TITLE = re.compile(r"<title[^>]*>(.*?)</title>", re.I | re.S)


def _contexts(text: str, pat: re.Pattern[str], width: int = 230, limit: int = 3) -> list[str]:
    spans: list[list[int]] = []
    for m in pat.finditer(text):
        a, b = max(0, m.start() - width), min(len(text), m.end() + width)
        if spans and a <= spans[-1][1] and b - spans[-1][0] <= 700:
            spans[-1][1] = b                    # склеиваем соседние, но не больше ~700 символов
            continue
        if spans and a <= spans[-1][1]:
            a = spans[-1][1]
        if len(spans) >= limit:
            break
        spans.append([a, b])
    out = []
    for a, b in spans:
        chunk = text[a:b].strip()
        if a > 0:
            chunk = "…" + chunk.split(" ", 1)[-1]
        if b < len(text):
            chunk = chunk.rsplit(" ", 1)[0] + "…"
        out.append(chunk)
    return out


_ANYPHONE = re.compile(r"(?<!\d)(?:\+?38)?\(?0\d{2}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}(?!\d)")
_BOILER = ("Спробуйте наш новий додаток", "Попробуйте наше новое приложение", "Інші номери в нашій базі",
           "Другие номера в нашей базе", "Facebook LinkedIn Youtube")


def _trim_boiler(c: str) -> str:
    for b in _BOILER:
        i = c.find(b)
        if i > 40:
            c = c[:i].rstrip(" .,") + "…"
    return c


async def _fetch_page(s: aiohttp.ClientSession, url: str) -> tuple[int, bytes | None, str, str | None]:
    """(HTTP-статус, тело страницы или None, конечный адрес после редиректов, кодировка)."""
    try:
        async with s.get(url, headers=UA, allow_redirects=True) as resp:
            final = str(resp.url)
            ctype = resp.headers.get("Content-Type", "")
            if resp.status != 200 or not ("html" in ctype or "text" in ctype):
                return resp.status, None, final, None
            buf = bytearray()                   # read(n) отдаёт лишь первый кусок — читаем целиком
            async for chunk in resp.content.iter_chunked(65536):
                buf += chunk
                if len(buf) >= MAX_PAGE:
                    break
            return 200, bytes(buf[:MAX_PAGE]), final, resp.charset
    except (aiohttp.ClientError, asyncio.TimeoutError, ValueError):
        return 0, None, url, None


def _decode(body: bytes, charset: str | None) -> str:
    if not charset:
        m = re.search(rb'charset=["\']?([\w-]+)', body[:4096], re.I)
        charset = m.group(1).decode("ascii") if m else None
    try:
        return body.decode(charset or "utf-8", errors="replace")
    except LookupError:
        return body.decode("utf-8", errors="replace")


async def enrich(r: Report, hits: list[Hit]) -> None:
    """Открывает найденные страницы и вырезает текст вокруг номера.

    Страницы, где номер есть в тексте, но его не было в описании Google, становятся точными.
    Закрытые для ботов страницы остаются с описанием из выдачи.
    """
    import hashlib
    from datetime import datetime, timezone

    pat = number_pattern(r)
    todo = [h for h in hits if h.exact][:FETCH_LIMIT]
    todo += [h for h in hits if not h.exact][:max(0, FETCH_LIMIT - len(todo))]
    sem = asyncio.Semaphore(8)

    async def one(h: Hit) -> None:
        if h.url.lower().split("?")[0].endswith(".pdf"):
            h.fetch_status = "PDF — описание из выдачи"
            return
        async with sem:
            status, body, final, charset = await _fetch_page(s, h.url)
        if "google.com/goto" in h.url or "google.com/url" in h.url:
            h.url = final                       # вместо редиректа Google — настоящий адрес
            h.category = classify(final)
            h.found_by = _probe_for(final) or "Весь интернет"
        h.fetched_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        if body is None:
            h.fetch_status = "закрыта для ботов" if status in (401, 403, 429) else "не загрузилась"
            if h.exact:
                h.archive_url = await _wayback(s, h.url)
            return
        h.sha256 = hashlib.sha256(body).hexdigest()
        page = _decode(body, charset)
        t = _TITLE.search(page)
        h.page_title = _text(t.group(1))[:160] if t else ""
        for name, val in _META.findall(page):
            if name.lower() in ("og:description", "description") and not h.page_desc:
                h.page_desc = htmllib.unescape(val)[:300]
        text = _text(page)
        h.contexts = [_trim_boiler(c) for c in _contexts(text, pat)]
        h.fetch_status = "страница загружена"
        if h.contexts and all(len(_ANYPHONE.findall(c)) >= 5 for c in h.contexts):
            # номер стоит только в перечне чужих номеров («Інші номери в нашій базі») — это не упоминание
            h.contexts, h.exact = [], False
            h.fetch_status = "номер только в списке других номеров"
            return
        if h.contexts:
            h.exact = True
            joined = " ".join(h.contexts)
            h.details = list(dict.fromkeys(_PRICE.findall(joined) + _DATE.findall(joined)))[:6]
        elif not h.exact:
            h.fetch_status = "страница загружена, номера в тексте нет"

    timeout = aiohttp.ClientTimeout(total=12)
    async with aiohttp.ClientSession(timeout=timeout) as s:
        await asyncio.gather(*(one(h) for h in todo), return_exceptions=True)
    # после раскрытия редиректов одна и та же страница могла попасть дважды
    seen: set[str] = set()
    uniq = []
    for h in sorted(hits, key=lambda h: (not h.exact, not h.contexts)):
        key = h.sha256 or re.sub(r"^https?://(www\.)?", "", h.url).rstrip("/")
        if key in seen:
            continue
        seen.add(key)
        uniq.append(h)
    hits[:] = uniq


async def _wayback(s: aiohttp.ClientSession, url: str) -> str:
    """Ссылка на сохранённую копию страницы в Internet Archive, если она есть."""
    try:
        async with s.get("https://archive.org/wayback/available", params={"url": url}, headers=UA) as r:
            snap = (await r.json(content_type=None)).get("archived_snapshots", {}).get("closest") or {}
            return snap.get("url", "") if snap.get("available") else ""
    except Exception:  # noqa: BLE001
        return ""


def coverage(f: "Findings") -> list[Coverage]:
    """Статус по каждому источнику: где проверено и что нашлось — в т.ч. сбои."""
    out: list[Coverage] = []
    names = {"КтоЗвонил", "Телефонний довідник"}
    got = {i.source for i in f.spam}
    for n in sorted(names):
        if n in got:
            info = next(i for i in f.spam if i.source == n)
            out.append(Coverage(n, "найдено" if info.has_data else "нет данных", int(info.has_data)))
        else:
            out.append(Coverage(n, "ошибка", note="сайт не ответил"))
    try:
        import opendata
        st = opendata.status()
        for src in ("advocates", "notaries", "experts"):
            title = opendata.SOURCES[src]["title"]
            if src not in st:
                out.append(Coverage(title, "не подключён", note="реестр ещё загружается"))
            else:
                n = sum(1 for m in f.registry if m.source == title)
                out.append(Coverage(title, "найдено" if n else "нет данных", n))
    except Exception:  # noqa: BLE001
        log.exception("registry coverage")
    if f.tg is not None:
        t = f.tg
        out.append(Coverage("Telegram", "ошибка" if t.error else ("найдено" if t.found else "нет данных"),
                            int(t.found), t.error or ""))
    if not f.searched:
        out.append(Coverage("Поиск по интернету", "не подключён"))
        return out
    if f.search_error:
        out.append(Coverage("Поиск по интернету", "ошибка", note=f.search_error))
        return out
    exact = [h for h in f.hits or [] if h.exact]
    labels = ["Весь интернет"] + ([p[0] for p in PROBES] if SEARCH_DEPTH != "basic" else [])
    for lb in labels:
        n = sum(1 for h in exact if h.found_by == lb)
        out.append(Coverage(lb, "найдено" if n else "нет данных", n))
    if f.search_partial:
        out.append(Coverage("Поиск по интернету", "частично",
                            note=f"не выполнено запросов: {f.search_partial}"))
    return out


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
    search_partial: int = 0         # сколько поисковых запросов не выполнилось
    request_id: str = ""
    purpose: str = ""               # основание / номер дела — со слов пользователя
    requested_by: str = ""
    started_at: str = ""
    registry: list = field(default_factory=list)   # opendata.RegMatch — совпадения в госреестрах
    registry_ready: bool = False

    @property
    def notes(self) -> list[str]:
        """Выводы, которые важно не пропустить."""
        out = []
        codes = {c.code for c in self.companies if c.code}
        if len(codes) >= 3:
            out.append(f"Номер указан контактным у {len(codes)} разных юрлиц — вероятно, это телефон "
                       "бизнес-центра, бухгалтерской или регистрационной фирмы; конкретного человека он "
                       "не идентифицирует.")
        if any("спільний телефон" in m.name for m in self.registry):
            out.append("В госреестре это общий телефон учреждения — за ним стоит организация, а не один человек.")
        if self.r.allocated_to:
            out.append(f"Блок номеров выделен: {self.r.allocated_to} (реестр ресурса нумерации НКЕК). "
                       "Абонента знает только этот оператор — по запросу суда/следователя.")
        return out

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
    if f and f.registry:
        m = f.registry[0]
        who = m.name if "спільний телефон" in m.name else f"{m.role} {m.name}"
        return f"Номер есть в официальном реестре: {who}", "info"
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
    if len(spam) < 2:
        return "Не все базы отзывов ответили — проверка неполная", "info"
    return "Жалоб в базах отзывов о звонках нет", "clean"
