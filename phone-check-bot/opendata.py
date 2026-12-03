"""Официальные открытые реестры с data.gov.ua — локальный индекс «телефон → кто это».

Что индексируется (всё — публикации самих держателей реестров, без ключей):
  • Единый реестр адвокатов Украины (НААУ)           — телефоны рабочих адресов адвокатов
  • Единый реестр нотариусов (Минюст)                — телефоны нотариусов и госконтор
  • Реестр аттестованных судебных экспертов (Минюст) — телефоны экспертов/учреждений
  • Реестр ресурса нумерации (НКЕК)                  — какому оператору выделен блок стационарных номеров

Наборы скачиваются раз в неделю в DATA_DIR/opendata.sqlite (фоновая задача при старте бота).
Адрес файла берётся через CKAN API по id ресурса — у НААУ имя файла меняется при каждом выпуске.
"""
from __future__ import annotations

import asyncio
import csv
import json
import logging
import os
import re
import sqlite3
import time
import zipfile
from dataclasses import dataclass
from xml.etree.ElementTree import iterparse

import aiohttp

log = logging.getLogger(__name__)

DATA_DIR = os.getenv("DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))
DB_PATH = os.path.join(DATA_DIR, "opendata.sqlite")
REFRESH = 7 * 86400
UA = {"User-Agent": "Mozilla/5.0 (compatible; PhoneCheckBot/1.0; open-data sync)"}
API = "https://data.gov.ua/api/3/action/resource_show?id="

SOURCES = {
    "advocates": dict(title="Єдиний реєстр адвокатів України (НААУ)", rid="94f6f8b4-8800-4220-8b6d-8769bae283bb",
                      page="https://data.gov.ua/dataset/e1af20b8-c80b-4f2c-bf82-566567ef936e"),
    "notaries": dict(title="Єдиний реєстр нотаріусів (Мін'юст)", rid="65e9ad78-0e65-4672-ba42-f7613e0fa493",
                     page="https://data.gov.ua/dataset/85a68e3e-8cb0-41b8-a764-58d005063b52"),
    "experts": dict(title="Реєстр атестованих судових експертів (Мін'юст)", rid="c89d0270-c87a-4781-a96b-41def560c6fc",
                    page="https://data.gov.ua/dataset/f615eb1d-cda0-411e-800b-efb61fb9fb46"),
    "numbering": dict(title="Реєстр ресурсу нумерації (НКЕК)", rid="08c60405-8fd0-435e-aee2-5106ca8b3665",
                      page="https://data.gov.ua/dataset/dd7e8b1f-9d07-4b8a-b846-3085fed59e63"),
}


@dataclass
class RegMatch:
    source: str      # человекочитаемое название реестра
    role: str        # адвокат / нотаріус / судовий експерт
    name: str
    details: str
    url: str


# ── Нормализация телефонов из свободного текста реестров ─────────────────────
# номер начинается с +38/38/8/0 или «(0..)»; между кодом и номером допускаем запятую («044, 275-15-55»)
_PHONE = re.compile(r"(?<![\d\w])(?:\+?\s*3\s*8\s*)?(\(?\s*0\d{1,4}\s*\)?)[\s\-–.,]{0,3}(\d(?:[\s\-–.]?\d){4,8})(?!\d)")
_TAIL = re.compile(r"\s*,\s*(\d(?:[\s\-–.]?\d){3,7})(?![\d\-])")   # «(03852) 4-09-70, 4-08-32»


def _core(digits: str) -> str | None:
    if digits.startswith("380") and len(digits) == 12:
        return digits[3:]
    if digits.startswith("80") and len(digits) == 11:
        return digits[2:]
    if digits.startswith("0") and len(digits) == 10:
        return digits[1:]
    return None


def extract_cores(text: str | None) -> set[str]:
    """Все украинские номера из строки вида «(04591) 5-14-89; +38(050)457-23-51, 044, 275-15-55»."""
    out: set[str] = set()
    if not text:
        return out
    pos = 0
    while (m := _PHONE.search(text, pos)):
        area = re.sub(r"\D", "", m.group(1))
        c = _core(area + re.sub(r"\D", "", m.group(2)))
        pos = m.end()
        if c:
            out.add(c)
            while (t := _TAIL.match(text, pos)):        # следующие номера с тем же кодом города
                c2 = _core(area + re.sub(r"\D", "", t.group(1)))
                if not c2:
                    break
                out.add(c2)
                pos = t.end()
        elif m.end() == m.start():
            pos += 1
    return out


def _clean(s: str | None) -> str:
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", s).strip(" ;,")


# ── База ────────────────────────────────────────────────────────────────────
def _db() -> sqlite3.Connection:
    os.makedirs(DATA_DIR, exist_ok=True)
    con = sqlite3.connect(DB_PATH)
    con.executescript("""
        CREATE TABLE IF NOT EXISTS phones(core TEXT, src TEXT, role TEXT, name TEXT, details TEXT);
        CREATE INDEX IF NOT EXISTS phones_core ON phones(core);
        CREATE TABLE IF NOT EXISTS numbering(lo INTEGER, hi INTEGER, len INTEGER, operator TEXT,
                                             code TEXT, license TEXT, region TEXT, city TEXT, valid TEXT);
        CREATE TABLE IF NOT EXISTS meta(src TEXT PRIMARY KEY, updated REAL, rows INTEGER, version TEXT);
    """)
    return con


def status() -> dict[str, dict]:
    if not os.path.exists(DB_PATH):
        return {}
    with _db() as con:
        return {s: dict(updated=u, rows=n, version=v)
                for s, u, n, v in con.execute("SELECT src, updated, rows, version FROM meta")}


def ready(src: str) -> bool:
    return src in status()


# ── Парсеры (синхронные, запускаются в отдельном потоке) ─────────────────────
def _rows_advocates(path: str):
    import ijson
    with open(path, "rb") as fh:
        for a in ijson.items(fh, "item"):
            fio = " ".join(x for x in (a.get("familyName"), a.get("name"), a.get("additionalName")) if x)
            texts = [w.get("workAddressContacts") for w in a.get("workAddress") or []]
            texts += [w.get("additionalAddressesContacts") for w in a.get("additionalAddresses") or []]
            orgs = []
            for o in a.get("orgforms") or []:
                texts.append(o.get("orgFormContacts"))
                texts += [x.get("orgFormAddressesContacts") for x in o.get("orgFormAddresses") or []]
                if o.get("orgFormName"):
                    orgs.append(f'{o.get("orgFormType") or ""} «{o["orgFormName"]}»'.strip())
            city = next((w.get("workAddressCity") for w in a.get("workAddress") or [] if w.get("workAddressCity")), "")
            active = str(a.get("status")).upper() == "TRUE"
            det = "; ".join(x for x in (
                f"свідоцтво № {a.get('certificateNum')} від {a.get('certificateDate')}" if a.get("certificateNum") else "",
                a.get("raName") or "", f"м. {city}" if city else "",
                "право на заняття адвокатською діяльністю: " + ("діє" if active else "зупинено/припинено"),
                ", ".join(orgs)) if x)
            for c in set().union(*(extract_cores(t) for t in texts)):
                yield c, "advocates", "адвокат", fio, det


def _xml_from_zip(path: str):
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.lower().endswith(".xml"))
        with z.open(name) as fh:
            for _, el in iterparse(fh, events=("end",)):
                if el.tag == "RECORD":
                    yield el
                    el.clear()


