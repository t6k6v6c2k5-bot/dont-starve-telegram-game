"""Ответка — сервис автоответов: слово в комментарии Instagram → ответ + сообщение в Директ;
слово в Telegram-боте → ответ. MVP: лендинг, вход, подключение Instagram (Instagram Login) и
Telegram-бота (токен BotFather), автоматизации, статистика, тарифы (оплата — позже).

Env: SECRET_KEY, BASE_URL (https://…), OWNER_EMAIL (бесплатный безлимит), IG_APP_ID, IG_APP_SECRET,
IG_VERIFY_TOKEN, GRAPH_VER (v21.0), DB_PATH (/data/otvetka.db на Railway).
"""
import hashlib, hmac, json, logging, os, random, re, secrets, sqlite3, threading, time
from functools import wraps
from urllib.parse import urlencode
import requests
from flask import Flask, abort, g, redirect, render_template, request, session, url_for, flash
from werkzeug.security import check_password_hash, generate_password_hash

log = logging.getLogger('otvetka'); logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY') or secrets.token_hex(32)
app.config.update(SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_HTTPONLY=True,
                  SESSION_COOKIE_SECURE=os.environ.get('BASE_URL', '').startswith('https'))
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080').rstrip('/')
OWNER_EMAIL = os.environ.get('OWNER_EMAIL', '').lower()
IG_APP_ID, IG_APP_SECRET = os.environ.get('IG_APP_ID', ''), os.environ.get('IG_APP_SECRET', '')
IG_VERIFY_TOKEN = os.environ.get('IG_VERIFY_TOKEN', '')
FB_CONFIG_ID = os.environ.get('FB_CONFIG_ID', '')
GRAPH = f"https://graph.facebook.com/{os.environ.get('GRAPH_VER', 'v27.0')}"  # Instagram API with Unified login
DB_PATH = os.environ.get('DB_PATH') or ('/data/otvetka.db' if os.path.isdir('/data') else 'otvetka.db')
PLANS = {'free': {'name': 'Старт', 'price': 0, 'automations': 1, 'replies': 100},
         'pro': {'name': 'Про', 'price': 990, 'automations': 50, 'replies': 10000},
         'owner': {'name': 'Владелец', 'price': 0, 'automations': 10**6, 'replies': 10**9}}
_lock = threading.Lock()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, pw TEXT, plan TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS channels(id INTEGER PRIMARY KEY, user_id INTEGER, kind TEXT, ext_id TEXT, name TEXT,
  token TEXT, hook TEXT, created INTEGER, UNIQUE(kind, ext_id));
