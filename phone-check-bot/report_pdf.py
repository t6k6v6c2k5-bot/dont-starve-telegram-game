"""Красивый PDF-отчёт по номеру."""
from __future__ import annotations

import html as htmllib
import io
import os
import re
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Flowable, Frame, HRFlowable, KeepTogether,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

from lookup import Findings, Hit, Report, coverage, number_pattern, risk_verdict

# ── Палитра ────────────────────────────────────────────────────────────────
BLUE = colors.HexColor("#0B5CAD")
BLUE_DK = colors.HexColor("#0A3D73")
YELLOW = colors.HexColor("#FFC72C")
INK = colors.HexColor("#1F2733")
MUTED = colors.HexColor("#6B7280")
LINE = colors.HexColor("#E3E8EF")
CARD = colors.HexColor("#F6F8FB")
GREEN = colors.HexColor("#1F9D55")
RED = colors.HexColor("#D64545")
GREY = colors.HexColor("#9AA3AF")

FONT_DIR = os.path.join(os.path.dirname(__file__), "fonts")
_FALLBACK = "/usr/share/fonts/truetype/dejavu"


def _font(name: str, file: str) -> str:
    for base in (FONT_DIR, _FALLBACK):
        path = os.path.join(base, file)
        if os.path.exists(path):
            pdfmetrics.registerFont(TTFont(name, path))
            return name
    return "Helvetica"


REG = _font("DV", "DejaVuSans.ttf")
BOLD = _font("DVB", "DejaVuSans-Bold.ttf")
MONO = _font("DVM", "DejaVuSansMono.ttf")


def _st(name: str, **kw) -> ParagraphStyle:
    kw.setdefault("fontName", REG)
    kw.setdefault("textColor", INK)
    kw.setdefault("fontSize", 10)
    kw.setdefault("leading", 14)
    return ParagraphStyle(name, **kw)


S_H1 = _st("h1", fontName=BOLD, fontSize=15, textColor=colors.white, leading=18)
S_SUB = _st("sub", fontSize=9.5, textColor=colors.white, leading=13)
S_SEC = _st("sec", fontName=BOLD, fontSize=12, textColor=BLUE_DK, leading=15)
S_BODY = _st("body")
S_MUTED = _st("muted", textColor=MUTED, fontSize=9, leading=12)
S_KEY = _st("key", textColor=MUTED, fontSize=9.5)
S_VAL = _st("val", fontName=BOLD, fontSize=10.5)
S_MONO = _st("mono", fontName=MONO, fontSize=9, textColor=INK, leading=13)
S_LINKT = _st("linkt", fontName=BOLD, fontSize=9.5, textColor=BLUE, leading=12)
S_LINKU = _st("linku", fontName=MONO, fontSize=7.5, textColor=MUTED, leading=10)
S_SNIP = _st("snip", fontSize=8.5, textColor=colors.HexColor("#3F4855"), leading=11)
S_FOOT = _st("foot", fontSize=8, textColor=MUTED, leading=11, alignment=TA_CENTER)


def esc(s: str) -> str:
    return htmllib.escape(s or "")


