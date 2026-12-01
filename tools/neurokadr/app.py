"""Нейрокадр — простая студия ИИ для новичков: озвучка, звуки, готовые ролики с субтитрами, картинки и видео.
Озвучка и звуки — ElevenLabs (ELEVENLABS_API_KEY), картинки и видео — fal.ai (FAL_KEY).
Внутренняя валюта ⚡: бонус при регистрации, пакеты, у владельца (OWNER_EMAIL) безлимит.

Env: SECRET_KEY, BASE_URL, OWNER_EMAIL, DATA_DIR (/data), ELEVENLABS_API_KEY, FAL_KEY,
TG_BOT_TOKEN + TG_OWNER_CHAT (уведомления владельцу), SIGNUP_BONUS (30), EL_RESERVE (20000 — запас кредитов ElevenLabs,
ниже которого сайт перестаёт принимать заказы на озвучку), PAY_CONTACT (куда писать для оплаты, пока нет эквайринга),
LAUNCH_HINT и LAUNCH_HINT_RU (примерный срок запуска для плашек «скоро»: «у грудні» / «в декабре»),
SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_FROM — письмо всем пользователям в день запуска студии.
"""
import json, logging, math, os, queue, re, secrets, sqlite3, threading, time, uuid, base64, io
from functools import wraps
import requests
from flask import (Flask, abort, flash, g, jsonify, redirect, render_template, request, send_file, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

import i18n as I
import payments as PAY
import providers as P
import render as R

log = logging.getLogger('neurokadr'); logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY') or secrets.token_hex(32)
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080').rstrip('/')
app.config.update(SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=BASE_URL.startswith('https'),
                  MAX_CONTENT_LENGTH=12 * 1024 * 1024)
OWNER_EMAIL = os.environ.get('OWNER_EMAIL', '').lower()
DATA_DIR = os.environ.get('DATA_DIR') or ('/data' if os.path.isdir('/data') else os.path.abspath('data'))
FILES, UPLOADS = os.path.join(DATA_DIR, 'files'), os.path.join(DATA_DIR, 'uploads')
for d in (FILES, UPLOADS): os.makedirs(d, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, 'neurokadr.db')
SIGNUP_BONUS = int(os.environ.get('SIGNUP_BONUS', '30'))
EL_RESERVE = int(os.environ.get('EL_RESERVE', '20000'))
PAY_CONTACT = os.environ.get('PAY_CONTACT', 'https://t.me/ya_promptik')
# реквизиты продавца для контактов, оферты и оплаты (пустые поля на сайте не показываются)
# адрес один на весь сайт: подвалы, контакты, оферта и политика показывают t(SELLER.address), по-украински или по-русски
SELLER = {'name': 'ФОП Головченко Вадим Ігорович', 'tax_id': os.environ.get('FOP_TAX_ID', ''),
          'address': os.environ.get('FOP_ADDRESS') or 'г. Кривой Рог, Украина', 'phone': os.environ.get('FOP_PHONE', ''),
          'iban': os.environ.get('FOP_IBAN', '').replace(' ', ''), 'bank': os.environ.get('FOP_BANK', ''),
          'email': os.environ.get('SUPPORT_EMAIL', 'rext2015@gmail.com'), 'tg': os.environ.get('SUPPORT_TG', 'ya_promptik'),
          'hours': os.environ.get('SUPPORT_HOURS', '9:00–22:00')}
LAUNCH_HINT = os.environ.get('LAUNCH_HINT', '').strip()  # «у грудні»: примерный срок запуска на плашках «скоро»
LEGAL_DATE = '30.11.2026'  # дата редакции оферты и политики
KEEP_DAYS = 7
MAX_ACTIVE = 2
_lock = threading.Lock()

PACKS = [{'id': 'p200', 'credits': 200, 'uah': 89}, {'id': 'p550', 'credits': 550, 'uah': 199, 'hit': True},
         {'id': 'p1200', 'credits': 1200, 'uah': 399}]  # цены в гривнах; hit = «Популярный»

# Голоса: id ElevenLabs → описание. Превью берём из /v1/voices (бесплатно).
VOICES = [
    ('ws3YyKFd5whKb21yaXES', 'Евгений', 'мужской · уверенный рассказчик'),
    ('HcaxAsrhw4ByUo4CBCBN', 'Максим', 'мужской · спокойный, нейтральный'),
    ('txnCCHHGKmYIwrn7HfHQ', 'Александр', 'мужской · диктор'),
    ('0BcDz9UPwL3MpsnTeUlO', 'Денис', 'мужской · молодой, энергичный'),
    ('EDpEYNf6XIeKYRzYcx4I', 'Мария', 'женский · тёплый'),
    ('ymDCYd8puC7gYjxIamPt', 'Татьяна', 'женский · мягкий'),
    ('Xb7hH8MSUJpSbSDYk0k2', 'Alice', 'женский · британский, для английских текстов'),
    ('nPczCjzI2devNBz1zQrb', 'Brian', 'мужской · американский, глубокий'),
]
VOICE_IDS = {v[0] for v in VOICES}
# Шаблоны «Мультик»: стиль картинок (англ., для модели) и цвет субтитров
STORY_TEMPLATES = {
    'cartoon': ('Мультик', '🧸', '3D, как в мультфильмах студий', 'yellow',
                '3D animated cartoon still, Pixar-like style, soft global illumination, expressive characters, vibrant colors'),
    'sketch': ('Рисунок от руки', '✏️', 'Карандаш и маркеры на бумаге, как в школьной тетради', 'yellow',
               'hand-drawn doodle illustration on warm off-white paper, black ink outlines, flat marker colors, simple cute characters, whiteboard explainer style'),
    'anime': ('Аниме', '🌸', 'Яркое аниме, как в японских мультфильмах', 'neon',
              'anime key visual, cel shading, detailed background, cinematic lighting'),
    'comic': ('Комикс', '💥', 'Чёткие контуры, точки и сочные цвета', 'yellow',
              'comic book panel, bold ink lines, halftone dots, saturated colors, dynamic composition'),
    'cinema': ('Кино', '🎬', 'Как кадр из фильма', 'white',
               'cinematic film still, photorealistic, shallow depth of field, dramatic lighting, 35mm'),
    'fairy': ('Сказка на ночь', '🌙', 'Нежная акварель, как в детской книжке', 'white',
              "watercolor children's book illustration, soft pastel colors, gentle light, cozy and magical"),
}
STORY_FEE, STORY_ANIM_MODEL = 5, 'seedance-lite-i2v'
TTS_MODELS = {'quality': ('eleven_multilingual_v2', 'Лучшее качество'), 'fast': ('eleven_flash_v2_5', 'Быстро')}

DEFAULT_MODELS = [
    # key, kind, title, endpoint, price ⚡, enabled, payload (подстановки {prompt} {aspect} {image_url} {image_size})
    ('flux-schnell', 'image', 'Картинка · быстро', 'fal-ai/flux/schnell', 3, 1,
     {'prompt': '{prompt}', 'image_size': '{image_size}', 'num_images': 1}),
    ('flux-dev', 'image', 'Картинка · качество', 'fal-ai/flux/dev', 8, 1,
     {'prompt': '{prompt}', 'image_size': '{image_size}', 'num_images': 1}),
    ('seedance-lite-t2v', 'video_t2v', 'Видео на 5 секунд', 'fal-ai/bytedance/seedance/v1/lite/text-to-video', 60, 1,
     {'prompt': '{prompt}', 'aspect_ratio': '{aspect}', 'duration': '5', 'resolution': '720p'}),
    ('seedance-lite-i2v', 'video_i2v', 'Оживить фото на 5 секунд', 'fal-ai/bytedance/seedance/v1/lite/image-to-video', 60, 1,
     {'prompt': '{prompt}', 'image_url': '{image_url}', 'duration': '5', 'resolution': '720p'}),
    ('kling-t2v', 'video_t2v', 'Видео с людьми на 5 секунд', 'fal-ai/kling-video/v2.1/standard/text-to-video', 120, 0,
     {'prompt': '{prompt}', 'aspect_ratio': '{aspect}', 'duration': '5'}),
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, pw TEXT, role TEXT DEFAULT 'user', balance INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, user_id INTEGER, delta INTEGER, reason TEXT, ref TEXT, ts INTEGER);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, user_id INTEGER, kind TEXT, title TEXT, status TEXT, params TEXT, cost INTEGER,
  file TEXT, mime TEXT, error TEXT, created INTEGER, finished INTEGER);
