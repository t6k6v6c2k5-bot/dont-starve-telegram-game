"""Сборка отчёта по номеру в отдельный текстовый документ."""
from __future__ import annotations

from datetime import datetime, timezone

from lookup import Hit, Report, SpamInfo

LINE = "═" * 58


def _header(r: Report) -> list[str]:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return [
        LINE,
        f"  ОТЧЁТ ПО НОМЕРУ  {r.e164}",
        f"  Сформирован: {now}",
        LINE,
        "",
        "1. ОСНОВНОЕ",
        "-" * 58,
        f"Международный формат : {r.e164}",
        f"Национальный формат  : {r.national}",
        f"Оператор             : {r.operator}",
        f"Тип номера           : {r.kind}",
        f"Регион               : {r.region}",
        "",
    ]


def _variants(r: Report) -> list[str]:
    out = ["2. ВАРИАНТЫ ЗАПИСИ НОМЕРА", "-" * 58,
           "В таком виде номер могут писать в объявлениях, постах и документах:"]
    out += [f"  • {v}" for v in r.variants]
    out.append("")
    return out


def _spam(infos: list[SpamInfo]) -> list[str]:
    out = ["3. БАЗЫ ОТЗЫВОВ О ЗВОНКАХ", "-" * 58]
    if not infos:
        out += ["Базы не ответили на запрос. Проверьте вручную по ссылкам в разделе 5.", ""]
        return out
    for i in infos:
        mark = "[есть данные]" if i.has_data else "[данных нет]"
        out += [f"{i.source} {mark}", f"  {i.summary}", f"  {i.url}", ""]
    return out


def _messengers(r: Report) -> list[str]:
    return [
        "4. МЕССЕНДЖЕРЫ",
        "-" * 58,
        "Ссылки открывают профиль/чат, если номер там зарегистрирован",
        "и владелец не скрыл его настройками приватности:",
        *(f"  {name:10}: {url}" for name, url in r.messengers),
        "",
    ]


def _hits(hits: list[Hit] | None, searched: bool) -> list[str]:
    out = ["5. УПОМИНАНИЯ В ИНТЕРНЕТЕ", "-" * 58]
    if not searched:
        out += ["Автопоиск по интернету не подключён (нет ключа поискового API).",
                "Используйте ссылки ручного поиска в разделе 6.", ""]
        return out
    if not hits:
        out += ["Поисковики не нашли страниц с этим номером.",
                "Это не значит, что их нет: закрытые профили и непроиндексированные",
                "страницы в выдачу не попадают.", ""]
        return out
    exact = [h for h in hits if h.exact]
    maybe = [h for h in hits if not h.exact]
    out.append(f"Страниц, где номер виден прямо в тексте: {len(exact)}")
    out.append("")
    for h in exact:
        out += [f"  • {h.title or h.url}", f"    {h.url}"]
        if h.snippet:
            out.append(f"    {h.snippet}")
        out.append("")
    if maybe:
        out += ["Возможные совпадения (номера не видно в описании, проверьте вручную):", ""]
        for h in maybe[:20]:
            out += [f"  • {h.title or h.url}", f"    {h.url}", ""]
    return out


def _manual(r: Report) -> list[str]:
    out = ["6. ССЫЛКИ ДЛЯ РУЧНОГО ПОИСКА", "-" * 58]
    out += [f"  {name}: {url}" for name, url in r.social_search]
    out.append("")
    out += ["7. БАЗЫ ОТЗЫВОВ (ссылки)", "-" * 58]
    out += [f"  {name}: {url}" for name, url in r.spam_db]
    out.append("")
    return out


FOOTER = [
    LINE,
    "Отчёт собран только из открытых общедоступных источников.",
    "Он не содержит данных, добытых в обход настроек приватности,",
    "и его нельзя использовать для преследования или давления на людей.",
    LINE,
]


def build_document(r: Report, infos: list[SpamInfo], hits: list[Hit] | None,
                   searched: bool) -> str:
    parts: list[str] = []
    parts += _header(r)
    parts += _variants(r)
    parts += _spam(infos)
    parts += _messengers(r)
    parts += _hits(hits, searched)
    parts += _manual(r)
    parts += FOOTER
    return "\n".join(parts)