# ── Шапка с «флажком» ────────────────────────────────────────────────────────
class Header(Flowable):
    def __init__(self, r: Report, width: float):
        super().__init__()
        self.r, self.width, self.height = r, width, 74

    def draw(self) -> None:
        c, w, h = self.canv, self.width, self.height
        c.saveState()
        c.setFillColor(BLUE)
        c.roundRect(0, 0, w, h, 8, stroke=0, fill=1)
        c.setFillColor(YELLOW)                      # жёлтая полоса-акцент слева
        c.roundRect(0, 0, 6, h, 3, stroke=0, fill=1)
        c.rect(3, 0, 3, h, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont(BOLD, 20)
        c.drawString(20, h - 30, self.r.e164)
        c.setFont(REG, 10)
        c.setFillColor(colors.Color(1, 1, 1, 0.9))
        op = self.r.operator.split(" (")[0]
        line = f"{op}  ·  {self.r.kind}  ·  {self.r.region}"
        while c.stringWidth(line, REG, 10) > w - 36 and len(line) > 20:
            line = line[:-2].rstrip() + "…" if not line.endswith("…") else line[:-2] + "…"
        c.drawString(20, h - 48, line)
        c.setFont(REG, 8.5)
        c.setFillColor(colors.Color(1, 1, 1, 0.75))
        c.drawString(20, 12, "Отчёт по открытым источникам")
        from zoneinfo import ZoneInfo
        now = datetime.now(ZoneInfo("Europe/Kyiv")).strftime("%d.%m.%Y %H:%M (Київ)")
        c.drawRightString(w - 16, 12, now)
        c.restoreState()


class Badge(Flowable):
    """Цветная плашка с вердиктом по спам-базам."""
    def __init__(self, text: str, fill: colors.Color, width: float):
        super().__init__()
        self.text, self.fill, self.width, self.height = text, fill, width, 26

    def draw(self) -> None:
        c = self.canv
        c.setFillColor(self.fill)
        c.roundRect(0, 0, self.width, self.height, 6, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont(BOLD, 10.5)
        c.drawCentredString(self.width / 2, 8, self.text)


def section(title: str) -> list:
    items = [Spacer(1, 11), Paragraph(title, S_SEC),
             HRFlowable(width="100%", thickness=1.4, color=YELLOW,
                        spaceBefore=3, spaceAfter=7, lineCap="round")]
    for it in items:            # заголовок не остаётся один внизу страницы
        it.keepWithNext = True
    return items


def card(inner: list, width: float, pad: int = 9) -> Table:
    t = Table([[inner]], colWidths=[width])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CARD),
        ("BOX", (0, 0), (-1, -1), 0.8, LINE),
        ("ROUNDEDCORNERS", [6, 6, 6, 6]),
        ("LEFTPADDING", (0, 0), (-1, -1), pad),
        ("RIGHTPADDING", (0, 0), (-1, -1), pad),
        ("TOPPADDING", (0, 0), (-1, -1), pad),
        ("BOTTOMPADDING", (0, 0), (-1, -1), pad),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return t


LEVEL_COLOR = {"high": RED, "mid": colors.HexColor("#E08E0B"), "low": GREEN,
               "info": BLUE, "clean": GREEN}


def build_pdf(f: Findings) -> bytes:
    r, infos = f.r, f.spam
    buf = io.BytesIO()
    doc = BaseDocTemplate(buf, pagesize=A4,
                          leftMargin=16 * mm, rightMargin=16 * mm,
                          topMargin=14 * mm, bottomMargin=14 * mm,
                          title=f"Отчёт {r.e164}", author="Phone Check Bot")
    W = doc.width
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")

    def footer(canvas, _doc):
        canvas.saveState()
        canvas.setFont(REG, 7.5)
        canvas.setFillColor(GREY)
        canvas.drawCentredString(A4[0] / 2, 9 * mm,
                                 f"Phone Check Bot · стр. {_doc.page} · только открытые источники")
        canvas.restoreState()

    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=footer)])
    el: list = [Header(r, W), Spacer(1, 12)]

    # Вердикт
    txt, level = risk_verdict(infos, f)
    el += [Badge(txt, LEVEL_COLOR[level], W), Spacer(1, 2)]
    el += _summary_strip(f, W)
    el += _request_block(f, W)
    if f.notes:
        el += [Spacer(1, 6), card([Paragraph("<b>Важно</b>", S_KEY)] +
                                  [Paragraph("• " + esc(n), S_BODY) for n in f.notes], W, pad=8)]

    # 1. Основное
    el += section("Основное")
    rows = [
        ("Международный формат", r.e164),
        ("Национальный формат", r.national),
        ("Оператор", r.operator),
        ("Тип номера", r.kind),
        ("Регион", r.region),
    ]
    if r.allocated_to:
        rows.append(("Блок номеров выделен", r.allocated_to + " — реестр ресурса нумерации НКЕК"))
    data = [[Paragraph(k, S_KEY), Paragraph(f"<b>{esc(v)}</b>", S_VAL)] for k, v in rows]
    t = Table(data, colWidths=[52 * mm, W - 52 * mm])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.6, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    el.append(t)

    # Официальные реестры
    el += section("Официальные госреестры (data.gov.ua)")
    el += _registry_block(f, W)

    # 2. Базы отзывов
    el += section("Базы отзывов о звонках")
    if infos:
        head = [Paragraph("<b>Источник</b>", S_KEY), Paragraph("<b>Что известно</b>", S_KEY)]
        body = [head]
        for i in infos:
            dot = "●" if i.has_data else "○"
            dotcol = "#1F9D55" if i.has_data else "#9AA3AF"
            src = (f'<font color="{dotcol}">{dot}</font> <b>{esc(i.source)}</b><br/>'
                   f'<font size="7" color="#6B7280">{esc(i.url)}</font>')
            body.append([Paragraph(src, S_BODY), Paragraph(esc(i.summary), S_SNIP)])
        tt = Table(body, colWidths=[60 * mm, W - 60 * mm])
        tt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EDF2F9")),
            ("LINEBELOW", (0, 0), (-1, -1), 0.6, LINE),
            ("BOX", (0, 0), (-1, -1), 0.8, LINE),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        el.append(tt)
    else:
        el.append(card([Paragraph("Базы не ответили на запрос. Проверьте вручную по ссылкам ниже.",
                                  S_MUTED)], W))

    # Связанные компании
    el += section("Связанные компании и ФОП")
    el += _companies_block(f, W)

    # Telegram
    if f.tg is not None:
        el.append(KeepTogether(section("Публичный профиль Telegram") + _tg_block(f.tg, W)))

    # 3. Мессенджеры
    el += section("Мессенджеры")
    el.append(Paragraph("Ссылки открывают профиль или чат, если номер там есть "
                        "и не скрыт настройками приватности.", S_MUTED))
    el.append(Spacer(1, 5))
    cells = []
    for name, url in r.messengers:
        cells.append(Paragraph(f'<b>{esc(name)}</b><br/>'
                               f'<font size="7" color="#6B7280"><a href="{esc(url)}">{esc(url)}</a></font>',
                               S_BODY))
    mt = Table([cells], colWidths=[W / 3] * 3)
    mt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CARD),
        ("BOX", (0, 0), (-1, -1), 0.8, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.8, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    el.append(mt)

    # Где проверено
    el += section("Где проверено")
    el += _coverage_block(f, W)

    # 4. Упоминания в интернете — что именно найдено
    el += section("Что найдено по номеру")
    el += _hits_block(f, W)

    # Футер-дисклеймер
    el += [Spacer(1, 14),
           HRFlowable(width="100%", thickness=0.8, color=LINE, spaceAfter=6),
           Paragraph("<b>Методика и ограничения.</b> Упоминания найдены через поисковый индекс Google "
                     "(видно только то, что он проиндексировал); каждая страница открыта ботом, текст вокруг "
                     "номера и SHA-256 страницы зафиксированы в момент загрузки. Реестры адвокатов, нотариусов, "
                     "судебных экспертов и ресурса нумерации — официальные наборы data.gov.ua, обновляются "
                     "еженедельно. Связь номера с компанией означает, что номер был указан как её контакт.",
                     S_FOOT),
           Spacer(1, 4),
           Paragraph("Отчёт собран только из открытых общедоступных источников. "
                     "Он не содержит данных, добытых в обход настроек приватности, "
                     "и не предназначен для преследования или давления на людей.", S_FOOT)]

    doc.build(el)
    return buf.getvalue()


def _summary_strip(f: Findings, W: float) -> list:
    """Строка-сводка из 4 счётчиков под вердиктом."""
    def cell(num: str, label: str) -> Paragraph:
        return Paragraph(f'<font size="15" color="#0A3D73"><b>{num}</b></font><br/>'
                         f'<font size="7.5" color="#6B7280">{label}</font>',
                         _st("cnt", alignment=TA_CENTER, leading=16))
    tg = "—"
    if f.tg is not None:
        tg = "есть" if getattr(f.tg, "found", False) else "нет"
    cats = len(f.by_category())
    data = [[cell(str(f.exact_count) if f.searched else "—", "страниц с номером"),
             cell(str(cats) if f.searched else "—", "категорий площадок"),
             cell(str(len(f.companies)), "компаний / ФОП"),
             cell(tg, "профиль Telegram")]]
    t = Table(data, colWidths=[W / 4] * 4)
    t.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 0.8, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.8, LINE),
        ("BACKGROUND", (0, 0), (-1, -1), CARD),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return [Spacer(1, 6), t]


