"""Текстовый отчёт — запасной вариант, если PDF не собрался."""
from __future__ import annotations

from datetime import datetime, timezone

from lookup import Findings, risk_verdict

LINE = "═" * 60
SUB = "-" * 60


def build_document(f: Findings) -> str:
    r = f.r
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    verdict, _ = risk_verdict(f.spam, f)
    o = [LINE, f"  ОТЧЁТ ПО НОМЕРУ  {r.e164}", f"  Сформирован: {now}",
         f"  Запрос № {f.request_id} · {f.requested_by}", f"  Основание: {f.purpose or 'не указано'}",
         LINE, "",
         f"ВЫВОД: {verdict}", "",
         "1. ОСНОВНОЕ", SUB,
         f"Международный формат : {r.e164}", f"Национальный формат  : {r.national}",
         f"Оператор             : {r.operator}", f"Тип номера           : {r.kind}",
         f"Регион               : {r.region}", ""]

    if r.allocated_to:
        o.insert(len(o) - 1,
                 f"Блок номеров выдан    : {r.allocated_to}")
    if f.notes:
        o += ["ВАЖНО:"] + [f"  ! {n}" for n in f.notes] + [""]
    o += ["ОФИЦИАЛЬНЫЕ ГОСРЕЕСТРЫ", SUB]
    if f.registry:
        for m in f.registry:
            o += [f"• {m.role}: {m.name}", f"  {m.details}", f"  источник: {m.source} {m.url}"]
    else:
        o.append("Номера нет в реестрах адвокатов, нотариусов, судебных экспертов."
                 if f.registry_ready else "Реестры ещё загружаются.")
    o.append("")

    o += ["2. БАЗЫ ОТЗЫВОВ О ЗВОНКАХ", SUB]
    o += [f"{i.source}: {i.summary}\n  {i.url}" for i in f.spam] or ["Базы не ответили."]
    o.append("")

    o += ["3. СВЯЗАННЫЕ КОМПАНИИ / ФОП", SUB]
    if f.companies:
        for c in f.companies:
            o.append(f"• {c.name or 'без названия'}" + (f" — ЄДРПОУ {c.code}" if c.code else ""))
            for label, val in (("Полное название", c.full_name), ("Статус", c.status),
                               ("Руководитель", c.director), ("Адрес", c.address),
                               ("Деятельность", c.kved), ("Зарегистрирована", c.reg_date),
                               ("Уставный капитал", c.capital), ("Карточка", c.card_url)):
                if val:
                    o.append(f"  {label}: {val}")
            o.append(f"  источник: {c.source}")
    else:
        o.append("Не найдено.")
    o.append("")

    o += ["4. TELEGRAM", SUB]
    t = f.tg
    if t is None:
        o.append("Проверка не подключена.")
    elif t.error:
        o.append(f"Ошибка: {t.error}")
    elif t.found:
        o += [f"Имя: {t.name or '—'}", f"Username: @{t.username}" if t.username else "Username: нет",
              f"ID: {t.user_id}"]
    else:
        o.append("Аккаунт не найден или владелец скрыл поиск по номеру.")
    o.append("")

    o += ["5. УПОМИНАНИЯ В ИНТЕРНЕТЕ", SUB]
    if not f.searched:
        o.append("Автопоиск не подключён.")
    elif f.search_error:
        o.append(f"Поиск не сработал: {f.search_error}")
    elif not f.by_category():
        o.append("Точных упоминаний не найдено.")
    else:
        for cat, hs in f.by_category():
            o.append(f"[{cat}] — {len(hs)}")
            for h in hs:
                o += [f"  • {h.page_title or h.title or h.url}", f"    {h.url}"]
                for c in h.contexts or ([h.snippet] if h.snippet else []):
                    o.append(f"    «{c}»")
                if h.archive_url:
                    o.append(f"    копия в Internet Archive: {h.archive_url}")
                if h.sha256:
                    o.append(f"    загружено {h.fetched_at}, SHA-256 {h.sha256}")
            o.append("")
        if f.maybe:
            o.append("Возможные совпадения (проверьте вручную):")
            o += [f"  • {h.url}" for h in f.maybe[:20]]
    o.append("")

    o += ["6. МЕССЕНДЖЕРЫ", SUB] + [f"  {n:9}: {u}" for n, u in r.messengers] + [""]
    o += ["7. ГДЕ ПРОВЕРЕНО", SUB]
    from lookup import coverage
    o += [f"  {c.source}: {c.status}" + (f" ({c.found})" if c.found else "") +
          (f" — {c.note}" if c.note else "") for c in coverage(f)]
    o += ["", LINE, "Только открытые источники. Не для преследования или давления на людей.", LINE]
    return "\n".join(o)