def _rows_notaries(path: str):
    for el in _xml_from_zip(path):
        contacts = el.findtext("CONTACTS") or ""
        addr = contacts.split(";")[0]
        det = "; ".join(x for x in (el.findtext("NAME_OBJ") or "", f"свідоцтво № {el.findtext('LICENSE')}"
                                    if el.findtext("LICENSE") else "", addr.strip()) if x)
        for c in extract_cores(contacts):
            yield c, "notaries", "нотаріус", (el.findtext("FIO") or "").strip(), det


def _rows_experts(path: str):
    for el in _xml_from_zip(path):
        fio = " ".join(n.text.strip() for n in el if n.tag in ("SURNAME", "NAME") and n.text)
        fio = " ".join(w[:1].upper() + w[1:] for w in fio.split())
        kinds = sorted({(t.text or "").strip() for t in el.iter("TYPE_TITLE") if t.text and t.text.strip()})
        org = _clean(el.findtext("ORG_NAME"))
        det = "; ".join(x for x in (org, _clean(el.findtext("REGION_NAME")), ", ".join(kinds[:3])) if x)
        for c in extract_cores(el.findtext("PHONE_NUMB")):
            yield c, "experts", "судовий експерт", fio, det


def _load_numbering(path: str, con: sqlite3.Connection) -> int:
    con.execute("DELETE FROM numbering")
    n = 0
    with open(path, encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            m = re.fullmatch(r"\s*(\d+)\s*-\s*(\d+)\s*", row.get("numberingResource") or "")
            if not m or len(m.group(1)) != len(m.group(2)):
                continue
            con.execute("INSERT INTO numbering VALUES(?,?,?,?,?,?,?,?,?)",
                        (int(m.group(1)), int(m.group(2)), len(m.group(1)), row.get("users", ""),
                         row.get("operatorId", ""), row.get("licenseId", ""),
                         row.get("addressAdminUnitL2", ""), row.get("addressAdminUnitL3", ""),
                         row.get("validThrough", "")))
            n += 1
    return n


PARSERS = {"advocates": _rows_advocates, "notaries": _rows_notaries, "experts": _rows_experts}


def _import(src: str, path: str, version: str) -> int:
    con = _db()
    try:
        with con:
            if src == "numbering":
                n = _load_numbering(path, con)
            else:
                con.execute("DELETE FROM phones WHERE src=?", (src,))
                n = 0
                batch = []
                for row in PARSERS[src](path):
                    batch.append(row)
                    if len(batch) >= 5000:
                        con.executemany("INSERT INTO phones VALUES(?,?,?,?,?)", batch)
                        n += len(batch)
                        batch.clear()
                con.executemany("INSERT INTO phones VALUES(?,?,?,?,?)", batch)
                n += len(batch)
            con.execute("INSERT OR REPLACE INTO meta VALUES(?,?,?,?)", (src, time.time(), n, version))
    finally:
        con.close()
    return n


# ── Загрузка ────────────────────────────────────────────────────────────────
async def _download(s: aiohttp.ClientSession, src: str) -> tuple[str, str]:
    rid = SOURCES[src]["rid"]
    async with s.get(API + rid, headers=UA) as r:
        meta = (await r.json(content_type=None))["result"]
    url, version = meta["url"], meta.get("last_modified") or meta.get("created") or ""
    path = os.path.join(DATA_DIR, f".{src}.download")
    async with s.get(url, headers=UA) as r:
        r.raise_for_status()
        with open(path, "wb") as fh:
            async for chunk in r.content.iter_chunked(1 << 20):
                fh.write(chunk)
    return path, version


async def sync(force: bool = False) -> dict[str, str]:
    """Обновляет устаревшие наборы. Возвращает {источник: результат}."""
    st, out = status(), {}
    timeout = aiohttp.ClientTimeout(total=1800, sock_read=120)
    async with aiohttp.ClientSession(timeout=timeout) as s:
        for src in SOURCES:
            if not force and src in st and time.time() - st[src]["updated"] < REFRESH:
                continue
            path = None
            try:
                path, version = await _download(s, src)
                n = await asyncio.to_thread(_import, src, path, version)
                out[src] = f"ok, {n} записей"
                log.info("opendata %s: %s rows", src, n)
            except Exception as e:  # noqa: BLE001
                out[src] = f"ошибка: {e}"
                log.exception("opendata sync %s failed", src)
            finally:
                if path and os.path.exists(path):
                    os.remove(path)
    return out


async def sync_forever() -> None:
    while True:
        try:
            await sync()
        except Exception:  # noqa: BLE001
            log.exception("opendata sync loop")
        await asyncio.sleep(6 * 3600)


# ── Поиск ───────────────────────────────────────────────────────────────────
def lookup(core: str) -> list[RegMatch]:
    """Совпадения по реестрам. Общий телефон учреждения (бюро экспертиз, госконтора) сворачивается
    в одну строку: «N осіб, напр.: …», чтобы не выдавать список из сотни фамилий."""
    if not os.path.exists(DB_PATH):
        return []
    with _db() as con:
        rows = con.execute("SELECT DISTINCT src, role, name, details FROM phones WHERE core=?",
                           (core,)).fetchall()
    groups: dict[tuple[str, str], list[tuple[str, str]]] = {}
    for s, role, name, det in rows:
        groups.setdefault((s, role), []).append((name, det))
    out = []
    for (s, role), items in groups.items():
        if len(items) <= 3:
            out += [RegMatch(SOURCES[s]["title"], role, n, d, SOURCES[s]["page"]) for n, d in items]
            continue
        orgs: dict[str, int] = {}
        for _, d in items:
            org = d.split(";")[0].strip()
            orgs[org] = orgs.get(org, 0) + 1
        top = ", ".join(f"{o} ({k})" for o, k in sorted(orgs.items(), key=lambda x: -x[1])[:3])
        names = ", ".join(n for n, _ in items[:3])
        out.append(RegMatch(SOURCES[s]["title"], role,
                            f"{len(items)} осіб за цим номером (спільний телефон установи), напр.: {names}",
                            top, SOURCES[s]["page"]))
    return out


def _stem(s: str) -> str:
    s = re.sub(r"\b(м|область|обл)\b\.?", " ", s.lower())
    w = re.findall(r"[а-яіїєґ']{4,}", s)
    return w[0][:6] if w else ""


def numbering_owner(core: str, area_len: int, region_uk: str) -> str | None:
    """Кому выделен блок стационарных номеров (по официальному реестру НКЕК)."""
    if not area_len or not os.path.exists(DB_PATH):
        return None
    sub = core[area_len:]
    if not sub.isdigit():
        return None
    with _db() as con:
        rows = con.execute("SELECT operator, code, license, region, city, valid FROM numbering "
                           "WHERE len=? AND lo<=? AND hi>=?", (len(sub), int(sub), int(sub))).fetchall()
    stem = _stem(region_uk)
    if stem:
        local = [r for r in rows if stem in (r[3] + " " + r[4]).lower()]
        rows = local or []
    if not rows:
        return None

    def valid_key(r):
        m = re.match(r"(\d+)/(\d+)/(\d+)", r[5] or "")
        return (int(m.group(3)), int(m.group(1)), int(m.group(2))) if m else (0, 0, 0)

    op, code, lic, *_ = max(rows, key=valid_key)
    op = re.sub(r'"{2}', '"', op)
    return f"{op} (ЄДРПОУ {code}), ліцензія/рішення {lic}"


if __name__ == "__main__":   # ручной запуск: python opendata.py [--force]
    import sys
    logging.basicConfig(level=logging.INFO)
    print(json.dumps(asyncio.run(sync("--force" in sys.argv)), ensure_ascii=False, indent=1))