def _companies_block(f: Findings, W: float) -> list:
    if not f.companies:
        msg = ("Номер не найден в карточках компаний." if f.searched
               else "Нужен автопоиск по интернету (ключ поискового API).")
        return [card([Paragraph(msg, S_MUTED)], W)]
    out: list = []
    for c in f.companies:
        title = esc(c.full_name or c.name or "без названия")
        link = c.card_url or c.youcontrol
        if link:
            title = f'<a href="{esc(link)}">{title}</a>'
        inner = [Paragraph(f"<b>{title}</b>", S_LINKT)]
        rows = [("ЄДРПОУ", c.code), ("Статус", c.status), ("Руководитель", c.director),
                ("Адрес", c.address), ("Основной КВЭД", c.kved), ("Дата регистрации", c.reg_date),
                ("Уставный капитал", c.capital)]
        data = [[Paragraph(k, S_KEY), Paragraph(esc(v), S_BODY)] for k, v in rows if v]
        if data:
            t = Table(data, colWidths=[38 * mm, W - 38 * mm - 16])
            t.setStyle(TableStyle([("TOPPADDING", (0, 0), (-1, -1), 1.5),
                                   ("BOTTOMPADDING", (0, 0), (-1, -1), 1.5),
                                   ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
            inner += [Spacer(1, 3), t]
        src = f"номер найден: {_host(c.source)}"
        if c.card_url:
            src += f" · карточка ЄДР: {_host(c.card_url)}"
        inner += [Spacer(1, 3), Paragraph(esc(src), S_META)]
        out += [KeepTogether(card(inner, W, pad=8)), Spacer(1, 5)]
    out.append(Paragraph("Номер указан в открытых источниках как контакт этих юрлиц. "
                         "Это не доказывает, что номер сейчас принадлежит им.", S_MUTED))
    return out


def _registry_block(f: Findings, W: float) -> list:
    if not f.registry:
        msg = ("Номера нет в реестрах адвокатов, нотариусов и судебных экспертов."
               if f.registry_ready else "Реестры ещё загружаются — повторите проверку через несколько минут.")
        return [card([Paragraph(msg, S_MUTED)], W)]
    out: list = []
    for m in f.registry:
        inner = [Paragraph(f"<b>{esc(m.role.capitalize())}: {esc(m.name)}</b>", S_LINKT)]
        if m.details:
            inner += [Spacer(1, 2), Paragraph(esc(m.details), S_BODY)]
        inner += [Spacer(1, 3), Paragraph(f'источник: <a href="{esc(m.url)}">{esc(m.source)}</a>', S_META)]
        out += [KeepTogether(card(inner, W, pad=8)), Spacer(1, 5)]
    out.append(Paragraph("Телефон указан в официальном реестре, который ведёт держатель реестра. "
                         "Совпадение подтверждает, что номер заявлен как рабочий контакт этого лица/учреждения.",
                         S_MUTED))
    return out


def _tg_block(t, W: float) -> list:
    if t.error:
        return [card([Paragraph(f"Проверка не удалась: {esc(t.error)}", S_MUTED)], W)]
    if not t.found:
        return [card([Paragraph("Аккаунт не найден, либо владелец запретил находить его по номеру.",
                                S_MUTED)], W)]
    rows = [("Имя в профиле", t.name or "—"),
            ("Username", f"@{t.username}" if t.username else "не задан"),
            ("ID", str(t.user_id))]
    flags = [x for x, ok in (("Premium", t.premium), ("верифицирован", t.verified), ("бот", t.bot)) if ok]
    if flags:
        rows.append(("Отметки", ", ".join(flags)))
    data = [[Paragraph(k, S_KEY), Paragraph(f"<b>{esc(v)}</b>", S_VAL)] for k, v in rows]
    tt = Table(data, colWidths=[52 * mm, W - 52 * mm])
    tt.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.6, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
    ]))
    return [tt, Spacer(1, 3),
            Paragraph("Данные, которые владелец сам открыл в настройках приватности Telegram.", S_MUTED)]


