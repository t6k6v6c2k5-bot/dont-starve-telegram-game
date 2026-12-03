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
from reportlab.platypus import (BaseDocTemplate, Flowable, Frame, HRFlowable, PageTemplate,
                                Paragraph, Spacer, Table, TableStyle)

from lookup import Hit, Report, SpamInfo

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
        c.drawString(20, h - 48, f"{self.r.operator}  ·  {self.r.kind}  ·  {self.r.region}")
        c.setFont(REG, 8.5)
        c.setFillColor(colors.Color(1, 1, 1, 0.75))
        c.drawString(20, 12, "Отчёт по открытым источникам")
        now = datetime.now(timezone.utc).strftime("%d.%m.%Y %H:%M UTC")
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
    return [Spacer(1, 11), Paragraph(title, S_SEC),
            HRFlowable(width="100%", thickness=1.4, color=YELLOW,
                       spaceBefore=3, spaceAfter=7, lineCap="round")]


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


def _risk(infos: list[SpamInfo]) -> tuple[str, colors.Color]:
    pct = None
    for i in infos:
        m = re.search(r"опасность (\d+)%", i.summary)
        if m:
            pct = max(pct or 0, int(m.group(1)))
    if pct is None:
        if any(i.has_data for i in infos):
            return "Есть упоминания в базах отзывов", BLUE
        return "В базах отзывов о звонках номер чист", GREEN
    if pct >= 50:
        return f"Высокий риск спама — {pct}%", RED
    if pct >= 20:
        return f"Есть жалобы — риск {pct}%", colors.HexColor("#E08E0B")
    return f"Низкий риск — {pct}%", GREEN


def build_pdf(r: Report, infos: list[SpamInfo], hits: list[Hit] | None,
              searched: bool) -> bytes:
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
    txt, col = _risk(infos)
    el += [Badge(txt, col, W), Spacer(1, 2)]

    # 1. Основное
    el += section("Основное")
    rows = [
        ("Международный формат", r.e164),
        ("Национальный формат", r.national),
        ("Оператор", r.operator),
        ("Тип номера", r.kind),
        ("Регион", r.region),
    ]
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

    # 4. Упоминания в интернете
    el += section("Упоминания в интернете")
    el += _hits_block(hits, searched, W)

    # 5. Варианты записи
    el += section("Варианты записи номера")
    chips = " &nbsp; ".join(f'<font face="{MONO}">{esc(v)}</font>' for v in r.variants)
    el.append(card([Paragraph(chips, _st("chips", fontSize=9, leading=16))], W))

    # 6. Ручной поиск
    el += section("Ссылки для ручного поиска")
    link_rows = []
    pair = []
    for name, url in r.social_search + r.spam_db:
        pair.append(Paragraph(f'<a href="{esc(url)}"><b>{esc(name)}</b></a>', S_LINKT))
        if len(pair) == 2:
            link_rows.append(pair)
            pair = []
    if pair:
        pair.append(Paragraph("", S_BODY))
        link_rows.append(pair)
    lt = Table(link_rows, colWidths=[W / 2] * 2)
    lt.setStyle(TableStyle([
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
    ]))
    el.append(lt)

    # Футер-дисклеймер
    el += [Spacer(1, 14),
           HRFlowable(width="100%", thickness=0.8, color=LINE, spaceAfter=6),
           Paragraph("Отчёт собран только из открытых общедоступных источников. "
                     "Он не содержит данных, добытых в обход настроек приватности, "
                     "и не предназначен для преследования или давления на людей.", S_FOOT)]

    doc.build(el)
    return buf.getvalue()


def _hits_block(hits: list[Hit] | None, searched: bool, W: float) -> list:
    if not searched:
        return [card([Paragraph("Автопоиск по интернету не подключён. "
                                "Воспользуйтесь ссылками ручного поиска ниже.", S_MUTED)], W)]
    if not hits:
        return [card([Paragraph("Поисковики не нашли страниц с этим номером. "
                                "Закрытые профили и непроиндексированные страницы "
                                "в выдачу не попадают.", S_MUTED)], W)]
    exact = [h for h in hits if h.exact]
    maybe = [h for h in hits if not h.exact]
    out: list = [Paragraph(f'Страниц, где номер виден прямо в тексте: '
                           f'<b><font color="#0B5CAD">{len(exact)}</font></b>', S_BODY),
                 Spacer(1, 6)]
    for h in exact[:25]:
        inner = [Paragraph(f'<a href="{esc(h.url)}">{esc(h.title) or esc(h.url)}</a>', S_LINKT),
                 Paragraph(esc(h.url), S_LINKU)]
        if h.snippet:
            inner.append(Spacer(1, 2))
            inner.append(Paragraph(esc(h.snippet), S_SNIP))
        out.append(card(inner, W, pad=8))
        out.append(Spacer(1, 5))
    if maybe:
        out.append(Spacer(1, 3))
        out.append(Paragraph("Возможные совпадения "
                             "(номера не видно в описании — откройте и проверьте):", S_MUTED))
        out.append(Spacer(1, 4))
        for h in maybe[:15]:
            out.append(Paragraph(f'• <a href="{esc(h.url)}">{esc(h.title) or esc(h.url)}</a>',
                                 _st("maybe", fontSize=8.5, leading=12, textColor=BLUE)))
    return out
