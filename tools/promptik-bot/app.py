"""Promptik comment-to-DM bot (own ManyChat replacement) for Instagram @ya.promptik.

Flow: Instagram sends a webhook for every new comment on our media. If the comment contains
the keyword (КЛОД / Claude ...) and is not written by us, the bot
  1) sends a private reply (Direct message linked to the comment) with the instruction link
     for that particular reel (links.json: media_id -> url, fallback DEFAULT_LINK),
  2) replies publicly under the comment (rotating short phrases),
and remembers the comment id so it never answers twice. Direct messages containing the keyword
get the same link (allowed inside Instagram's 24-hour window).

Configuration (environment variables, never commit secrets):
  IG_USER_ID      Instagram professional account id (17841480895589730)
  IG_TOKEN        Instagram User access token with instagram_business_manage_comments
                  and instagram_business_manage_messages
  APP_SECRET      Meta app secret (verifies X-Hub-Signature-256)
  VERIFY_TOKEN    any random string, also entered in the Meta webhook settings
  GRAPH_VER       Graph API version, default v21.0
  DEFAULT_LINK    link sent when a reel has no own entry, default https://t.me/ya_promptik
  DB_PATH         sqlite file for de-duplication, default /data/bot.db (Railway volume) or ./bot.db
"""
import hashlib, hmac, json, logging, os, random, re, sqlite3, threading, time
import requests
from flask import Flask, abort, request

log = logging.getLogger('promptik-bot')
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')

IG_USER_ID = os.environ.get('IG_USER_ID', '')
IG_TOKEN = os.environ.get('IG_TOKEN', '')
APP_SECRET = os.environ.get('APP_SECRET', '')
VERIFY_TOKEN = os.environ.get('VERIFY_TOKEN', '')
GRAPH = f"https://graph.instagram.com/{os.environ.get('GRAPH_VER', 'v21.0')}"
DEFAULT_LINK = os.environ.get('DEFAULT_LINK', 'https://t.me/ya_promptik')
DB_PATH = os.environ.get('DB_PATH') or ('/data/bot.db' if os.path.isdir('/data') else 'bot.db')
HERE = os.path.dirname(os.path.abspath(__file__))

KEYWORD = re.compile(r'(клод|claude|клауд)', re.I)
PUBLIC_REPLIES = ['Отправил в Директ 👌', 'Лови в сообщениях 📩', 'Уже в Директе, проверь 🙂',
                  'Написал тебе в личку ✉️']
DM_TEMPLATE = ('Привет! Это Промптик ✏️\n\nДержи бесплатную пошаговую инструкцию 👇\n{link}\n\n'
               'Все разборы и новые ролики — в Telegram: https://t.me/ya_promptik')

app = Flask(__name__)
_db_lock = threading.Lock()


def db():
    con = sqlite3.connect(DB_PATH)
    con.execute('CREATE TABLE IF NOT EXISTS handled (id TEXT PRIMARY KEY, kind TEXT, ts INTEGER)')
    return con


def first_time(item_id: str, kind: str) -> bool:
    """Atomically mark an id as handled; True if it was new."""
    with _db_lock, db() as con:
        try:
            con.execute('INSERT INTO handled VALUES (?,?,?)', (item_id, kind, int(time.time())))
            return True
        except sqlite3.IntegrityError:
            return False


def links() -> dict:
    try:
        return json.load(open(os.path.join(HERE, 'links.json'), encoding='utf-8'))
    except FileNotFoundError:
        return {}


def link_for(media_id: str) -> str:
    return links().get(str(media_id), {}).get('url', DEFAULT_LINK)


def graph_post(path: str, payload: dict) -> dict:
    r = requests.post(f'{GRAPH}/{path}', json=payload,
                      headers={'Authorization': f'Bearer {IG_TOKEN}'}, timeout=20)
    if r.status_code >= 400:
        log.error('graph %s -> %s %s', path, r.status_code, r.text[:500])
    return r.json() if r.content else {}


def valid_signature(raw: bytes, header: str) -> bool:
    if not APP_SECRET:
        return False
    expected = 'sha256=' + hmac.new(APP_SECRET.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header or '')


def handle_comment(v: dict):
    cid, text = v.get('id'), v.get('text', '')
    frm = v.get('from', {}) or {}
    media_id = (v.get('media') or {}).get('id', '')
    if not cid or str(frm.get('id')) == IG_USER_ID or v.get('parent_id'):
        return  # our own comments and replies-in-threads are ignored
    if not KEYWORD.search(text) or not first_time(cid, 'comment'):
        return
    link = link_for(media_id)
    graph_post(f'{IG_USER_ID}/messages', {'recipient': {'comment_id': cid},
                                         'message': {'text': DM_TEMPLATE.format(link=link)}})
    graph_post(f'{cid}/replies', {'message': random.choice(PUBLIC_REPLIES)})
    log.info('comment %s by %s on %s -> DM %s', cid, frm.get('username'), media_id, link)


def handle_message(m: dict):
    sender = (m.get('sender') or {}).get('id')
    msg = m.get('message') or {}
    mid, text = msg.get('mid'), msg.get('text', '')
    if not sender or sender == IG_USER_ID or msg.get('is_echo') or not mid:
        return
    if not KEYWORD.search(text) or not first_time(mid, 'dm'):
        return
    graph_post(f'{IG_USER_ID}/messages', {'recipient': {'id': sender},
                                         'message': {'text': DM_TEMPLATE.format(link=DEFAULT_LINK)}})
    log.info('dm %s from %s -> link', mid, sender)


@app.get('/webhook')
def verify():
    if request.args.get('hub.mode') == 'subscribe' and request.args.get('hub.verify_token') == VERIFY_TOKEN:
        return request.args.get('hub.challenge', '')
    abort(403)


@app.post('/webhook')
def webhook():
    raw = request.get_data()
    if not valid_signature(raw, request.headers.get('X-Hub-Signature-256')):
        abort(403)
    data = json.loads(raw or b'{}')
    for entry in data.get('entry', []):
        for ch in entry.get('changes', []):
            if ch.get('field') == 'comments':
                try: handle_comment(ch.get('value', {}))
                except Exception: log.exception('comment handler failed')
        for m in entry.get('messaging', []):
            try: handle_message(m)
            except Exception: log.exception('message handler failed')
    return 'ok'


@app.get('/')
def health():
    return 'promptik-bot ok'


if __name__ == '__main__':
    app.run(port=int(os.environ.get('PORT', 8080)))