def _host(url: str) -> str:
    return re.sub(r"^https?://(www\.)?", "", url).split("/")[0]


CAT_COLOR = {
    "Временные SMS-номера": "#D64545", "Утечки и пасты (только ссылка)": "#D64545",
    "Суды": "#7C3AED", "Компании и госреестры": "#0B5CAD", "Отзывы о звонках": "#E08E0B",
}


def _request_block(f: Findings, W: float) -> list:
    rows = [("Запрос №", f.request_id or "—"), ("Запросил", f.requested_by or "—"),
            ("Основание / дело", f.purpose or "не указано"), ("Начало проверки", f.started_at or "—")]
    data = [[Paragraph(k, S_KEY), Paragraph(esc(v), S_BODY)] for k, v in rows]
    t = Table(data, colWidths=[40 * mm, W - 40 * mm])
    t.setStyle(TableStyle([
        ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
    ]))
    return [Spacer(1, 8), t]


STATUS_STYLE = {"найдено": ("#1F9D55", "●"), "нет данных": ("#9AA3AF", "○"),
                "ошибка": ("#D64545", "✕"), "частично": ("#E08E0B", "◐"), "не подключён": ("#9AA3AF", "–")}


def _coverage_block(f: Findings, W: float) -> list:
    cov = coverage(f)
    cells = []
    for c in cov:
        col, mark = STATUS_STYLE.get(c.status, ("#6B7280", "·"))
        txt = f'<font color="{col}">{mark}</font> <b>{esc(c.source)}</b>'
        res = f'<font color="{col}">{esc(c.status)}</font>' + (f" — {c.found}" if c.found else "")
        if c.note:
            res += f'<br/><font size="7" color="#6B7280">{esc(c.note[:90])}</font>'
        cells.append([Paragraph(txt, _st("cv", fontSize=8.5, leading=11)),
                      Paragraph(res, _st("cv2", fontSize=8.5, leading=11))])
    # две колонки пар «источник — статус»
    half = (len(cells) + 1) // 2
    left, right = cells[:half], cells[half:]
    rows = []
    for i in range(half):
        rr = right[i] if i < len(right) else [Paragraph("", S_BODY), Paragraph("", S_BODY)]
        rows.append(left[i] + rr)
    t = Table(rows, colWidths=[W * 0.29, W * 0.21, W * 0.29, W * 0.21])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
        ("LINEAFTER", (1, 0), (1, -1), 0.8, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    queries = len(__import__("lookup").build_queries(f.r)) if f.searched else 0
    note = (f"Поисковых запросов: {queries} (номер в 5 форматах + отдельно по каждой площадке). "
            "Найденные страницы открываются, номер ищется в их тексте." if queries else "")
    return [t] + ([Spacer(1, 3), Paragraph(note, S_MUTED)] if note else [])


def _highlight(text: str, f: Findings) -> str:
    """Экранирует текст и выделяет номер жёлтым маркером."""
    pat = number_pattern(f.r)
    out, pos = [], 0
    for m in pat.finditer(text):
        out.append(esc(text[pos:m.start()]))
        out.append(f'<font backColor="#FFE58A"><b>{esc(m.group(0))}</b></font>')
        pos = m.end()
    out.append(esc(text[pos:]))
    return "".join(out)


S_CTX = _st("ctx", fontSize=8.8, leading=12.5, textColor=colors.HexColor("#2B3440"))
S_META = _st("meta", fontSize=7, leading=9.5, textColor=GREY)


def _hit_card(h: Hit, f: Findings, W: float) -> Table:
    title = h.page_title or h.title or _host(h.url)
    inner = [Paragraph(f'<a href="{esc(h.url)}">{esc(title)}</a>', S_LINKT),
             Paragraph(esc(h.url[:150]), S_LINKU), Spacer(1, 4)]
    if h.contexts:
        inner.append(Paragraph("<b>Текст на странице рядом с номером:</b>", S_KEY))
        for c in h.contexts:
            inner += [Spacer(1, 2), Paragraph("«" + _highlight(c, f) + "»", S_CTX)]
    elif h.snippet:
        inner += [Paragraph("<b>Фрагмент из выдачи Google:</b>", S_KEY), Spacer(1, 2),
                  Paragraph("«" + _highlight(h.snippet, f) + "»", S_CTX)]
    if h.page_desc and h.page_desc not in " ".join(h.contexts):
        inner += [Spacer(1, 3), Paragraph(f"<b>Описание страницы:</b> {esc(h.page_desc)}", S_SNIP)]
    if h.details:
        inner += [Spacer(1, 3), Paragraph("<b>Рядом с номером:</b> " + esc(", ".join(h.details)), S_SNIP)]
    meta = [f"найдено: {h.found_by}" if h.found_by else "", h.fetch_status,
            f"загружено {h.fetched_at}" if h.fetched_at and h.sha256 else "",
            f"SHA-256 {h.sha256}" if h.sha256 else ""]
    inner += [Spacer(1, 4), Paragraph(esc(" · ".join(x for x in meta if x)), S_META)]
    if h.archive_url:
        inner.append(Paragraph(f'копия в Internet Archive: <a href="{esc(h.archive_url)}">'
                               f'{esc(h.archive_url[:110])}</a>', S_META))
    return card(inner, W, pad=8)


def _hits_block(f: Findings, W: float) -> list:
    if not f.searched:
        return [card([Paragraph("Автопоиск по интернету не подключён (нет ключа поискового API).",
                                S_MUTED)], W)]
    if f.search_error:
        return [card([Paragraph(f"Поиск не сработал: {esc(f.search_error)}", S_MUTED)], W)]
    groups = f.by_category()
    out: list = []
    if not groups:
        out.append(card([Paragraph("Ни на одной найденной странице номера в тексте нет. "
                                   "Закрытые профили и непроиндексированные страницы "
                                   "поисковикам не видны.", S_MUTED)], W))
    for cat, hs in groups:
        col = CAT_COLOR.get(cat, "#0A3D73")
        head = Paragraph(f'<font color="{col}"><b>{esc(cat)}</b></font> '
                         f'<font color="#6B7280">— {len(hs)}</font>',
                         _st("cat", fontSize=10.5, leading=14, spaceBefore=4))
        sp = Spacer(1, 4)
        head.keepWithNext = sp.keepWithNext = True
        out += [head, sp]
        for h in hs[:30]:
            out += [_hit_card(h, f, W), Spacer(1, 5)]
    return out
