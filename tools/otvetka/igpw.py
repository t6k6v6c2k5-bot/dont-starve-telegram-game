"""Instagram через логин/пароль (instagrapi, неофициальный API) — без проверки Meta.
Вход в фоне (с запросом кода 2FA/подтверждения через сайт), опрос комментариев к свежим постам,
ответ в Директ + публичный ответ. Канал хранится в channels(kind='igpw'): token = JSON {username,password,proxy,settings},
hook = статус ('ok' / текст ошибки).
"""
import json, logging, queue, random, threading, time

log = logging.getLogger('otvetka.igpw')
LOGINS = {}        # user_id -> {'status': 'running'|'need_code'|'ok'|'error', 'msg': str, 'q': Queue}
_clients = {}      # channel_id -> (Client, medias, medias_ts)
POLL_EVERY = (90, 150)
MAX_MEDIA, MEDIA_TTL, MEDIA_MAX_AGE = 5, 900, 21 * 86400


def _client(proxy=''):
    from instagrapi import Client
    cl = Client()
    cl.delay_range = [1, 3]
    if proxy: cl.set_proxy(proxy)
    return cl


_cooldown = {}     # username -> время, до которого не пробуем входить (после 429)


def start_login(uid, username, password, proxy, on_ok):
    left = _cooldown.get(username.lower(), 0) - time.time()
    if left > 0 and not proxy:
        LOGINS[uid] = {'status': 'error', 'q': queue.Queue(),
                       'msg': f'Instagram временно блокирует вход с сервера. Подожди ещё {int(left // 60) + 1} мин. '
                              'или укажи прокси. Частые попытки продлевают блок.'}
        return
    st = {'status': 'running', 'msg': 'Входим в Instagram…', 'q': queue.Queue()}
    LOGINS[uid] = st

    def wait_code(what):
        st.update(status='need_code', msg=what)
        try: code = st['q'].get(timeout=600)
        except queue.Empty: raise RuntimeError('Код не введён за 10 минут')
        st.update(status='running', msg='Проверяем код…')
        return code

    def run():
        from instagrapi.exceptions import TwoFactorRequired
        cl = None
        try:
            cl = _client(proxy)
            cl.challenge_code_handler = lambda _u, choice: wait_code(
                f'Instagram прислал код подтверждения ({getattr(choice, "name", choice)}). Введи его:')
            try:
                cl.login(username, password)
            except TwoFactorRequired:
                cl.login(username, password, verification_code=wait_code('Введи код двухфакторной защиты (из SMS или приложения):'))
            on_ok(str(cl.user_id), username, json.dumps({'username': username, 'password': password, 'proxy': proxy,
                                                         'settings': cl.get_settings()}))
            st.update(status='ok', msg='Instagram подключён')
        except Exception as e:  # noqa: BLE001 — показываем пользователю любую причину
            log.warning('igpw login %s: %s', username, e)
            oc = getattr(e, 'caa_initial_outcome', None)
            if oc:
                try: marks = cl._caa_result_action_markers(oc)
                except Exception: marks = '?'  # noqa: BLE001
                log.warning('igpw caa outcome: reason=%s markers=%s keys=%s', oc.get('reason'), marks, list(oc)[:15])
            if 'wait a few minutes' in str(e).lower(): _cooldown[username.lower()] = time.time() + 3600
            st.update(status='error', msg=f'Не получилось войти: {type(e).__name__}: {str(e)[:200]}')
    threading.Thread(target=run, daemon=True).start()


def submit_code(uid, code):
    st = LOGINS.get(uid)
    if st and st['status'] == 'need_code': st['q'].put(code.strip())


def _get(ch, save):
    cached = _clients.get(ch['id'])
    if cached: return cached
    data = json.loads(ch['token'])
    cl = _client(data.get('proxy', ''))
    cl.set_settings(data['settings'])
    cl.login(data['username'], data['password'])  # с сохранённой сессией повторный вход не нужен
    save(ch['id'], json.dumps({**data, 'settings': cl.get_settings()}))
    _clients[ch['id']] = cached = [cl, [], 0]
    return cached


def poll_channel(ch, autos, record, within_limit, save, set_status, matches):
    """Один проход по каналу. autos — активные автоматизации. Возвращает число ответов."""
    if not autos: return 0
    from instagrapi.exceptions import LoginRequired, ChallengeRequired, FeedbackRequired, PleaseWaitFewMinutes
    sent = 0
    try:
        entry = _get(ch, save); cl = entry[0]
        if time.time() - entry[2] > MEDIA_TTL:
            entry[1] = [m for m in cl.user_medias_v1(int(ch['ext_id']), MAX_MEDIA)
                        if time.time() - m.taken_at.timestamp() < MEDIA_MAX_AGE]
            entry[2] = time.time()
        for m in entry[1]:
            for c in cl.media_comments(m.id, amount=30):
                if str(c.user.pk) == ch['ext_id'] or c.created_at_utc.timestamp() < ch['created']: continue
                for a in autos:
                    if a['media_id'] and a['media_id'] not in (m.id, str(m.pk)): continue
                    if not matches(a['keywords'], c.text): continue
                    if not within_limit(a['user_id']) or not record(f'igpw:{c.pk}', a, 'ig_comment', c.user.username): break
                    cl.direct_send(a['dm_text'], user_ids=[int(c.user.pk)])
                    replies = [x.strip() for x in (a['public_replies'] or '').split('\n') if x.strip()]
                    if replies:
                        time.sleep(random.uniform(2, 5))
                        cl.media_comment(m.id, random.choice(replies), replied_to_comment_id=int(c.pk))
                    sent += 1; time.sleep(random.uniform(3, 8))
                    break
            time.sleep(random.uniform(1, 3))
        set_status(ch['id'], 'ok')
    except (ChallengeRequired, LoginRequired) as e:
        _clients.pop(ch['id'], None)
        set_status(ch['id'], 'Instagram просит повторный вход — переподключи аккаунт')
        log.warning('igpw %s: %s', ch['name'], e)
    except (FeedbackRequired, PleaseWaitFewMinutes) as e:
        set_status(ch['id'], 'Instagram ограничил действия, пауза')
        log.warning('igpw %s limited: %s', ch['name'], e); time.sleep(900)
    except Exception as e:  # noqa: BLE001
        _clients.pop(ch['id'], None)
        set_status(ch['id'], f'Ошибка: {type(e).__name__}')
        log.exception('igpw poll %s', ch['name'])
    return sent


def start_poller(get_work, **kw):
    def loop():
        while True:
            time.sleep(random.uniform(*POLL_EVERY))
            try:
                for ch, autos in get_work():
                    poll_channel(ch, autos, **kw)
            except Exception:  # noqa: BLE001
                log.exception('igpw poller')
    threading.Thread(target=loop, daemon=True, name='igpw-poller').start()