CREATE TABLE IF NOT EXISTS automations(id INTEGER PRIMARY KEY, user_id INTEGER, channel_id INTEGER, title TEXT,
  keywords TEXT, media_id TEXT, public_replies TEXT, dm_text TEXT, active INTEGER DEFAULT 1, created INTEGER);
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, automation_id INTEGER, user_id INTEGER, kind TEXT, who TEXT, ts INTEGER);
"""

def db():
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH, timeout=10); g.db.row_factory = sqlite3.Row; g.db.executescript(SCHEMA)
    return g.db

def raw_db():
    con = sqlite3.connect(DB_PATH, timeout=10); con.row_factory = sqlite3.Row; con.executescript(SCHEMA); return con

@app.teardown_appcontext
def _close(_):
    if 'db' in g: g.db.close()

def user():
    uid = session.get('uid')
    return db().execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone() if uid else None

def login_required(f):
    @wraps(f)
    def w(*a, **k):
        if not user(): return redirect(url_for('login', next=request.path))
        return f(*a, **k)
    return w

def csrf_token():
    if 'csrf' not in session: session['csrf'] = secrets.token_urlsafe(24)
    return session['csrf']
app.jinja_env.globals['csrf_token'] = csrf_token

@app.before_request
def _csrf():
    if request.method == 'POST' and request.endpoint not in ('ig_webhook', 'tg_webhook'):
        if request.form.get('csrf') != session.get('csrf'): abort(400)

def month_usage(uid):
    start = int(time.time()) - 30 * 86400
    return db().execute('SELECT COUNT(*) FROM events WHERE user_id=? AND ts>?', (uid, start)).fetchone()[0]

# ---------------- pages ----------------
@app.get('/')
def index(): return render_template('index.html', user=user(), plans=PLANS)

@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        email, pw = request.form['email'].strip().lower(), request.form['password']
        if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email) or len(pw) < 8:
            flash('Нужна почта и пароль от 8 символов'); return redirect(url_for('signup'))
        plan = 'owner' if OWNER_EMAIL and email == OWNER_EMAIL else 'free'
        try:
            cur = db().execute('INSERT INTO users(email,pw,plan,created) VALUES(?,?,?,?)', (email, generate_password_hash(pw), plan, int(time.time())))
            db().commit()
        except sqlite3.IntegrityError:
            flash('Такая почта уже зарегистрирована'); return redirect(url_for('login'))
        session.clear(); session['uid'] = cur.lastrowid
        return redirect(url_for('dashboard'))
    return render_template('auth.html', mode='signup', user=None)

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        u = db().execute('SELECT * FROM users WHERE email=?', (request.form['email'].strip().lower(),)).fetchone()
        if u and check_password_hash(u['pw'], request.form['password']):
            session.clear(); session['uid'] = u['id']
            nxt = request.args.get('next', '')
            return redirect(nxt if nxt.startswith('/') and not nxt.startswith('//') else url_for('dashboard'))
        flash('Неверная почта или пароль')
    return render_template('auth.html', mode='login', user=None)

@app.post('/logout')
def logout(): session.clear(); return redirect(url_for('index'))

@app.get('/app')
@login_required
def dashboard():
    u = user()
    chans = db().execute('SELECT * FROM channels WHERE user_id=? ORDER BY id', (u['id'],)).fetchall()
    autos = db().execute('''SELECT a.*, c.kind, c.name AS chan, (SELECT COUNT(*) FROM events e WHERE e.automation_id=a.id) AS hits
                            FROM automations a JOIN channels c ON c.id=a.channel_id WHERE a.user_id=? ORDER BY a.id DESC''', (u['id'],)).fetchall()
    return render_template('dashboard.html', user=u, plan=PLANS[u['plan']], chans=chans, autos=autos,
                           usage=month_usage(u['id']), ig_ready=bool(IG_APP_ID and FB_CONFIG_ID))

@app.route('/app/automation/new', methods=['GET', 'POST'])
@app.route('/app/automation/<int:aid>', methods=['GET', 'POST'])
@login_required
def automation(aid=None):
    u = user(); plan = PLANS[u['plan']]
    a = db().execute('SELECT * FROM automations WHERE id=? AND user_id=?', (aid, u['id'])).fetchone() if aid else None
    if aid and not a: abort(404)
    chans = db().execute('SELECT * FROM channels WHERE user_id=?', (u['id'],)).fetchall()
    if request.method == 'POST':
        ch = db().execute('SELECT * FROM channels WHERE id=? AND user_id=?', (request.form.get('channel_id'), u['id'])).fetchone()
        if not ch: abort(400)
        if not a and db().execute('SELECT COUNT(*) FROM automations WHERE user_id=?', (u['id'],)).fetchone()[0] >= plan['automations']:
            flash(f'На тарифе «{plan["name"]}» доступно автоматизаций: {plan["automations"]}'); return redirect(url_for('dashboard'))
        f = request.form
        vals = (f.get('title', '').strip()[:80] or 'Автоматизация', f.get('keywords', '').strip()[:300],
                f.get('media_id', '').strip()[:40], f.get('public_replies', '').strip()[:1000],
                f.get('dm_text', '').strip()[:1000], 1 if f.get('active') else 0)
        if not vals[1] or not vals[4]: flash('Укажи ключевые слова и текст ответа'); return redirect(request.path)
        if a:
            db().execute('UPDATE automations SET title=?,keywords=?,media_id=?,public_replies=?,dm_text=?,active=?,channel_id=? WHERE id=?', vals + (ch['id'], a['id']))
        else:
            db().execute('INSERT INTO automations(title,keywords,media_id,public_replies,dm_text,active,channel_id,user_id,created) VALUES(?,?,?,?,?,?,?,?,?)', vals + (ch['id'], u['id'], int(time.time())))
        db().commit(); flash('Сохранено'); return redirect(url_for('dashboard'))
    media = []
    if a or chans:
        ig = next((c for c in chans if c['kind'] == 'instagram'), None)
        if ig: media = ig_media(ig)
    return render_template('automation.html', user=u, a=a, chans=chans, media=media)

@app.post('/app/automation/<int:aid>/delete')
@login_required
def automation_delete(aid):
    db().execute('DELETE FROM automations WHERE id=? AND user_id=?', (aid, user()['id'])); db().commit()
    return redirect(url_for('dashboard'))

@app.post('/app/channel/<int:cid>/delete')
@login_required
def channel_delete(cid):
    u = user(); ch = db().execute('SELECT * FROM channels WHERE id=? AND user_id=?', (cid, u['id'])).fetchone()
    if ch and ch['kind'] == 'telegram':
        try: requests.post(f'https://api.telegram.org/bot{ch["token"]}/deleteWebhook', timeout=10)
        except requests.RequestException: pass
    db().execute('DELETE FROM automations WHERE channel_id=? AND user_id=?', (cid, u['id']))
    db().execute('DELETE FROM channels WHERE id=? AND user_id=?', (cid, u['id'])); db().commit()
    return redirect(url_for('dashboard'))

# ---------------- Instagram ----------------
@app.get('/connect/instagram')
@login_required
def ig_connect():
    if not (IG_APP_ID and FB_CONFIG_ID): flash('Instagram ещё не настроен владельцем сервиса'); return redirect(url_for('dashboard'))
    session['ig_state'] = secrets.token_urlsafe(16)
    # Unified login = Facebook Login for Business with a configuration (permissions live in the configuration)
    return redirect('https://www.facebook.com/dialog/oauth?' + urlencode({
        'client_id': IG_APP_ID, 'config_id': FB_CONFIG_ID, 'redirect_uri': BASE_URL + '/oauth/instagram',
        'response_type': 'code', 'override_default_response_type': 'true', 'state': session['ig_state']}))

@app.get('/oauth/instagram')
@login_required
def ig_callback():
    if request.args.get('state') != session.pop('ig_state', None) or 'code' not in request.args:
        flash('Не удалось подключить Instagram'); return redirect(url_for('dashboard'))
    r = requests.get(f'{GRAPH}/oauth/access_token', params={
        'client_id': IG_APP_ID, 'client_secret': IG_APP_SECRET, 'redirect_uri': BASE_URL + '/oauth/instagram',
        'code': request.args['code']}, timeout=20).json()
    token = r.get('access_token')
    if not token: log.error('ig token: %s', r); flash('Instagram отказал в доступе'); return redirect(url_for('dashboard'))
    # token is a Business Integration System User token: /me is the system user, list the shared IG accounts
    accs = requests.get(f'{GRAPH}/me/assigned_instagram_accounts', params={'fields': 'id,username', 'access_token': token},
                        timeout=20).json().get('data', [])
    if not accs:
        log.error('no assigned instagram accounts after login'); flash('Instagram-аккаунт не выдан приложению. Подключи ещё раз и отметь свой Instagram на шаге выбора доступа.')
        return redirect(url_for('dashboard'))
    u = user()
    for acc in accs:
        requests.post(f"{GRAPH}/{acc['id']}/subscribed_apps", params={'subscribed_fields': 'comments,messages', 'access_token': token}, timeout=20)
        db().execute('''INSERT INTO channels(user_id,kind,ext_id,name,token,created) VALUES(?,?,?,?,?,?)
                        ON CONFLICT(kind,ext_id) DO UPDATE SET user_id=excluded.user_id, token=excluded.token, name=excluded.name''',
                     (u['id'], 'instagram', str(acc['id']), '@' + acc.get('username', ''), token, int(time.time())))
    db().commit(); flash('Instagram подключён'); return redirect(url_for('dashboard'))

def ig_media(ch):
    try:
        r = requests.get(f"{GRAPH}/{ch['ext_id']}/media", params={'fields': 'id,caption,permalink,timestamp', 'limit': 25,
                                                      'access_token': ch['token']}, timeout=10).json()
        return r.get('data', [])
    except requests.RequestException:
        return []

def ig_post(token, path, payload):
    r = requests.post(f'{GRAPH}/{path}', json=payload, headers={'Authorization': f'Bearer {token}'}, timeout=20)
    if r.status_code >= 400: log.error('ig %s -> %s %s', path, r.status_code, r.text[:300])
    return r.status_code < 400

def matches(keywords, text):
    words = [k.strip().lower() for k in re.split(r'[,\n]', keywords or '') if k.strip()]
    t = (text or '').lower()
    return any(w in t for w in words)

def record(event_id, a, kind, who):
    with _lock:
        con = raw_db()
        try:
            con.execute('INSERT INTO events VALUES(?,?,?,?,?,?)', (event_id, a['id'], a['user_id'], kind, who, int(time.time()))); con.commit()
            return True
        except sqlite3.IntegrityError:
            return False
        finally:
            con.close()

def within_limit(con, user_id):
    u = con.execute('SELECT plan FROM users WHERE id=?', (user_id,)).fetchone()
    start = int(time.time()) - 30 * 86400
    used = con.execute('SELECT COUNT(*) FROM events WHERE user_id=? AND ts>?', (user_id, start)).fetchone()[0]
    return used < PLANS[u['plan'] if u else 'free']['replies']

@app.get('/webhook/instagram')
def ig_verify():
    if request.args.get('hub.mode') == 'subscribe' and IG_VERIFY_TOKEN and request.args.get('hub.verify_token') == IG_VERIFY_TOKEN:
        return request.args.get('hub.challenge', '')
    abort(403)

@app.post('/webhook/instagram')
def ig_webhook():
    raw = request.get_data()
    sig = 'sha256=' + hmac.new(IG_APP_SECRET.encode(), raw, hashlib.sha256).hexdigest()
    if not IG_APP_SECRET or not hmac.compare_digest(sig, request.headers.get('X-Hub-Signature-256', '')): abort(403)
    con = raw_db()
    try:
        for entry in json.loads(raw or b'{}').get('entry', []):
            ch = con.execute("SELECT * FROM channels WHERE kind='instagram' AND ext_id=?", (str(entry.get('id')),)).fetchone()
            if not ch: continue
            for c in entry.get('changes', []):
                if c.get('field') != 'comments': continue
                v = c.get('value', {}); cid = v.get('comment_id') or v.get('id'); frm = v.get('from') or {}
                if not cid or str(frm.get('id')) == ch['ext_id'] or v.get('parent_id'): continue
                media = (v.get('media') or {}).get('id', '')
                for a in con.execute('SELECT * FROM automations WHERE channel_id=? AND active=1', (ch['id'],)):
                    if a['media_id'] and a['media_id'] != media: continue
                    if not matches(a['keywords'], v.get('text')): continue
                    if not within_limit(con, a['user_id']) or not record(cid, a, 'ig_comment', frm.get('username', '')): break
                    ig_post(ch['token'], f"{ch['ext_id']}/messages", {'recipient': {'comment_id': cid}, 'message': {'text': a['dm_text']}})
                    replies = [x.strip() for x in (a['public_replies'] or '').split('\n') if x.strip()]
                    if replies: ig_post(ch['token'], f'{cid}/replies', {'message': random.choice(replies)})
                    break
            for m in entry.get('messaging', []):
                msg = m.get('message') or {}; sender = (m.get('sender') or {}).get('id')
                if not sender or sender == ch['ext_id'] or msg.get('is_echo') or not msg.get('mid'): continue
                for a in con.execute('SELECT * FROM automations WHERE channel_id=? AND active=1', (ch['id'],)):
                    if matches(a['keywords'], msg.get('text')) and within_limit(con, a['user_id']) and record(msg['mid'], a, 'ig_dm', sender):
                        ig_post(ch['token'], f"{ch['ext_id']}/messages", {'recipient': {'id': sender}, 'message': {'text': a['dm_text']}}); break
    finally:
        con.close()
    return 'ok'

# ---------------- Instagram по паролю (instagrapi) ----------------
import igpw

@app.post('/connect/igpw')
@login_required
def igpw_connect():
    u = user(); f = request.form
    username, password = f.get('username', '').strip().lstrip('@'), f.get('password', '')
    if not username or not password: flash('Укажи логин и пароль Instagram'); return redirect(url_for('dashboard'))
    uid = u['id']

    def on_ok(ext_id, uname, token):
        with _lock:
            con = raw_db()
            con.execute('''INSERT INTO channels(user_id,kind,ext_id,name,token,hook,created) VALUES(?,?,?,?,?,?,?)
                ON CONFLICT(kind,ext_id) DO UPDATE SET user_id=excluded.user_id, token=excluded.token, name=excluded.name,
                hook='ok', created=excluded.created''', (uid, 'igpw', ext_id, '@' + uname, token, 'ok', int(time.time())))
            cid = con.execute("SELECT id FROM channels WHERE kind='igpw' AND ext_id=?", (ext_id,)).fetchone()[0]
            con.commit(); con.close()
        igpw._clients.pop(cid, None)
    igpw.start_login(uid, username, password, f.get('proxy', '').strip(), on_ok)
    return redirect(url_for('igpw_status'))

@app.route('/connect/igpw/status', methods=['GET', 'POST'])
@login_required
def igpw_status():
    uid = user()['id']
    if request.method == 'POST': igpw.submit_code(uid, request.form.get('code', '')); return redirect(url_for('igpw_status'))
    st = igpw.LOGINS.get(uid)
    if not st: return redirect(url_for('dashboard'))
    if st['status'] == 'ok': flash(st['msg']); igpw.LOGINS.pop(uid, None); return redirect(url_for('dashboard'))
    return render_template('igpw_status.html', user=user(), st=st)

def _igpw_work():
    con = raw_db()
    try:
        out = []
        for ch in con.execute("SELECT * FROM channels WHERE kind='igpw'").fetchall():
            if ch['hook'] and ch['hook'].startswith('Instagram просит'): continue
            autos = con.execute('SELECT * FROM automations WHERE channel_id=? AND active=1', (ch['id'],)).fetchall()
            out.append((ch, autos))
        return out
    finally:
        con.close()

def _igpw_exec(sql, args):
    with _lock:
        con = raw_db(); con.execute(sql, args); con.commit(); con.close()

def _igpw_within(user_id):
    con = raw_db()
    try: return within_limit(con, user_id)
    finally: con.close()

if os.environ.get('IGPW_POLLER', '1') == '1':
    igpw.start_poller(_igpw_work, record=record, within_limit=_igpw_within, matches=matches,
                      save=lambda cid, tok: _igpw_exec('UPDATE channels SET token=? WHERE id=?', (tok, cid)),
                      set_status=lambda cid, s: _igpw_exec('UPDATE channels SET hook=? WHERE id=?', (s, cid)))

# ---------------- Telegram ----------------
@app.post('/connect/telegram')
@login_required
def tg_connect():
    token = request.form.get('token', '').strip()
    if not re.fullmatch(r'\d+:[\w-]{30,}', token): flash('Похоже, это не токен бота от @BotFather'); return redirect(url_for('dashboard'))
    me = requests.get(f'https://api.telegram.org/bot{token}/getMe', timeout=10).json()
    if not me.get('ok'): flash('Telegram не принял токен'); return redirect(url_for('dashboard'))
    hook = secrets.token_urlsafe(24)
    r = requests.post(f'https://api.telegram.org/bot{token}/setWebhook', data={
        'url': f'{BASE_URL}/tg/{hook}', 'secret_token': hook, 'allowed_updates': json.dumps(['message'])}, timeout=10).json()
    if not r.get('ok'): flash('Не удалось включить бота: ' + r.get('description', '')); return redirect(url_for('dashboard'))
    u = user()
    db().execute('''INSERT INTO channels(user_id,kind,ext_id,name,token,hook,created) VALUES(?,?,?,?,?,?,?)
                    ON CONFLICT(kind,ext_id) DO UPDATE SET user_id=excluded.user_id, token=excluded.token, hook=excluded.hook, name=excluded.name''',
                 (u['id'], 'telegram', str(me['result']['id']), '@' + me['result'].get('username', ''), token, hook, int(time.time())))
    db().commit(); flash('Telegram-бот подключён'); return redirect(url_for('dashboard'))

@app.post('/tg/<hook>')
def tg_webhook(hook):
    if not hmac.compare_digest(request.headers.get('X-Telegram-Bot-Api-Secret-Token', ''), hook): abort(403)
    con = raw_db()
    try:
        ch = con.execute("SELECT * FROM channels WHERE kind='telegram' AND hook=?", (hook,)).fetchone()
        if not ch: abort(404)
        upd = request.get_json(silent=True) or {}; msg = upd.get('message') or {}
        text, chat = msg.get('text', ''), (msg.get('chat') or {}).get('id')
        if not chat or not text: return 'ok'
        for a in con.execute('SELECT * FROM automations WHERE channel_id=? AND active=1', (ch['id'],)):
            kw = a['keywords'] + (',/start' if a['media_id'] == 'start' else '')
            if matches(kw, text) and within_limit(con, a['user_id']) and record(f"tg{ch['id']}:{upd.get('update_id')}", a, 'tg', str(chat)):
                requests.post(f"https://api.telegram.org/bot{ch['token']}/sendMessage", data={'chat_id': chat, 'text': a['dm_text']}, timeout=10)
                break
    finally:
        con.close()
    return 'ok'

@app.get('/privacy')
def privacy(): return render_template('privacy.html', user=user())

@app.get('/terms')
def terms(): return render_template('terms.html', user=user())

@app.get('/data-deletion')
def data_deletion(): return render_template('data_deletion.html', user=user())

@app.get('/health')
def health(): return 'ok'

if __name__ == '__main__':
    app.run(port=int(os.environ.get('PORT', 8080)), debug=False)