CREATE TABLE IF NOT EXISTS models(key TEXT PRIMARY KEY, kind TEXT, title TEXT, endpoint TEXT, price INTEGER, enabled INTEGER, payload TEXT);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, user_id INTEGER, pack TEXT, rub INTEGER, credits INTEGER, status TEXT, ts INTEGER);
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, name TEXT, email TEXT, body TEXT, delivered INTEGER, ts INTEGER);
"""


# ---------------- база ----------------
def connect():
    con = sqlite3.connect(DB_PATH, timeout=15); con.row_factory = sqlite3.Row; con.executescript(SCHEMA)
    if 'invoice' not in [r[1] for r in con.execute('PRAGMA table_info(payments)')]:
        con.execute('ALTER TABLE payments ADD COLUMN invoice TEXT'); con.commit()
    if not con.execute('SELECT 1 FROM models LIMIT 1').fetchone():
        con.executemany('INSERT INTO models VALUES(?,?,?,?,?,?,?)', [(*m[:6], json.dumps(m[6])) for m in DEFAULT_MODELS]); con.commit()
    elif con.execute("SELECT 1 FROM models WHERE title LIKE '%FLUX%' OR title LIKE '%Seedance%' OR title LIKE '%Kling%' LIMIT 1").fetchone():
        # названия без имён моделей: люди видят «Картинка · быстро», а не «FLUX schnell»
        con.executemany('UPDATE models SET title=? WHERE key=?', [(m[2], m[0]) for m in DEFAULT_MODELS]); con.commit()
    return con


def db():
    if 'db' not in g: g.db = connect()
    return g.db


@app.teardown_appcontext
def _close(_):
    if 'db' in g: g.db.close()


def user():
    uid = session.get('uid')
    return db().execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone() if uid else None


def is_owner(u): return bool(u) and u['role'] == 'owner'


KNOWN = 'nk_known'  # cookie «на этом устройстве уже был аккаунт»: таких отправляем на вход, новых на регистрацию


def login_required(f):
    @wraps(f)
    def w(*a, **k):
        if not user():
            # человек по ссылке «/studio?tab=tts» ещё без аккаунта: сначала регистрация, там есть «Уже есть аккаунт? Войти»
            return redirect(url_for('login' if request.cookies.get(KNOWN) else 'signup', next=request.full_path.rstrip('?')))
        return f(*a, **k)
    return w


def remember_device(resp):
    resp.set_cookie(KNOWN, '1', max_age=I.COOKIE_AGE, samesite='Lax', httponly=True, secure=app.config['SESSION_COOKIE_SECURE'])
    return resp


def owner_required(f):
    @wraps(f)
    def w(*a, **k):
        if not is_owner(user()): abort(404)
        return f(*a, **k)
    return w


def csrf_token():
    if 'csrf' not in session: session['csrf'] = secrets.token_urlsafe(24)
    return session['csrf']


app.jinja_env.globals.update(samples=lambda: samples(), csrf_token=csrf_token, is_owner=is_owner, t=I.t, lang_url=I.lang_url, examples=I.examples, uah=lambda n: uah(n),
                             uah_txt=lambda n: uah_txt(n), SELLER=SELLER, LEGAL_DATE=LEGAL_DATE, MID_PACK=PACKS[1],
                             tools_ready=lambda: ready_now(),  # для макросов: они не видят контекст страницы
                             typical=lambda: {'clip': CLIP30, 'story': story_price('x' * 450)})  # обычная цена: ролик и мультик на 30 секунд
app.jinja_env.filters['when'] = lambda ts: time.strftime('%d.%m %H:%M', time.localtime(int(ts or 0)))

# ⚡ в тексте страниц: одна SVG-иконка на весь сайт вместо эмодзи (у эмодзи свой цвет и размер в каждой системе).
# Меняем только видимый текст, не атрибуты, <title>, <textarea> и скрипты. Число и ⚡ не разрываются переносом.
BOLT_SVG = '<svg class="bolt" aria-hidden="true"><use href="#i-bolt"/></svg><span class="vh">⚡</span>'
_TAGS = re.compile(r'(<!--.*?-->|<[^>]+>)', re.S)
_RAW = re.compile(r'<(title|textarea|script|style|option)\b', re.I)


def bolt_html(html):
    out, raw = [], None
    for part in _TAGS.split(html):
        if part.startswith('<'):
            if raw and part.lower().startswith('</' + raw): raw = None
            elif not raw:
                m = _RAW.match(part); raw = m.group(1).lower() if m else None
            out.append(part)
        elif raw or '⚡' not in part or (out and out[-1] == '<span class="vh">'): out.append(part)
        else: out.append(re.sub(r' ?⚡', lambda m: (' ' if m.group(0).startswith(' ') else '') + BOLT_SVG, part))
    return ''.join(out)


@app.after_request
def _bolt(resp):
    if resp.mimetype == 'text/html' and not resp.direct_passthrough:
        resp.set_data(bolt_html(resp.get_data(as_text=True)))
    return resp


@app.before_request
def _lang():
    g.lang, g.lang_set = I.detect()


@app.after_request
def _lang_cookie(resp):
    if g.get('lang_set'):
        resp.set_cookie(I.COOKIE, g.lang, max_age=I.COOKIE_AGE, samesite='Lax', secure=app.config['SESSION_COOKIE_SECURE'])
    return resp


@app.context_processor
def _lang_ctx(): return {'lang': I.lang()}


@app.context_processor
def _launch_ctx():
    """Одно состояние «студия ещё не запущена» для всех страниц: шапка, главная, цены, пополнение, студия, вход."""
    try: r = ready_now()
    except Exception: r = {}  # страница ошибки 500 не должна падать из-за базы
    on = any(r.values())
    return {'ready': r, 'launching': not on, 'selling': selling_now(r), 'LAUNCH_HINT': os.environ.get('LAUNCH_HINT_RU', '').strip() if I.lang() == 'ru' else LAUNCH_HINT, 'can_mail': can_mail(),
            'previews_ok': previews_ok()}


@app.before_request
def _csrf():
    if request.endpoint == 'mono_webhook': return
    if request.method == 'POST' and request.form.get('csrf') != session.get('csrf'): abort(400)


def change_balance(con, uid, delta, reason, ref=''):
    """Атомарно меняет баланс; при списании проверяет, что хватает. Владелец не платит."""
    u = con.execute('SELECT role, balance FROM users WHERE id=?', (uid,)).fetchone()
    if u['role'] == 'owner': return True
    if delta < 0 and u['balance'] + delta < 0: return False
    con.execute('UPDATE users SET balance=balance+? WHERE id=?', (delta, uid))
    con.execute('INSERT INTO ledger(user_id,delta,reason,ref,ts) VALUES(?,?,?,?,?)', (uid, delta, reason, ref, int(time.time())))
    return True


def has_paid(con, uid):
    return bool(con.execute("SELECT 1 FROM ledger WHERE user_id=? AND reason IN ('purchase','admin') AND delta>0 LIMIT 1", (uid,)).fetchone())


def kv_get(k, default=None):
    con = connect()
    try:
        r = con.execute('SELECT v FROM kv WHERE k=?', (k,)).fetchone(); return r['v'] if r else default
    finally: con.close()


def kv_set(k, v):
    with _lock:
        con = connect(); con.execute('INSERT OR REPLACE INTO kv VALUES(?,?)', (k, str(v))); con.commit(); con.close()


def notify(text):
    """Сообщение владельцу в Telegram. -> True, если дошло."""
    tok, chat = os.environ.get('TG_BOT_TOKEN'), os.environ.get('TG_OWNER_CHAT')
    if not (tok and chat): log.info('notify (no TG): %s', text); return False
    try:
        r = requests.post(f'https://api.telegram.org/bot{tok}/sendMessage', data={'chat_id': chat, 'text': text}, timeout=10)
        return r.ok
    except requests.RequestException: log.warning('notify failed'); return False


# ---------------- цены ----------------
def story_scenes(text): return max(3, min(6, math.ceil(len(text) / 90)))


def story_price(text, animate=False):
    con = connect()
    try:
        img = con.execute("SELECT price FROM models WHERE key='flux-dev'").fetchone()
        anim = con.execute('SELECT price, enabled FROM models WHERE key=?', (STORY_ANIM_MODEL,)).fetchone()
    finally: con.close()
    per = (img['price'] if img else 8) + ((anim['price'] if anim and anim['enabled'] else 60) if animate else 0)
    return tts_price(text) + STORY_FEE + story_scenes(text) * per


def tts_price(text): return max(2, math.ceil(len(text) / 20))
def sfx_price(sec): return 3 + math.ceil(float(sec or 5))
CLIP_FEE = 5
CLIP30 = tts_price('x' * 450) + CLIP_FEE  # ролик на 30 секунд: около 450 символов текста
ASPECT_SIZE = {'9:16': 'portrait_16_9', '1:1': 'square_hd', '16:9': 'landscape_16_9'}


def model(key, kind=None):
    m = db().execute('SELECT * FROM models WHERE key=? AND enabled=1', (key,)).fetchone()
    if not m or (kind and not m['kind'].startswith(kind)): abort(400)
    return m


def models_of(kind):
    return db().execute('SELECT * FROM models WHERE enabled=1 AND kind LIKE ? ORDER BY price', (kind + '%',)).fetchall()


# Одна цена «от» для каждой плитки: та же, что в студии, на главной и на странице пополнения.
UAH_PER_CREDIT = PACKS[1]['uah'] / PACKS[1]['credits']  # средний пакет
MIN_PACK_UAH = min(p['uah'] for p in PACKS)


def uah(n):
    """Сколько это примерно в гривнах (по среднему пакету)."""
    return max(1, round((n or 0) * UAH_PER_CREDIT))


def uah_txt(n):
    """«≈ 3 ₴», суммы до 2 ₴ с одной цифрой после запятой: «≈ 0,7 ₴», «≈ 1,4 ₴». Так же считает uahTxt в nk.js."""
    v = (n or 0) * UAH_PER_CREDIT
    return f'≈ {v:.1f} ₴'.replace('.', ',') if 0 < v < 2 else f'≈ {uah(n)} ₴'


def pack_info():
    """Пакеты с ценой за ⚡ и экономией относительно самого маленького."""
    base = PACKS[0]['uah'] / PACKS[0]['credits']
    out = []
    for p in PACKS:
        per = p['uah'] / p['credits']
        out.append(dict(p, per=f'{per:.2f}'.replace('.', ','), save=round((1 - per / base) * 100),
                        clips=p['credits'] // CLIP30, voices=p['credits'] // 10))
    return out


def _price(key, default):
    r = db().execute('SELECT price FROM models WHERE key=?', (key,)).fetchone()
    return r['price'] if r else default


def ready_now():
    """tool_ready() один раз на запрос (шапка, ряды услуг и страница спрашивают одно и то же)."""
    if 'ready' not in g: g.ready = tool_ready()
    return g.ready


def selling_now(ready=None):
    """Продаём пакеты ⚡, только когда хоть что-то работает и на сайте есть РНОКПП продавца."""
    return any((ready if ready is not None else ready_now()).values()) and bool(SELLER['tax_id'])


def tool_ready():
    """Какие инструменты сейчас работают (есть ключ провайдера)."""
    el, fal = bool(os.environ.get('ELEVENLABS_API_KEY')), bool(os.environ.get('FAL_KEY'))
    return {'clip': el, 'tts': el, 'sfx': el, 'story': el and fal, 'image': fal and bool(models_of('image')),
            'video&mode=t2v': fal and bool(models_of('video_t2v')), 'video&mode=i2v': fal and bool(models_of('video_i2v'))}


def tool_prices():
    """Минимальная цена каждого инструмента в ⚡ (None, если моделей нет)."""
    mn = lambda kind: min((m['price'] for m in models_of(kind)), default=None)
    return {'clip': CLIP_FEE + tts_price(''), 'story': STORY_FEE + tts_price('') + 3 * _price('flux-dev', 8),
            'tts': tts_price(''), 'sfx': sfx_price(1), 'image': mn('image'),
            'video&mode=t2v': mn('video_t2v'), 'video&mode=i2v': mn('video_i2v')}


# цена зависит от длины текста или выбранной модели
VARIES = ('clip', 'story', 'tts', 'sfx', 'image')
# у каждой услуги своя понятная ошибка, когда провайдер недоступен
_TRY = ' ⚡ не списаны. Попробуйте ещё раз через 10 минут.'  # ссылку «Написать нам» студия ставит рядом сама
DOWN = {'tts': 'Озвучка временно недоступна.' + _TRY, 'sfx': 'Звуки временно недоступны.' + _TRY,
        'clip': 'Готовые ролики временно недоступны.' + _TRY, 'story': 'Мультики временно недоступны.' + _TRY,
        'image': 'Картинки временно недоступны.' + _TRY, 'video': 'Видео временно недоступно.' + _TRY}
DOWN.update(video_t2v=DOWN['video'], video_i2v=DOWN['video'])
# провайдер отказал уже после списания: ⚡ вернулись
DOWN_LATE = {k: v.replace(' ⚡ не списаны.', ' ⚡ вернулись на баланс.') for k, v in DOWN.items()}
# примеры звуков: подпись (рус. и укр.) → описание для модели на английском
SFX_EXAMPLES = {
    'Дождь за окном': 'rain hitting a window, calm, night', 'Шаги по снегу': 'footsteps on fresh snow, slow',
    'Хлопок двери': 'wooden door slams shut', 'Аплодисменты': 'small crowd applause, cheering',
    'Лай собаки': 'a dog barks twice in a yard',
}
_SFX_MAP = {k.lower(): v for k, v in SFX_EXAMPLES.items()} | {I.UK[k].lower(): v for k, v in SFX_EXAMPLES.items() if k in I.UK}


def sfx_prompt(text):
    return _SFX_MAP.get(text.strip(' .!').lower(), text)


def safe_next(nxt, default):
    nxt = nxt or ''
    return nxt if nxt.startswith('/') and not nxt.startswith('//') and '\\' not in nxt else default


_voice_cache = {'t': 0, 'v': {}}
VOICES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'voices')


def static_preview(vid):
    """Запасное превью голоса из static/voices/<id>.mp3: слышно голоса и без ключа ElevenLabs."""
    return f'/static/voices/{vid}.mp3' if os.path.exists(os.path.join(VOICES_DIR, f'{vid}.mp3')) else None


def previews_ok():
    """Есть ли что послушать: превью ElevenLabs (нужен ключ) или свои mp3 в static/voices."""
    return bool(os.environ.get('ELEVENLABS_API_KEY')) or any(static_preview(v[0]) for v in VOICES)


def voice_previews():
    if time.time() - _voice_cache['t'] > 3600 and os.environ.get('ELEVENLABS_API_KEY', 'fake') != 'fake':
        try:
            r = requests.get(f'{P.EL}/v1/voices', headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY']}, timeout=15)
            _voice_cache['v'] = {v['voice_id']: v.get('preview_url') for v in r.json().get('voices', [])}
            _voice_cache['t'] = time.time()
        except Exception: log.warning('voices fetch failed')
    return _voice_cache['v']


def el_capacity_ok():
    """Не продаём озвучку, если у нас кончаются кредиты ElevenLabs (кэш 10 мин)."""
    c = kv_get('el_left_cache'); t = float(kv_get('el_left_t', '0'))
    if c is None or time.time() - t > 600:
        try:
            u = P.el_usage(); left = (u['limit'] or 0) - (u['used'] or 0)
            kv_set('el_left_cache', left); kv_set('el_left_t', time.time()); c = left
            if left < EL_RESERVE * 2 and kv_get('el_low_notified') != time.strftime('%Y-%m-%d'):
                kv_set('el_low_notified', time.strftime('%Y-%m-%d'))
                notify(f'⚠️ Нейрокадр: у ElevenLabs осталось {left} кредитов. При {EL_RESERVE} озвучка на сайте отключится.')
        except Exception:
            return True  # нет связи — не блокируем, ошибку покажет сама генерация
    return int(c) > EL_RESERVE


# ---------------- письмо о запуске ----------------
def can_mail(): return bool(os.environ.get('SMTP_HOST') and os.environ.get('SMTP_FROM'))


def send_mail(to, subject, body):
    import smtplib
    from email.message import EmailMessage
    msg = EmailMessage(); msg['From'] = os.environ['SMTP_FROM']; msg['To'] = to; msg['Subject'] = subject; msg.set_content(body)
    with smtplib.SMTP(os.environ['SMTP_HOST'], int(os.environ.get('SMTP_PORT', '587')), timeout=30) as s:
        s.starttls()
        if os.environ.get('SMTP_USER'): s.login(os.environ['SMTP_USER'], os.environ.get('SMTP_PASS', ''))
        s.send_message(msg)


LAUNCH_MAIL = ('Нейрокадр запрацював', 'Вітаємо! Студія Нейрокадр запрацювала. Ваші подарункові ⚡ на балансі, '
               'можна робити перший ролик: {url}/studio\n\nЯкщо лист прийшов випадково, просто проігноруйте його.')


def launch_watch():
    """Один раз, когда студия заработала: письмо всем, кто зарегистрировался до запуска (обещание на сайте)."""
    while True:
        try:
            live = bool(os.environ.get('ELEVENLABS_API_KEY') or os.environ.get('FAL_KEY'))
            if not live and kv_get('prelaunch_seen') is None: kv_set('prelaunch_seen', int(time.time()))
            # пишем только если сайт правда работал в режиме «скоро» (иначе обещания не было)
            if live and can_mail() and kv_get('prelaunch_seen') and kv_get('launch_mailed') is None:
                kv_set('launch_mailed', int(time.time()))
                con = connect(); emails = [r[0] for r in con.execute("SELECT email FROM users WHERE role!='owner'")]; con.close()
                sent = 0
                for em in emails:
                    try: send_mail(em, LAUNCH_MAIL[0], LAUNCH_MAIL[1].format(url=BASE_URL)); sent += 1
                    except Exception: log.warning('launch mail to %s failed', em)
                notify(f'🚀 Нейрокадр: письмо о запуске отправлено {sent} из {len(emails)} пользователей.')
        except Exception: log.exception('launch watch')
        time.sleep(600)


# ---------------- очередь задач ----------------
Q = queue.Queue()


def save_upload(fs):
    from PIL import Image, ImageOps
    if not fs or not fs.filename: return None
    try:
        im = ImageOps.exif_transpose(Image.open(fs.stream)).convert('RGB')
    except Exception: raise P.ProviderError('Не получилось открыть картинку. Нужен JPG, PNG или WEBP.')
    im.thumbnail((2048, 2048)); name = f'{uuid.uuid4().hex}.jpg'; im.save(os.path.join(UPLOADS, name), quality=90)
    return name


def data_uri(path):
    with open(path, 'rb') as f: return 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode()


def fill(payload, **kw):
    s = json.dumps(json.loads(payload), ensure_ascii=False)
    for k, v in kw.items(): s = s.replace('{' + k + '}', json.dumps(str(v), ensure_ascii=False)[1:-1])
    return json.loads(s)


def run_job(job_id):
    con = connect(); j = con.execute('SELECT * FROM jobs WHERE id=?', (job_id,)).fetchone(); p = json.loads(j['params'])
    con.execute("UPDATE jobs SET status='running' WHERE id=?", (job_id,)); con.commit(); con.close()
    out = None; mime = None
    try:
        if j['kind'] == 'tts':
            mp3, _ = P.tts(p['text'], p['voice'], TTS_MODELS[p['model']][0])
            out = os.path.join(FILES, f'{job_id}.mp3'); open(out, 'wb').write(mp3); mime = 'audio/mpeg'
        elif j['kind'] == 'sfx':
            out = os.path.join(FILES, f'{job_id}.mp3'); open(out, 'wb').write(P.sound_effect(p['prompt'], p['seconds'])); mime = 'audio/mpeg'
        elif j['kind'] in ('image', 'video_t2v', 'video_i2v'):
            con = connect(); m = con.execute('SELECT * FROM models WHERE key=?', (p['model'],)).fetchone(); con.close()
            img = data_uri(os.path.join(UPLOADS, p['image'])) if p.get('image') else ''
            payload = fill(m['payload'], prompt=p.get('prompt', ''), aspect=p.get('aspect', '9:16'),
                           image_size=ASPECT_SIZE.get(p.get('aspect', '9:16'), 'portrait_16_9'), image_url=img)
            res = P.fal_poll(P.fal_submit(m['endpoint'], payload), m['endpoint'])
            url = P.first_media_url(res); ext = 'mp4' if j['kind'].startswith('video') else 'jpg'
            out = P.download(url, os.path.join(FILES, f'{job_id}.{ext}')); mime = 'video/mp4' if ext == 'mp4' else 'image/jpeg'
        elif j['kind'] == 'clip':
            mp3, words = P.tts(p['text'], p['voice'], TTS_MODELS['quality'][0])
            a = os.path.join(FILES, f'{job_id}_voice.mp3'); open(a, 'wb').write(mp3)
            w, h = R.SIZES[p['aspect']]
            ass = os.path.join(FILES, f'{job_id}.ass'); open(ass, 'w').write(R.make_ass(words, w, h, p['style'], p.get('watermark', '')))
            bg = os.path.join(UPLOADS, p['image']) if p.get('image') else None
            if p.get('bg_prompt'):
                con = connect(); m = con.execute("SELECT * FROM models WHERE key='flux-schnell'").fetchone(); con.close()
                res = P.fal_poll(P.fal_submit(m['endpoint'], fill(m['payload'], prompt=p['bg_prompt'],
                                 image_size=ASPECT_SIZE[p['aspect']])), m['endpoint'])
                bg = P.download(P.first_media_url(res), os.path.join(FILES, f'{job_id}_bg.jpg'))
            out = os.path.join(FILES, f'{job_id}.mp4')
            R.assemble(out, a, ass, p['aspect'], bg_image=bg, gradient=p.get('gradient', 'night'), duration=R.media_duration(a) + 0.6)
            for x in (a, ass): os.path.exists(x) and os.remove(x)
            mime = 'video/mp4'
        elif j['kind'] == 'story':
            out, mime = run_story(job_id, p), 'video/mp4'
        with _lock:
            con = connect(); con.execute("UPDATE jobs SET status='done', file=?, mime=?, finished=? WHERE id=?",
                                         (os.path.basename(out), mime, int(time.time()), job_id)); con.commit(); con.close()
    except Exception as e:  # noqa: BLE001 — любую ошибку показываем понятно и возвращаем ⚡
        msg = str(e) if isinstance(e, P.ProviderError) else 'Что-то сломалось на нашей стороне. ⚡ уже вернулись на баланс.'
        if msg in (P.EL_DOWN, P.FAL_DOWN): msg = DOWN_LATE.get(j['kind'], msg)
        log.exception('job %s failed', job_id)
        with _lock:
            con = connect(); con.execute("UPDATE jobs SET status='failed', error=?, finished=? WHERE id=?", (msg, int(time.time()), job_id))
            if j['cost']: change_balance(con, j['user_id'], j['cost'], 'refund', job_id)
            con.commit(); con.close()


def scene_prompts(chunks, style):
    """Описания кадров на английском с одним и тем же героем. Без LLM — запасной вариант из текста сцен."""
    sys = ('You turn a short Ukrainian or Russian story into image prompts for consecutive frames of one animated video. '
           'First invent ONE concise English description of the main character(s) (look, clothes, colours) and reuse it verbatim in every frame. '
           'Return ONLY a JSON array of strings, one per scene, each 25-45 words: who, what they do, where, camera framing. '
           'No text, letters or captions in the images. Keep it family-friendly.')
    try:
        raw = P.llm('Scenes:\n' + '\n'.join(f'{i + 1}. {c}' for i, c in enumerate(chunks)), sys)
        arr = json.loads(raw[raw.index('['):raw.rindex(']') + 1])
        if isinstance(arr, list) and len(arr) == len(chunks): return [f'{x}. Style: {style}. No text.' for x in arr]
    except Exception: log.warning('story llm failed, fallback')
    return [f'{c}. Style: {style}. No text, no letters.' for c in chunks]


def run_story(job_id, p):
    tpl = STORY_TEMPLATES[p['template']]
    mp3, words = P.tts(p['text'], p['voice'], TTS_MODELS['quality'][0])
    a = os.path.join(FILES, f'{job_id}_voice.mp3'); open(a, 'wb').write(mp3)
    scenes = R.split_scenes(words, p['scenes'])
    chunks = [' '.join(w[0] for w in sc) for sc in scenes]
    prompts = scene_prompts(chunks, tpl[4])
    con = connect()
    img_m = con.execute("SELECT * FROM models WHERE key='flux-dev'").fetchone()
    anim_m = con.execute('SELECT * FROM models WHERE key=?', (STORY_ANIM_MODEL,)).fetchone(); con.close()
    visuals = []
    for i, pr in enumerate(prompts):
        res = P.fal_poll(P.fal_submit(img_m['endpoint'], fill(img_m['payload'], prompt=pr, image_size=ASPECT_SIZE[p['aspect']])), img_m['endpoint'])
        img = P.download(P.first_media_url(res), os.path.join(FILES, f'{job_id}_s{i}.jpg'))
        if p.get('animate'):
            res = P.fal_poll(P.fal_submit(anim_m['endpoint'], fill(anim_m['payload'], prompt='gentle natural motion, ' + pr[:300],
                                                                      image_url=data_uri(img), aspect=p['aspect'])), anim_m['endpoint'])
            img = P.download(P.first_media_url(res), os.path.join(FILES, f'{job_id}_s{i}.mp4'))
        visuals.append(img)
    end = R.media_duration(a) + 0.6
    starts = [0.0] + [sc[0][1] for sc in scenes[1:]] + [end]
    durs = [max(0.5, starts[i + 1] - starts[i]) for i in range(len(scenes))]
    w, h = R.SIZES[p['aspect']]
    ass = os.path.join(FILES, f'{job_id}.ass'); open(ass, 'w').write(R.make_ass(words, w, h, tpl[3], p.get('watermark', '')))
    out = os.path.join(FILES, f'{job_id}.mp4')
    R.assemble_scenes(out, a, ass, p['aspect'], visuals, durs)
    for x in [a, ass, *visuals]:
        if os.path.exists(x): os.remove(x)
    return out


def worker():
    while True:
        job_id = Q.get()
        try: run_job(job_id)
        except Exception: log.exception('worker')


def janitor():
    while True:
        cutoff = time.time() - KEEP_DAYS * 86400
        for d in (FILES, UPLOADS):
            for f in os.listdir(d):
                fp = os.path.join(d, f)
                if os.path.getmtime(fp) < cutoff: os.remove(fp)
        time.sleep(3600)


def start_workers():
    con = connect()  # задачи, прерванные перезапуском, — в ошибку с возвратом ⚡
    for j in con.execute("SELECT * FROM jobs WHERE status IN ('queued','running')").fetchall():
        con.execute("UPDATE jobs SET status='failed', error='Сервер перезапускался, и задача прервалась. ⚡ вернулись на баланс.' WHERE id=?", (j['id'],))
        if j['cost']: change_balance(con, j['user_id'], j['cost'], 'refund', j['id'])
    con.commit(); con.close()
    for _ in range(int(os.environ.get('WORKERS', '3'))): threading.Thread(target=worker, daemon=True).start()
    threading.Thread(target=janitor, daemon=True).start()
    threading.Thread(target=launch_watch, daemon=True).start()


def create_job(kind, title, params, cost):
    u = user(); con = db()
    active = con.execute("SELECT COUNT(*) FROM jobs WHERE user_id=? AND status IN ('queued','running')", (u['id'],)).fetchone()[0]
    if active >= MAX_ACTIVE and not is_owner(u): raise P.ProviderError('У вас уже идут две задачи. Дождитесь, пока одна закончится, и запускайте следующую.')
    job_id = uuid.uuid4().hex[:16]
    with _lock:
        if not change_balance(con, u['id'], -cost, 'job', job_id):
            con.rollback(); raise P.ProviderError(f'Не хватает ⚡: на это нужно {cost}. Пополните баланс, и всё получится.')
        con.execute('INSERT INTO jobs(id,user_id,kind,title,status,params,cost,created) VALUES(?,?,?,?,?,?,?,?)',
                    (job_id, u['id'], kind, title[:80], 'queued', json.dumps(params, ensure_ascii=False), 0 if is_owner(u) else cost, int(time.time())))
        con.commit()
    Q.put(job_id)
    return job_id


# ---------------- страницы ----------------
SAMPLES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'samples')


SAMPLES = [  # настоящие файлы из студии: (файл в static, подпись, постер)
    ('samples/fox.mp4', 'Мультик по шаблону: «Лисичка и море»', 'samples/fox.jpg'),
    ('voices/EDpEYNf6XIeKYRzYcx4I.mp3', 'Озвучка сказки: голос Мария', None),
    ('voices/txnCCHHGKmYIwrn7HfHQ.mp3', 'Озвучка рекламы: голос Александр', None),
]


def samples():
    """Примеры для лендинга и студии: только те файлы, что реально лежат в static."""
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static')
    return [{'src': f'/static/{f}', 'kind': 'video' if f.endswith('.mp4') else 'audio', 'title': I.t(title),
             'poster': f'/static/{poster}' if poster else None}
            for f, title, poster in SAMPLES if os.path.exists(os.path.join(base, f))]


@app.get('/')
def index(): return render_template('index.html', user=user(), packs=pack_info(), bonus=SIGNUP_BONUS, prices=tool_prices(), ready=tool_ready(),
                                    clip30=CLIP30, card_pay=PAY.enabled(), samples=samples(), mid_pack=PACKS[1], selling=selling_now())


def next_tool(nxt):
    """Какую услугу человек выбрал до регистрации: «/studio?tab=tts» → 'tts', «tab=video&mode=i2v» → 'video&mode=i2v'."""
    from urllib.parse import urlsplit, parse_qs
    u = urlsplit(nxt or '')
    if u.path != '/studio': return None
    q = parse_qs(u.query); tab = (q.get('tab') or [''])[0]
    if tab == 'video': tab = 'video&mode=' + ((q.get('mode') or ['t2v'])[0] if (q.get('mode') or [''])[0] in ('t2v', 'i2v') else 't2v')
    return tab if tab in tool_ready() else None


@app.route('/signup', methods=['GET', 'POST'])
def signup():
    nxt = safe_next(request.args.get('next'), url_for('studio', tab='clip'))
    if request.method == 'POST':
        email, pw = request.form.get('email', '').strip().lower(), request.form.get('password', '')
        errors = {}
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email): errors['email'] = 'Проверьте почту: нужен адрес вида name@gmail.com.'
        if len(pw) < 8: errors['password'] = 'Пароль нужен от 8 символов.'
        if not request.form.get('agree'): errors['agree'] = 'Поставьте галочку, что принимаете правила.'
        if errors:
            return render_template('auth.html', mode='signup', user=None, bonus=SIGNUP_BONUS, email=email, errors=errors, nxt=nxt,
                                   next_tool=next_tool(nxt)), 400
        role = 'owner' if OWNER_EMAIL and email == OWNER_EMAIL else 'user'
        con = db()
        try:
            with _lock:
                cur = con.execute('INSERT INTO users(email,pw,role,balance,created) VALUES(?,?,?,0,?)',
                                  (email, generate_password_hash(pw), role, int(time.time())))
                change_balance(con, cur.lastrowid, SIGNUP_BONUS, 'bonus'); con.commit()
        except sqlite3.IntegrityError:
            flash('Эта почта уже зарегистрирована. Войдите с ней.'); return redirect(url_for('login', next=nxt))
        session.clear(); session['uid'] = cur.lastrowid
        if role != 'owner':
            # точно говорим, на что хватит подарка: ролик до 30 секунд с маленькой надписью «Нейрокадр»
            if any(tool_ready().values()): flash(f'Добро пожаловать! На балансе {SIGNUP_BONUS} ⚡, этого хватит на ролик до 30 секунд (с маленькой надписью «Нейрокадр» в углу).', 'gift')
            # студия ещё не работает: не обещаем ролик сегодня, говорим, что ⚡ подождут запуска
            elif can_mail(): flash(f'Добро пожаловать! {SIGNUP_BONUS} ⚡ уже на балансе и подождут запуска студии. Их хватит на ролик до 30 секунд. Напишем на почту, как только всё заработает.', 'gift')
            else: flash(f'Добро пожаловать! {SIGNUP_BONUS} ⚡ уже на балансе и подождут запуска студии. Их хватит на ролик до 30 секунд.', 'gift')
        return remember_device(redirect(nxt))
    return render_template('auth.html', mode='signup', user=None, bonus=SIGNUP_BONUS, email='', errors={}, nxt=nxt, next_tool=next_tool(nxt))


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        u = db().execute('SELECT * FROM users WHERE email=?', (request.form['email'].strip().lower(),)).fetchone()
        if u and check_password_hash(u['pw'], request.form['password']):
            session.clear(); session['uid'] = u['id']
            return remember_device(redirect(safe_next(request.args.get('next'), url_for('studio'))))
        flash('Неправильная почта или пароль. Проверьте и попробуйте ещё раз.')
    return render_template('auth.html', mode='login', user=None, bonus=SIGNUP_BONUS, email=request.form.get('email', '').strip(),
                           errors={}, nxt=safe_next(request.args.get('next'), ''), next_tool=next_tool(request.args.get('next')))


@app.post('/logout')
def logout(): session.clear(); return redirect(url_for('index'))


@app.get('/studio')
@login_required
def studio():
    tab = request.args.get('tab', 'home')  # без вкладки: плитки инструментов
    prev = voice_previews()
    voices = [{'id': v[0], 'name': I.t(v[1]), 'desc': I.t(v[2]), 'fem': v[2].startswith('женский'), 'en': v[1].isascii(),
               'preview': prev.get(v[0]) or static_preview(v[0])} for v in VOICES]
    prefill, launch_err, start = {}, None, 1
    draft = kv_pop(f"draft:{user()['id']}")
    if draft and draft.get('tab') == tab:  # запуск не удался: возвращаем всё, что человек ввёл, и показываем ошибку у кнопки
        prefill, launch_err = draft.get('form') or {}, draft.get('err')
        prefill['photo_again'] = draft.get('photo')
        start = 3 if prefill.get('bg') == 'upload' else 4
    src = request.args.get('from')
    if src:  # «Попробовать ещё раз» и «Сделать ещё»: возвращаем то, что человек уже писал
        j = db().execute('SELECT kind, params FROM jobs WHERE id=? AND user_id=?', (src, user()['id'])).fetchone()
        if j:
            p = json.loads(j['params'] or '{}')
            prefill = {k: p[k] for k in ('text', 'prompt', 'voice', 'style', 'aspect', 'model', 'template', 'gradient', 'bg_prompt', 'seconds')
                       if p.get(k) not in (None, '')}
            if j['kind'] == 'sfx' and p.get('label'): prefill['prompt'] = p['label']
    return render_template('studio.html', user=user(), tab=tab, voices=voices, tts_models=TTS_MODELS, prefill=prefill,
                           launch_err=launch_err, start=start, story_min=tool_prices()['story'], paid=has_paid(db(), user()['id']),
                           prices=tool_prices(), ready=tool_ready(), varies=VARIES, min_pack=MIN_PACK_UAH,
                           images=models_of('image'), t2v=models_of('video_t2v'), i2v=models_of('video_i2v'),
                           gradients=list(R.GRADIENTS), styles=list(R.STYLES), clip_fee=CLIP_FEE,
                           story_templates=STORY_TEMPLATES, story_fee=STORY_FEE,
                           story_img=(db().execute("SELECT price FROM models WHERE key='flux-dev'").fetchone() or {'price': 8})['price'],
                           story_anim=(db().execute('SELECT price FROM models WHERE key=?', (STORY_ANIM_MODEL,)).fetchone() or {'price': 60})['price'],
                           fal_ready=bool(os.environ.get('FAL_KEY')), el_ready=bool(os.environ.get('ELEVENLABS_API_KEY')))


def _text(name, maxlen):
    t = re.sub(r'\s+', ' ', request.form.get(name, '')).strip()
    if not t: raise P.ProviderError('Поле с текстом пустое. Напишите хотя бы пару слов.')
    if len(t) > maxlen: raise P.ProviderError(f'Текст слишком длинный. Влезает до {maxlen} символов, сократите немного.')
    return t


@app.post('/studio/<kind>')
@login_required
def submit(kind):
    f = request.form
    try:
        # ключа нет: на странице уже висит «скоро заработает», второе сообщение не нужно
        if kind in ('tts', 'sfx', 'clip', 'story') and not os.environ.get('ELEVENLABS_API_KEY'): raise P.ProviderError('')
        if kind in ('image', 'video', 'story') and not os.environ.get('FAL_KEY'): raise P.ProviderError('')
        if kind == 'tts':
            text = _text('text', 3000); voice = f.get('voice'); mdl = f.get('model', 'quality')
            if voice not in VOICE_IDS or mdl not in TTS_MODELS: abort(400)
            if not el_capacity_ok(): raise P.ProviderError(DOWN['tts'])
            jid = create_job('tts', text, {'text': text, 'voice': voice, 'model': mdl}, tts_price(text))
        elif kind == 'sfx':
            prompt = _text('prompt', 300); sec = min(10, max(1, int(f.get('seconds', 5))))
            if not el_capacity_ok(): raise P.ProviderError(DOWN['sfx'])
            jid = create_job('sfx', prompt, {'prompt': sfx_prompt(prompt), 'label': prompt, 'seconds': sec}, sfx_price(sec))
        elif kind == 'clip':
            text = _text('text', 1200); voice = f.get('voice'); aspect = f.get('aspect', '9:16')
            if voice not in VOICE_IDS or aspect not in R.SIZES: abort(400)
            if not el_capacity_ok(): raise P.ProviderError(DOWN['clip'])
            bg = f.get('bg', 'gradient'); image = None; bg_prompt = ''
            cost = tts_price(text) + CLIP_FEE
            if bg == 'upload': image = save_upload(request.files.get('image')) or None
            if bg == 'ai':
                bg_prompt = _text('bg_prompt', 400); cost += model('flux-schnell')['price']
            u = user(); wm = '' if is_owner(u) or has_paid(db(), u['id']) else 'Нейрокадр'
            jid = create_job('clip', text, {'text': text, 'voice': voice, 'aspect': aspect, 'style': f.get('style', 'yellow'),
                                            'gradient': f.get('gradient', 'night'), 'image': image, 'bg_prompt': bg_prompt,
                                            'watermark': wm}, cost)
        elif kind == 'story':
            text = _text('text', 900); voice = f.get('voice'); aspect = f.get('aspect', '9:16'); tpl = f.get('template')
            if voice not in VOICE_IDS or aspect not in R.SIZES or tpl not in STORY_TEMPLATES: abort(400)
            if not el_capacity_ok(): raise P.ProviderError(DOWN['story'])
            animate = bool(f.get('animate'))
            u = user(); wm = '' if is_owner(u) or has_paid(db(), u['id']) else 'Нейрокадр'
            jid = create_job('story', text, {'text': text, 'voice': voice, 'aspect': aspect, 'template': tpl, 'animate': animate,
                                             'scenes': story_scenes(text), 'watermark': wm}, story_price(text, animate))
        elif kind == 'image':
            prompt = _text('prompt', 800); m = model(f.get('model'), 'image')
            jid = create_job('image', prompt, {'prompt': prompt, 'model': m['key'], 'aspect': f.get('aspect', '9:16')}, m['price'])
        elif kind == 'video':
            m = model(f.get('model'), 'video'); prompt = _text('prompt', 800)
            params = {'prompt': prompt, 'model': m['key'], 'aspect': f.get('aspect', '9:16')}
            if m['kind'] == 'video_i2v':
                params['image'] = save_upload(request.files.get('image'))
                if not params['image']: raise P.ProviderError('Загрузите фото, которое нужно оживить.')
            jid = create_job(m['kind'], prompt, params, m['price'])
        else: abort(404)
    except P.ProviderError as e:
        save_draft(kind, f, str(e))
        return redirect(url_for('studio', tab=kind, mode=(f.get('mode') if kind == 'video' else None) or None))
    return redirect(url_for('job_page', job_id=jid))


DRAFT_FIELDS = ('text', 'prompt', 'voice', 'model', 'aspect', 'template', 'seconds', 'style', 'gradient', 'bg', 'bg_prompt', 'motion', 'mode')


def save_draft(kind, f, err):
    """Запуск не удался: сохраняем введённое на сервере (в cookie длинный текст не влезет)."""
    form = {k: f.get(k)[:3000] for k in DRAFT_FIELDS if f.get(k)}
    # файл браузер второй раз не отправит: просим выбрать фото заново
    photo = bool(err) and ((kind == 'video' and 'i2v' in form.get('model', '')) or (kind == 'clip' and form.get('bg') == 'upload'))
    kv_set(f"draft:{user()['id']}", json.dumps({'tab': kind, 'form': form, 'err': err or None, 'photo': photo}, ensure_ascii=False))


def kv_pop(k):
    v = kv_get(k)
    if v is None: return None
    with _lock:
        con = connect(); con.execute('DELETE FROM kv WHERE k=?', (k,)); con.commit(); con.close()
    try: return json.loads(v)
    except ValueError: return None


def my_job(job_id):
    j = db().execute('SELECT * FROM jobs WHERE id=?', (job_id,)).fetchone(); u = user()
    if not j or (j['user_id'] != u['id'] and not is_owner(u)): abort(404)
    return j


@app.get('/job/<job_id>')
@login_required
def job_page(job_id): return render_template('job.html', user=user(), j=my_job(job_id), refunded=job_refunded(job_id))


def job_refunded(job_id):
    """⚡ за эту задачу правда вернулись на баланс (есть строка возврата в истории)."""
    return bool(db().execute("SELECT 1 FROM ledger WHERE reason='refund' AND ref=?", (job_id,)).fetchone())


@app.get('/job/<job_id>/status')
@login_required
def job_status(job_id):
    j = my_job(job_id); return jsonify(status=j['status'], error=j['error'])


@app.get('/file/<job_id>')
@login_required
def job_file(job_id):
    j = my_job(job_id)
    if j['status'] != 'done' or not j['file'] or not os.path.exists(os.path.join(FILES, j['file'])): abort(404)
    return send_file(os.path.join(FILES, j['file']), mimetype=j['mime'], as_attachment=bool(request.args.get('dl')),
                     download_name=f"neurokadr_{j['file']}")


@app.get('/history')
@login_required
def history():
    kind = request.args.get('kind', '')
    if kind not in HISTORY_KINDS: kind = ''
    q, a = 'SELECT * FROM jobs WHERE user_id=?', [user()['id']]
    if kind: q += ' AND kind LIKE ?'; a.append(kind + '%')
    jobs = db().execute(q + ' ORDER BY created DESC LIMIT 60', a).fetchall()
    has_any = bool(jobs) or bool(db().execute('SELECT 1 FROM jobs WHERE user_id=? LIMIT 1', (user()['id'],)).fetchone())
    return render_template('history.html', user=user(), jobs=jobs, keep=KEEP_DAYS, kind=kind, kinds=HISTORY_KINDS, has_any=has_any)


# фильтры «Моих файлов» называются так же, как услуги в студии
HISTORY_KINDS = {'clip': 'Готовый ролик', 'story': 'Мультик из истории', 'tts': 'Озвучка', 'sfx': 'Звуки', 'image': 'Картинка',
                 'video_t2v': 'Видео из текста', 'video_i2v': 'Оживить фото'}


@app.route('/topup', methods=['GET', 'POST'])
@login_required
def topup():
    u = user()
    back = safe_next(request.values.get('back'), '')
    selling = selling_now()  # студия ещё не работает или нет РНОКПП: пакеты не продаём, чтобы не брать деньги за то, что нельзя сделать
    if request.method == 'POST':
        session['pay_back'] = back
        pack = next((p for p in PACKS if p['id'] == request.form.get('pack')), None)
        if not pack: abort(400)
        if not selling:
            flash('Студия ещё не работает. Оплату откроем вместе с запуском.'); return redirect(url_for('topup'))
        con = db(); since = int(time.time()) - 3 * 86400
        old = con.execute("SELECT * FROM payments WHERE user_id=? AND status='requested' AND ts>? ORDER BY ts DESC LIMIT 1",
                          (u['id'], since)).fetchone()
        if old and not PAY.enabled():  # одна открытая заявка: другой пакет просто меняет её
            con.execute('UPDATE payments SET pack=?, rub=?, credits=?, ts=? WHERE id=?',
                        (pack['id'], pack['uah'], pack['credits'], int(time.time()), old['id'])); con.commit(); pid = old['id']
        else:
            # колонка в базе исторически называется rub, теперь в ней гривны
            pid = con.execute('INSERT INTO payments(user_id,pack,rub,credits,status,ts) VALUES(?,?,?,?,?,?)',
                              (u['id'], pack['id'], pack['uah'], pack['credits'], 'requested', int(time.time()))).lastrowid; con.commit()
        if PAY.enabled():
            try:
                inv, page = PAY.create_invoice(pack['uah'], f'nk-{pid}', f"Нейрокадр: {pack['credits']} ⚡",
                                               f'{BASE_URL}/pay/return/{pid}', f'{BASE_URL}/pay/mono')
                con.execute("UPDATE payments SET invoice=?, status='created' WHERE id=?", (inv, pid)); con.commit()
                return redirect(page)
            except Exception:
                log.exception('mono invoice')
                flash('Оплата картой сейчас недоступна. Заказ сохранили, ниже написано, как оплатить по-другому.')
        if not old or old['id'] != pid or old['pack'] != pack['id']:
            notify(f"💰 Нейрокадр: заказ NK-{pid}, {u['email']} хочет купить {pack['credits']}⚡ за {pack['uah']} ₴. Начислить: {BASE_URL}/admin")
        return render_template('pay_pending.html', user=u, pack=pack, contact=PAY_CONTACT, back=back, order=f'NK-{pid}', pid=pid)
    pending = db().execute("SELECT * FROM payments WHERE user_id=? AND status IN ('requested','claimed') AND ts>? ORDER BY ts DESC LIMIT 1",
                           (u['id'], int(time.time()) - 3 * 86400)).fetchone()
    # колонка в базе исторически называется rub; в шаблон отдаём понятное имя uah (там гривны).
    # claimed: человек нажал «Я оплатил(а)», ждём проверки, второй раз кнопку не показываем
    if pending: pending = dict(id=pending['id'], credits=pending['credits'], uah=pending['rub'], claimed=pending['status'] == 'claimed')
    ledger = db().execute('SELECT l.*, j.kind FROM ledger l LEFT JOIN jobs j ON j.id=l.ref WHERE l.user_id=? ORDER BY l.ts DESC, l.id DESC LIMIT 15',
                          (u['id'],)).fetchall()
    sel = request.args.get('pack') if request.args.get('pack') in {p['id'] for p in PACKS} else ''
    return render_template('topup.html', user=u, packs=pack_info(), card_pay=PAY.enabled(), back=back, pending=pending,
                           prices=tool_prices(), contact=PAY_CONTACT, ledger=ledger, sel=sel, clip30=CLIP30,
                           paid=has_paid(db(), u['id']), mid_pack=PACKS[1], selling=selling)


@app.get('/prices')
def prices_page():
    """Цены для всех, без регистрации: пакеты в гривнах и что сколько стоит."""
    return render_template('prices.html', user=user(), packs=pack_info(), prices=tool_prices(), ready=tool_ready(), clip30=CLIP30,
                           card_pay=PAY.enabled(), selling=selling_now(), bonus=SIGNUP_BONUS)


def my_pending(pid):
    p = db().execute("SELECT * FROM payments WHERE id=? AND user_id=? AND status IN ('requested','claimed')", (pid, user()['id'])).fetchone()
    if not p: abort(404)
    return p


@app.get('/topup/order/<int:pid>')
@login_required
def topup_order(pid):
    """Открытая заявка: реквизиты для оплаты можно открыть снова в любой момент."""
    p = my_pending(pid)
    pack = next((x for x in PACKS if x['id'] == p['pack']), {'credits': p['credits'], 'uah': p['rub']})
    return render_template('pay_pending.html', user=user(), pack=pack, contact=PAY_CONTACT, back='', order=f'NK-{pid}', pid=pid,
                           claimed=p['status'] == 'claimed')


@app.post('/topup/paid')
@login_required
def topup_paid():
    """«Я оплатил(а)»: владелец сразу получает сообщение и проверяет поступление."""
    p = my_pending(int(request.form.get('pid') or 0))
    if p['status'] == 'requested':  # владельцу пишем один раз на заказ, повторные нажатия не шлют уведомлений
        db().execute("UPDATE payments SET status='claimed' WHERE id=?", (p['id'],)); db().commit()
        notify(f"💸 Нейрокадр: {user()['email']} пишет, что оплатил заказ NK-{p['id']}: {p['credits']}⚡ за {p['rub']} ₴. Начислить: {BASE_URL}/admin")
    flash('Спасибо! Проверим оплату и начислим ⚡ в течение часа в рабочее время.', 'ok')
    return redirect(url_for('topup'))


@app.post('/topup/cancel')
@login_required
def topup_cancel():
    db().execute("UPDATE payments SET status='cancelled' WHERE user_id=? AND status IN ('requested','claimed')", (user()['id'],)); db().commit()
    flash('Заявку отменили. Можно выбрать другой пакет.')
    return redirect(url_for('topup'))


def credit_payment(invoice_id, status):
    """Начисляет ⚡ один раз за успешную оплату (вебхук может прийти несколько раз и не по порядку)."""
    with _lock:
        con = connect()
        try:
            p = con.execute('SELECT * FROM payments WHERE invoice=?', (invoice_id,)).fetchone()
            if not p or p['status'] == 'paid': return p
            if status == 'success':
                change_balance(con, p['user_id'], p['credits'], 'purchase', f"NK-{p['id']} · {p['rub']} ₴")
                con.execute("UPDATE payments SET status='paid' WHERE id=?", (p['id'],)); con.commit()
                em = con.execute('SELECT email FROM users WHERE id=?', (p['user_id'],)).fetchone()['email']
                notify(f"✅ Оплата {p['rub']} ₴ от {em}: начислено {p['credits']}⚡")
            elif status in ('failure', 'expired', 'reversed'):
                con.execute('UPDATE payments SET status=? WHERE id=?', (status, p['id'])); con.commit()
            return con.execute('SELECT * FROM payments WHERE id=?', (p['id'],)).fetchone()
        finally:
            con.close()


@app.post('/pay/mono')
def mono_webhook():
    body = request.get_data()
    if not PAY.enabled() or not PAY.verify(body, request.headers.get('X-Sign', '')): abort(403)
    d = json.loads(body or b'{}')
    credit_payment(d.get('invoiceId', ''), d.get('status', ''))
    return 'ok'


@app.get('/pay/return/<int:pid>')
@login_required
def pay_return(pid):
    p = db().execute('SELECT * FROM payments WHERE id=? AND user_id=?', (pid, user()['id'])).fetchone()
    if not p: abort(404)
    if p['status'] != 'paid' and p['invoice'] and PAY.enabled():
        try: credit_payment(p['invoice'], PAY.invoice_status(p['invoice']).get('status', ''))  # вебхук мог ещё не дойти
        except Exception: log.exception('mono status')
    p = db().execute('SELECT * FROM payments WHERE id=?', (pid,)).fetchone()
    if p['status'] == 'paid': flash(f"Оплата прошла: +{p['credits']} ⚡", 'ok')
    elif p['status'] in ('failure', 'expired', 'reversed'):  # карту отклонили или время вышло: так и говорим, не «обрабатывается»
        flash('Оплата не прошла, деньги не списаны. Попробуйте ещё раз или другой картой.'); return redirect(url_for('topup'))
    else: flash('Оплата ещё обрабатывается. ⚡ придут сами, как только банк подтвердит.')
    return redirect(safe_next(session.pop('pay_back', ''), url_for('studio')))


# ---------------- админка ----------------
@app.route('/admin', methods=['GET', 'POST'])
@login_required
@owner_required
def admin():
    con = db()
    if request.method == 'POST':
        act = request.form.get('act')
        if act == 'grant':
            t = con.execute('SELECT * FROM users WHERE email=?', (request.form['email'].strip().lower(),)).fetchone()
            n = int(request.form.get('credits', 0)); uah = int(request.form.get('uah') or request.form.get('rub') or 0)
            if not t or not n: flash('Нет такого пользователя или 0 ⚡')
            else:
                # номер заказа в истории баланса и в письме: покупатель сверит его со своей заявкой
                op = con.execute("SELECT id FROM payments WHERE user_id=? AND status IN ('requested','claimed') ORDER BY ts DESC LIMIT 1", (t['id'],)).fetchone() if uah else None
                order = f"NK-{op['id']}" if op else ''
                with _lock:
                    change_balance(con, t['id'], n, 'purchase' if uah else 'admin', (f'{order} · {uah} ₴' if order else f'{uah} ₴') if uah else 'admin')
                    if op: con.execute("UPDATE payments SET status='paid' WHERE id=?", (op['id'],))
                    con.commit()
                if can_mail():
                    what = f' за замовлення {order}' if order else ''
                    try: send_mail(t['email'], f'Нейрокадр: +{n} ⚡ на балансі', f'Вітаємо! Ми нарахували +{n} ⚡{what}. Баланс: {BASE_URL}/topup\n\nЯкщо щось не так, просто відповідайте на цей лист.')
                    except Exception: log.exception('grant mail')
                flash(f"Начислено {n}⚡ → {t['email']}")
        elif act == 'model':
            con.execute('UPDATE models SET price=?, enabled=?, endpoint=? WHERE key=?',
                        (int(request.form['price']), 1 if request.form.get('enabled') else 0, request.form['endpoint'].strip(), request.form['key']))
            con.commit(); flash('Модель сохранена')
        return redirect(url_for('admin'))
    day = int(time.time()) - 86400
    stats = {'users': con.execute('SELECT COUNT(*) FROM users').fetchone()[0],
             'jobs_day': con.execute('SELECT COUNT(*) FROM jobs WHERE created>?', (day,)).fetchone()[0],
             'failed_day': con.execute("SELECT COUNT(*) FROM jobs WHERE created>? AND status='failed'", (day,)).fetchone()[0],
             'revenue': con.execute("SELECT COALESCE(SUM(CAST(ref AS INTEGER)),0) FROM ledger WHERE reason='purchase'").fetchone()[0],
             'spent': -con.execute("SELECT COALESCE(SUM(delta),0) FROM ledger WHERE reason='job'").fetchone()[0]}
    try: el = P.el_usage()
    except Exception: el = None
    return render_template('admin.html', user=user(), stats=stats, el=el, fal=bool(os.environ.get('FAL_KEY')),
                           models=con.execute('SELECT * FROM models ORDER BY kind, price').fetchall(),
                           payments=con.execute("SELECT p.*, u.email FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.ts DESC LIMIT 20").fetchall(),
                           jobs=con.execute('SELECT j.*, u.email FROM jobs j JOIN users u ON u.id=j.user_id ORDER BY j.created DESC LIMIT 30').fetchall(),
                           messages=con.execute('SELECT * FROM messages ORDER BY ts DESC LIMIT 20').fetchall())


@app.get('/terms')
def terms(): return render_template('terms.html', user=user(), card_pay=PAY.enabled())


@app.get('/privacy')
def privacy(): return render_template('privacy.html', user=user(), card_pay=PAY.enabled())


_contact_ts = {}


@app.route('/contacts', methods=['GET', 'POST'])
def contacts():
    u = user(); sent = False
    if request.method == 'POST':
        email = request.form.get('email', '').strip()[:120]; msg = request.form.get('message', '').strip()[:2000]
        ip = request.headers.get('X-Forwarded-For', request.remote_addr or '').split(',')[0]
        if '@' not in email or not msg: flash('Введите почту и текст сообщения.'); return redirect(url_for('contacts'))
        if time.time() - _contact_ts.get(ip, 0) < 60: flash('Подождите минуту перед следующим сообщением.'); return redirect(url_for('contacts'))
        _contact_ts[ip] = time.time()
        name = request.form.get('name', '').strip()[:80]
        ok = notify(f"✉️ Нейрокадр, форма связи\nОт: {name} <{email}>\n\n{msg}")
        # сообщение всегда остаётся в базе и видно в админке, даже если Telegram не ответил
        db().execute('INSERT INTO messages(name,email,body,delivered,ts) VALUES(?,?,?,?,?)', (name, email, msg, int(ok), int(time.time())))
        db().commit()
        sent = True
    return render_template('contacts.html', user=u, sent=sent, card_pay=PAY.enabled())


@app.get('/health')
def health(): return 'ok'


# страницы ошибок: по-украински, с шапкой, меню и всеми услугами, а не английское «Not Found»
ERRORS = {400: ('Запрос не прошёл', 'Похоже, страница устарела. Обновите её и попробуйте ещё раз.'),
          404: ('Такой страницы нет', 'Возможно, ссылка устарела или в адресе опечатка. Всё нужное есть в студии.'),
          500: ('Что-то сломалось на нашей стороне', 'Мы уже знаем об ошибке. Попробуйте ещё раз через минуту.')}


def error_page(e):
    code = getattr(e, 'code', 500) or 500
    try: u = user()
    except Exception: u = None
    h, p = ERRORS.get(code, ERRORS[500])
    return render_template('error.html', user=u, code=code, heading=h, text=p), code


for _code in ERRORS: app.register_error_handler(_code, error_page)

if not SELLER['tax_id']:
    # ФОП без РНОКПП в подвале, оферте и на странице оплаты выглядит подозрительно: в бою переменная обязательна
    (log.error if BASE_URL.startswith('https') else log.warning)(
        'Не задан FOP_TAX_ID: на сайте не будет РНОКПП продавца. Задайте FOP_TAX_ID, FOP_IBAN, FOP_BANK и MONO_TOKEN в окружении.')

if os.environ.get('NK_FAKE_GEN') == '1':  # локальная проверка без ключей: задачи идут и заканчиваются предсказуемо
    import fakegen; fakegen.install(P)


if os.environ.get('NK_WORKERS', '1') == '1':
    start_workers()
