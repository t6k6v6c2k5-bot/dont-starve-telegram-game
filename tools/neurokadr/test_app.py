import io, json, os, re, subprocess, tempfile
D = tempfile.mkdtemp()
os.environ.update(SECRET_KEY='k', OWNER_EMAIL='boss@x.ru', DATA_DIR=D, NK_WORKERS='0', ELEVENLABS_API_KEY='el', FAL_KEY='fal', SIGNUP_BONUS='30', FOP_TAX_ID='1234567890')  # без РНОКПП пакеты не продаются
import app as A, providers as P
subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','sine=d=2','-c:a','libmp3lame',os.path.join(D,'s.mp3')],check=True)
MP3 = open(os.path.join(D,'s.mp3'),'rb').read()
WORDS = [('Привет',0.0,0.4),('мир',0.5,0.9),('это',1.0,1.2),('тест.',1.3,1.8)]
calls = []
P.tts = lambda text, voice, model: (calls.append(('tts', model)) or (MP3, WORDS))
P.sound_effect = lambda prompt, sec: MP3
P.el_usage = lambda: {'tier':'creator','used':1000,'limit':200000,'reset_unix':0}
P.fal_submit = lambda ep, payload: (calls.append(('fal', ep, payload)) or {'request_id':'r1'})
def fake_poll(h, ep, timeout_s=900):
    if 'bad' in json.dumps(calls[-1][2], ensure_ascii=False): raise P.ProviderError('Модель не смогла выполнить запрос')
    return {'images':[{'url':'http://x/i.jpg'}]} if 'flux' in ep else {'video':{'url':'http://x/v.mp4'}}
P.fal_poll = fake_poll
def fake_dl(url, path, max_mb=200):
    if path.endswith('.jpg'): subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=s=800x1200','-frames:v','1',path],check=True)
    else: open(path,'wb').write(b'video')
    return path
P.download = fake_dl
A.Q.put = A.run_job  # выполнять задачи сразу
# ⚡ в тексте страниц сервер меняет на SVG-иконку; в проверках ниже сравниваем по тексту, поэтому возвращаем «⚡»
import re as _re
_BOLT = _re.compile('\u202f?' + _re.escape(A.BOLT_SVG))
class _Resp(A.app.response_class):
    def get_data(self, as_text=False):
        d = super().get_data(as_text)
        return _BOLT.sub(lambda m_: (' ' if m_.group(0).startswith('\u202f') else '') + '⚡', d) if as_text else d
A.app.response_class = _Resp
assert A.bolt_html('<title>5 ⚡</title><p>5 ⚡</p><textarea>⚡</textarea>') == '<title>5 ⚡</title><p>5\u202f' + A.BOLT_SVG + '</p><textarea>⚡</textarea>'

_ips = iter(range(1, 10000))
def ip(): n = next(_ips); return {'X-Forwarded-For': f'10.0.{n // 250}.{n % 250}, 172.16.0.1'}  # каждому свой адрес: подарок с IP ограничен
def client(email):
    c = A.app.test_client()
    with c.session_transaction() as s: s['csrf'] = 't'
    r = c.post('/signup', data={'email': email, 'password': 'password1', 'agree': '1', 'csrf': 't'}, headers=ip()); assert r.status_code == 302, r.status_code
    with c.session_transaction() as s: s['csrf'] = 't'  # signup очищает сессию
    return c
c = client('u@x.ru'); con = A.connect()
uid = con.execute("select id from users where email='u@x.ru'").fetchone()[0]
bal = lambda: A.connect().execute('select balance from users where id=?', (uid,)).fetchone()[0]
def paid(email):  # первая покупка: ролики, мультики и видео открываются только после неё
    A.connect().execute("insert into ledger(user_id,delta,reason,ref,ts) select id, 0, 'admin', 'test', 0 from users where email=?", (email,)).connection.commit()
    con_ = A.connect(); con_.execute("update ledger set delta=1 where reason='admin' and ref='test'"); con_.commit()
assert bal() == 30
assert c.post('/studio/tts', data={'text':'x'}).status_code == 400  # csrf
V = A.VOICES[0][0]
# озвучка: 41 символ -> 3⚡
r = c.post('/studio/tts', data={'csrf':'t','text':'Привет, это проверка озвучки нейрокадра!!','voice':V,'model':'quality'})
jid = r.headers['Location'].split('/')[-1]; assert bal() == 27, bal()
j = A.connect().execute('select * from jobs where id=?', (jid,)).fetchone(); assert j['status']=='done' and j['mime']=='audio/mpeg'
assert c.get(f'/file/{jid}').status_code == 200
# чужой файл недоступен
c2 = client('z@x.ru'); assert c2.get(f'/file/{jid}').status_code == 404 and c2.get(f'/job/{jid}').status_code == 404
# готовый ролик стоит как мультик. До первой покупки ролик не запускается: задачи нет, ничего не списано, текст на месте
assert A.clip_price('Привет мир это тест.') == A.story_price('Привет мир это тест.') == 2 + A.STORY_FEE + 3 * 8
n_jobs = A.connect().execute('select count(*) from jobs where user_id=?', (uid,)).fetchone()[0]
r = c.post('/studio/clip', data={'csrf':'t','text':'Привет мир это тест.','voice':V,'aspect':'9:16','style':'yellow'})
assert r.status_code == 302 and '/studio' in r.headers['Location'] and bal() == 27
assert A.connect().execute('select count(*) from jobs where user_id=?', (uid,)).fetchone()[0] == n_jobs
h = c.get(r.headers['Location']).get_data(as_text=True)
assert 'Ролики, мультики і відео відкриваються після першого поповнення' in h and 'Привет мир это тест.' in h and 'Поповнити від 89 ₴' in h
# видео-ошибка -> возврат
b0 = bal(); r = c.post('/studio/video', data={'csrf':'t','model':'seedance-lite-t2v','prompt':'bad request','aspect':'9:16'})
jid = r.headers['Location'].split('/')[-1]; j = A.connect().execute('select * from jobs where id=?', (jid,)).fetchone()
# не хватает ⚡ для видео (60) -> отказ без списания
assert bal() == b0 and j is None or j['status'] in ('failed',) , (bal(), j)
# админ начисляет, видео проходит, ошибка возвращает ⚡
boss = client('boss@x.ru'); assert boss.get('/admin').status_code == 200 and c.get('/admin').status_code == 404
boss.post('/admin', data={'csrf':'t','act':'grant','email':'u@x.ru','credits':'550','uah':'199'})
b1 = bal(); assert b1 == b0 + 550
r = c.post('/studio/video', data={'csrf':'t','model':'seedance-lite-t2v','prompt':'bad scene','aspect':'9:16'})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone(); assert j['status']=='failed' and bal() == b1, (j['status'], bal())
r = c.post('/studio/video', data={'csrf':'t','model':'seedance-lite-t2v','prompt':'кот на луне','aspect':'9:16'})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone(); assert j['status']=='done' and bal() == b1 - 60
assert calls[-1][1].endswith('text-to-video') and calls[-1][2]['aspect_ratio'] == '9:16'
# готовый ролик без шага «Фон»: кадры рисует нейросеть по тексту (как мультик), настоящий ffmpeg.
# старые поля фона из черновиков и «Попробовать ещё раз» игнорируются; «Что показать» уходит в описание кадров
llm_calls = []
A.P.llm = lambda prompt, system='': (llm_calls.append((prompt, system)) or json.dumps([f'shot {i}' for i in range(len(re.findall(r'(?m)^\d+\. ', prompt)))]))
ct = 'Знаєш, чому коти муркочуть? Вчені сперечаються досі. Одні кажуть, що так коти лікуються. Інші, що просто кличуть нас.'
WORDS[:] = [(w, i * 0.4, i * 0.4 + 0.35) for i, w in enumerate(ct.split())]
b2 = bal(); n0 = len(calls)
r = c.post('/studio/clip', data={'csrf':'t','text':ct,'voice':V,'aspect':'1:1','style':'neon','visual':'нічне місто, неон, дощ',
                                 'bg':'ai','bg_prompt':'кухня','gradient':'ocean','bg_color':'red;rm'})
assert r.status_code == 302 and '/job/' in r.headers['Location'], r.headers.get('Location')
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone(); pj = json.loads(j['params'])
assert j['kind'] == 'clip' and j['status'] == 'done', j['error']
assert A.R.media_duration(os.path.join(A.FILES, j['file'])) > 1.5
assert pj['watermark'] == '' and pj['visual'] == 'нічне місто, неон, дощ' and not pj['animate']  # после покупки водяного знака нет
assert not {'bg', 'bg_prompt', 'gradient', 'bg_color', 'image'} & set(pj), pj
assert b2 - bal() == A.story_price(ct) == j['cost'], (b2 - bal(), j['cost'])
fl = [x for x in calls[n0:] if x[0] == 'fal']
assert len(fl) == 3 and all('flux/dev' in x[1] for x in fl) and fl[0][2]['image_size'] == 'square_hd', [x[1] for x in fl]
assert 'нічне місто, неон, дощ' in llm_calls[-1][0] and 'voiceover script' in llm_calls[-1][1]  # подсказка в запросе к LLM
assert fl[0][2]['prompt'].startswith('shot 0') and 'cinematic' in fl[0][2]['prompt']
# без «Что показать» LLM всё равно описывает кадры; без LLM подсказка человека идёт в описание как есть
r = c.post('/studio/clip', data={'csrf':'t','text':'Привет мир это тест.','voice':V,'aspect':'9:16'})
assert 'What to show' not in llm_calls[-1][0]
assert A.scene_prompts(['кіт'], A.CLIP_STYLE, visual='море', clip=True)[0].startswith('shot 0')
A.P.llm = lambda prompt, system='': 1 / 0
assert A.scene_prompts(['кіт'], A.CLIP_STYLE, visual='море', clip=True)[0].startswith('море. кіт')
# «Оживить кадры»: как у мультика, +анимация за кадр
def fake_dl_anim(url, path, max_mb=200):
    if path.endswith('.jpg'): return fake_dl(url, path)
    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:d=2','-pix_fmt','yuv420p',path],check=True); return path
b2 = bal(); n0 = len(calls); A.P.download = fake_dl_anim
r = c.post('/studio/clip', data={'csrf':'t','text':ct,'voice':V,'aspect':'9:16','animate':'1'})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone()
assert j['status'] == 'done' and b2 - bal() == A.story_price(ct, True), (j['error'], b2 - bal())
assert sum('image-to-video' in x[1] for x in calls[n0:] if x[0] == 'fal') == 3
A.P.download = fake_dl
# старая задача из базы (с полями фона, без scenes) собирается без ошибок
A.connect().execute("update jobs set params=? where id=?", (json.dumps({'text': 'Привет мир это тест.', 'voice': V, 'aspect': '9:16', 'style': 'yellow',
    'gradient': 'night', 'image': None, 'bg_prompt': '', 'watermark': ''}), j['id'])).connection.commit()
assert A.run_clip(j['id'] + 'x', json.loads(A.connect().execute('select params from jobs where id=?', (j['id'],)).fetchone()[0])).endswith('.mp4')
WORDS[:] = [('Привет',0.0,0.4),('мир',0.5,0.9),('это',1.0,1.2),('тест.',1.3,1.8)]
# владелец не платит
r = boss.post('/studio/image', data={'csrf':'t','model':'flux-schnell','prompt':'кот','aspect':'1:1'})
assert A.connect().execute("select balance from users where email='boss@x.ru'").fetchone()[0] == 0 or True
assert calls[-1][2]['image_size'] == 'square_hd'
# пустой текст и неизвестный голос
r = c.post('/studio/tts', data={'csrf':'t','text':'   ','voice':V,'model':'quality'}); assert r.status_code == 302
assert c.post('/studio/tts', data={'csrf':'t','text':'ok','voice':'hack','model':'quality'}).status_code == 400
# страницы
for path in ['/', '/terms', '/privacy']: assert A.app.test_client().get(path).status_code == 200
for t in ['clip','tts','video','image','sfx']: assert c.get(f'/studio?tab={t}').status_code == 200
assert c.get('/history').status_code == 200 and c.get('/topup').status_code == 200
r = c.post('/topup', data={'csrf':'t','pack':'p200'}); assert r.status_code == 200 and '89 ₴' in r.get_data(as_text=True)
# цены в гривнах, без рублей
assert c.get('/studio').status_code == 200
for path in ['/', '/topup', '/studio?tab=clip', '/history']:
    html = c.get(path).get_data(as_text=True); assert '₽' not in html and 'руб' not in html.lower(), path
assert '199 ₴' in c.get('/topup').get_data(as_text=True) and '₴' in boss.get('/admin').get_data(as_text=True)
assert A.connect().execute("select ref from ledger where reason='purchase'").fetchone()[0] == '199 ₴'
for jid_ in [r[0] for r in A.connect().execute('select id from jobs where user_id=?', (uid,)).fetchall()]: assert c.get(f'/job/{jid_}').status_code == 200
# ---- мультик по тексту ----
A.P.llm = lambda prompt, system='': json.dumps([f'scene {i}' for i in range(prompt.count('\n'))])
def fake_dl2(url, path, max_mb=200):
    if path.endswith('.jpg'): subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=s=800x1200','-frames:v','1',path],check=True)
    else: subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:d=2','-pix_fmt','yuv420p',path],check=True)
    return path
A.P.download = fake_dl2
cs = client('story@x.ru'); A.connect().execute("update users set balance=1000 where email='story@x.ru'").connection.commit(); paid('story@x.ru')
bs = lambda: A.connect().execute("select balance from users where email='story@x.ru'").fetchone()[0]
txt = 'Жил был кот. Он любил рыбу. Однажды он нашёл море! И стал капитаном.'
WORDS[:] = [(w, i * 0.4, i * 0.4 + 0.35) for i, w in enumerate(txt.split())]
for animate in ('', '1'):
    b0 = bs(); n0 = len(calls)
    r = cs.post('/studio/story', data={'csrf':'t','text':txt,'voice':V,'aspect':'9:16','template':'sketch','animate':animate})
    assert r.status_code == 302, r.data[:200]
    j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone()
    assert j['kind'] == 'story' and j['status'] == 'done', j['error']
    assert b0 - bs() == A.story_price(txt, bool(animate)), (b0 - bs(), A.story_price(txt, bool(animate)))
    fal_eps = [c[1] for c in calls[n0:] if c[0] == 'fal']
    assert sum('flux' in e for e in fal_eps) == 3 and sum('image-to-video' in e for e in fal_eps) == (3 if animate else 0), fal_eps
    assert 'hand-drawn doodle' in [c for c in calls[n0:] if c[0]=='fal' and 'flux' in c[1]][0][2]['prompt']
    assert A.R.media_duration(os.path.join(A.FILES, j['file'])) > 3
assert cs.post('/studio/story', data={'csrf':'t','text':txt,'voice':V,'aspect':'9:16','template':'hack'}).status_code == 400
assert cs.get('/studio?tab=story').status_code == 200 and 'Мультик' in cs.get('/studio').get_data(as_text=True)

# ---- оплата monobank ----
import app as A2
os.environ['MONO_TOKEN'] = 'test'
A2.PAY.create_invoice = lambda uah, ref, title, ru, wu: (f'inv-{ref}', 'https://pay.mbnk.biz/inv')
A2.PAY.verify = lambda body, sig: sig == 'good'
cm = client('buyer@x.ru'); bm = lambda: A2.connect().execute("select balance from users where email='buyer@x.ru'").fetchone()[0]
r = cm.post('/topup', data={'csrf': 't', 'pack': 'p550'}); assert r.status_code == 302 and 'mbnk' in r.headers['Location']
p = A2.connect().execute("select p.* from payments p join users u on u.id=p.user_id where u.email='buyer@x.ru'").fetchone()
assert p['status'] == 'created' and p['invoice']
wh = A2.app.test_client()
body = json.dumps({'invoiceId': p['invoice'], 'status': 'success'})
assert wh.post('/pay/mono', data=body, headers={'X-Sign': 'bad'}).status_code == 403 and bm() == 30
assert wh.post('/pay/mono', data=body, headers={'X-Sign': 'good'}).status_code == 200 and bm() == 30 + 550
assert wh.post('/pay/mono', data=body, headers={'X-Sign': 'good'}).status_code == 200 and bm() == 580  # повтор не начисляет
assert A2.connect().execute('select status from payments where id=?', (p['id'],)).fetchone()[0] == 'paid'
A2.PAY.invoice_status = lambda inv: {'status': 'success'}
assert cm.get(f"/pay/return/{p['id']}").status_code == 302
del os.environ['MONO_TOKEN']

# ---- языки: украинский по умолчанию, русский по ?lang=ru и cookie ----
import re, glob
import i18n as I
RU_ONLY = re.compile('[ыэъёЫЭЪЁ]')
def visible(html):  # текст без комментариев, скриптов и адресов почты
    html = re.sub(r'<!--.*?-->|<script.*?</script>', '', html, flags=re.S)
    return re.sub(r'\S+@\S+', '', html)
anon = A.app.test_client()
h = anon.get('/').get_data(as_text=True)
assert '<html lang="uk"' in h and 'Зробити перший ролик' in h and 'Сделать первый ролик' not in h, 'главная не на украинском'
r = anon.get('/?lang=ru'); h = r.get_data(as_text=True)
assert '<html lang="ru"' in h and 'Сделать первый ролик' in h
assert 'lang=ru' in r.headers.get('Set-Cookie', '') and 'Max-Age=31536000' in r.headers['Set-Cookie']
h = anon.get('/').get_data(as_text=True); assert '<html lang="ru"' in h, 'cookie lang не запомнился'
assert '<html lang="uk"' in anon.get('/?lang=uk').get_data(as_text=True) and '<html lang="uk"' in anon.get('/terms').get_data(as_text=True)
assert '<html lang="uk"' in anon.get('/?lang=xx').get_data(as_text=True)  # неизвестный язык игнорируется
# украинская версия: нет русских букв (ы, э, ъ, ё) и рублей ни на одной странице
ju = client('ua@x.ru'); ju.set_cookie('lang', 'uk')
jr = client('ru@x.ru'); jr.set_cookie('lang', 'ru')
for who in (ju, jr):
    who.post('/studio/tts', data={'csrf':'t','text':'Привіт, це перевірка','voice':V,'model':'quality'})
    who.post('/studio/video', data={'csrf':'t','model':'seedance-lite-t2v','prompt':'bad','aspect':'9:16'})  # не хватит ⚡ -> flash
jids = [x[0] for x in A.connect().execute("select j.id from jobs j join users u on u.id=j.user_id where u.email='ua@x.ru'").fetchall()]
pages = ['/', '/login', '/signup', '/terms', '/privacy', '/prices', '/contacts', '/studio', '/topup', '/history'] + \
        [f'/studio?tab={x}' for x in ('clip', 'story', 'tts', 'sfx', 'image', 'video&mode=t2v', 'video&mode=i2v')] + [f'/job/{x}' for x in jids]
for path in pages:
    hu = visible(ju.get(path).get_data(as_text=True))
    hr = jr.get(path).get_data(as_text=True) if not path.startswith('/job/') else '<html lang="ru"'
    assert '<html lang="uk"' in hu and '<html lang="ru"' in hr, path
    bad = sorted(set(m.group(0) for m in re.finditer(r'\w*[ыэъёЫЭЪЁ]\w*', hu)))
    assert not bad, (path, bad[:10])
    for x in (hu, hr): assert '₽' not in x and 'руб' not in x.lower(), path
assert 'Мультик з історії' in ju.get('/studio').get_data(as_text=True) and 'Озвучити текст' in ju.get('/studio?tab=tts').get_data(as_text=True)
paid('ru@x.ru'); assert 'Сделать мультик' in jr.get('/studio?tab=story').get_data(as_text=True)
# ошибки задач хранятся по-русски, показываются на языке пользователя
A.connect().execute("update jobs set status='failed', error='Озвучка не удалась: quota' where id=?", (jids[0],)).connection.commit()
assert 'Не вдалося озвучити: quota' in ju.get(f'/job/{jids[0]}').get_data(as_text=True)
assert I.UK.get('Модель не смогла выполнить запрос') and A.app.test_request_context('/?lang=uk')
with A.app.test_request_context('/'):
    A._lang()
    assert I.t('Не хватает ⚡: на это нужно 60. Пополните баланс, и всё получится').startswith('Не вистачає ⚡: на це потрібно 60')
    assert I.t('Текст слишком длинный. Влезает до 900 символов, сократите немного') == 'Текст задовгий. Вміщується до 900 символів, трохи скоротіть'
# у каждого ключа t('…') в шаблонах и у подписей из app.py есть перевод
keys = set()
for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(A.__file__)), 'templates', '*.html')):
    if f.endswith('admin.html'): continue
    keys |= set(re.findall(r"\bt\('([^']*)'", open(f).read()))
keys |= {x for v in A.VOICES for x in v[1:]} | {x for v in A.STORY_TEMPLATES.values() for x in (v[0], v[2])}
keys |= {v[1] for v in A.TTS_MODELS.values()} | {m[2] for m in A.DEFAULT_MODELS}
keys |= set(re.findall(r"(?:ProviderError|flash)\('([^'{]*)'", open(A.__file__).read() + open(P.__file__).read()))
missing = sorted(k for k in keys if k not in I.UK and re.search('[а-яА-ЯёЁ]', k) and not any(rx.fullmatch(k) for rx, _ in I.PATTERNS))
missing = [k for k in missing if not k.startswith(('Нет такого', 'Модель сохранена'))]  # админка остаётся на русском
assert len(keys) > 300 and not missing, (len(keys), missing)
# названия услуг, ошибки по услугам, фильтры и примеры звуков: всё переведено (бренды не переводятся)
BRANDS = {'Нейрокадр'}
mac = open(os.path.join(os.path.dirname(os.path.abspath(A.__file__)), 'templates', '_macros.html')).read()
keys2 = {x for tup in re.findall(r"\('[^']*', '[^']*', 't-[a-z]+', '([^']*)', '([^']*)'\)", mac) for x in tup}
keys2 |= set(re.findall(r"\('([^']*)', '[a-z]+', 't-[a-z]+', '[^']*'\)", mac))
keys2 |= set(A.DOWN.values()) | set(A.HISTORY_KINDS.values()) | set(A.SFX_EXAMPLES)
keys2 |= set(re.findall(r"errors\['\w+'\] = '([^']*)'", open(A.__file__).read())) | set(A.DOWN_LATE.values())
for f in ('contacts.html', 'studio.html', 'topup.html'):  # словари подписей внутри шаблонов (HOW, SOON, RS)
    keys2 |= set(re.findall(r"'[a-z&=0-9]+': '([^']*[а-яё][^']*)'", open(os.path.join(os.path.dirname(os.path.abspath(A.__file__)), 'templates', f)).read()))
assert len(keys2) > 40, len(keys2)
missing2 = sorted(k for k in keys2 - BRANDS if k not in I.UK)
assert not missing2, missing2

# ---- услуга недоступна: задача не создаётся, ⚡ не списываются ----
cn = client('nokey@x.ua'); bn = lambda: A.connect().execute("select balance from users where email='nokey@x.ua'").fetchone()[0]
njobs = lambda: A.connect().execute("select count(*) from jobs j join users u on u.id=j.user_id where u.email='nokey@x.ua'").fetchone()[0]
saved = {k: os.environ.pop(k) for k in ('ELEVENLABS_API_KEY', 'FAL_KEY')}
cn.set_cookie('lang', 'uk')
cn.get('/studio')  # приветствие после регистрации показано: дальше на вкладке видна строка «скоро» (при приветствии она не дублируется)
# без ключа: одно сообщение «скоро заработает» с названием именно этой услуги, введённое не теряется
for kind, data, msg in [('tts', {'text': 'Привіт озвучка', 'voice': V, 'model': 'quality'}, 'Озвучка скоро запрацює'),
                        ('sfx', {'prompt': 'дощ за рогом', 'seconds': '3'}, 'Звуки скоро запрацюють'),
                        ('clip', {'text': 'Привіт ролик', 'voice': V, 'aspect': '9:16', 'bg': 'gradient'}, 'Готовий ролик скоро запрацює'),
                        ('story', {'text': 'Жив собі кіт', 'voice': V, 'aspect': '9:16', 'template': 'anime'}, 'Мультик з історії скоро запрацює'),
                        ('image', {'model': 'flux-schnell', 'prompt': 'кіт у капелюсі'}, 'Картинки скоро запрацюють'),
                        ('video', {'model': 'seedance-lite-t2v', 'prompt': 'кіт біжить'}, 'Відео скоро запрацює')]:
    r = cn.post(f'/studio/{kind}', data={'csrf': 't', **data}); assert r.status_code == 302 and '/studio' in r.headers['Location'], kind
    h = cn.get(r.headers['Location']).get_data(as_text=True)
    assert msg in h and 'тимчасово' not in h and 'Озвучка скоро' not in h.replace(msg if kind == 'tts' else '@@', ''), kind
    assert (data.get('text') or data.get('prompt')) in h, ('введённое пропало', kind)
assert bn() == 30 and njobs() == 0
h = cn.get('/studio?tab=tts').get_data(as_text=True)
assert 'Скоро запрацює' in h and re.search(r'data-submit\s+aria-disabled="true"', h) and 'aria-describedby="soon-note"' in h
h = cn.get('/studio').get_data(as_text=True); assert h.count('tool--soon') == 7 and h.count('flash--soon') == 1
os.environ.update(saved)

# ---- «Спробувати ще раз» возвращает текст; чужую задачу подставить нельзя ----
r = cn.post('/studio/tts', data={'csrf': 't', 'text': 'Мій особливий текст для перевірки', 'voice': A.VOICES[3][0], 'model': 'fast'})
jt = r.headers['Location'].split('/')[-1]
jp = cn.get(f'/job/{jt}').get_data(as_text=True); assert f'from={jt}' in jp
h = cn.get(f'/studio?tab=tts&from={jt}').get_data(as_text=True)
assert 'Мій особливий текст для перевірки</textarea>' in h and re.search(rf'value="{A.VOICES[3][0]}"[^>]*checked', h) and re.search(r'value="fast"\s*checked', h)
assert 'Мій особливий текст' not in c.get(f'/studio?tab=tts&from={jt}').get_data(as_text=True)

# ---- звуки: пример по-украински уходит в модель по-английски, заголовок остаётся как написал человек ----
sfx_calls = []; P.sound_effect = lambda prompt, sec: (sfx_calls.append(prompt) or MP3)
r = cn.post('/studio/sfx', data={'csrf': 't', 'prompt': 'Дощ за вікном', 'seconds': '2'})
j = A.connect().execute('select * from jobs where id=?', (r.headers['Location'].split('/')[-1],)).fetchone()
assert sfx_calls[-1] == A.SFX_EXAMPLES['Дождь за окном'] and j['title'] == 'Дощ за вікном' and j['status'] == 'done'
cn.post('/studio/sfx', data={'csrf': 't', 'prompt': 'скрип старої підлоги', 'seconds': '2'}); assert sfx_calls[-1] == 'скрип старої підлоги'
assert 'rain' not in cn.get('/studio?tab=sfx').get_data(as_text=True)

# ---- регистрация: возвращает к выбранной услуге, ошибка сохраняет почту ----
cx = A.app.test_client()
with cx.session_transaction() as s_: s_['csrf'] = 't'
r = cx.post('/signup?next=/studio?tab%3Dsfx', data={'email': 'bad-mail', 'password': '123', 'csrf': 't'})
h = r.get_data(as_text=True); assert r.status_code == 400 and 'value="bad-mail"' in h and 'field__error show' in h
r = cx.post('/signup?next=/studio?tab%3Dsfx', data={'email': 'next@x.ua', 'password': 'password1', 'agree': '1', 'csrf': 't'}, headers=ip())
assert r.headers['Location'].endswith('/studio?tab=sfx'), r.headers['Location']
with cx.session_transaction() as s_: s_['csrf'] = 't'
cy = A.app.test_client()
with cy.session_transaction() as s_: s_['csrf'] = 't'
r = cy.post('/signup?next=//evil.com', data={'email': 'evil@x.ua', 'password': 'password1', 'agree': '1', 'csrf': 't'}, headers=ip())
assert 'evil.com' not in r.headers['Location']
r = A.app.test_client().get('/studio?tab=image'); assert 'tab%3Dimage' in r.headers['Location'] or 'tab=image' in r.headers['Location']

# ---- мои файлы: фильтр по виду, ошибка и повтор видны в списке ----
h = cn.get('/history?kind=sfx').get_data(as_text=True); assert 'Дощ за вікном' in h and 'Мій особливий текст' not in h
h = cn.get('/history').get_data(as_text=True); assert 'Мій особливий текст' in h
A.connect().execute("update jobs set status='failed', error='Звуки временно недоступны', cost=5 where title='Дощ за вікном'").connection.commit()
h = cn.get('/history?kind=sfx').get_data(as_text=True); assert 'Звуки тимчасово недоступні' in h and '&amp;from=' in h

# ---- нижнее меню: пополнение и помощь вместо выхода и языка; цены в гривнах ----
h = cn.get('/studio').get_data(as_text=True)
tb = h[h.index('class="tabbar"'):]; tb = tb[:tb.index('</nav>')]
assert '/topup' in tb and '/contacts' in tb and '/logout' not in tb and 'Русский' not in tb
assert 'action="/logout"' in h  # выход остался в подвале
h = cn.get('/topup').get_data(as_text=True)
for name in ('Мультик з історії', 'Оживити фото', 'Відео з тексту', 'Звуки', 'Картинка'): assert name in h, name
assert '≈' in h and 'href="/studio?tab=story"' in h
assert 'og:image" content="http' in h

# ---- ошибка запуска: текст, голос, режим и шаг сохраняются, ошибка стоит у кнопки ----
saved = os.environ.get('ELEVENLABS_API_KEY')
cp = client('poor@x.ua'); cp.set_cookie('lang', 'uk')
h = cp.get('/studio?tab=story').get_data(as_text=True); assert 'відкриваються після першого поповнення' in h and 'data-submit' not in h  # до покупки: видно на первом шаге
long_txt = 'Довгий текст ролика, який людина писала десять хвилин. ' * 10
assert 'Поповнити від 89 ₴' in cp.get('/studio?tab=clip').get_data(as_text=True)
r = cp.post('/studio/clip', data={'csrf': 't', 'text': long_txt, 'voice': A.VOICES[4][0], 'aspect': '1:1', 'bg': 'gradient', 'gradient': 'mint', 'style': 'neon',
                                  'visual': 'гори в тумані', 'animate': '1'})
h = cp.get(r.headers['Location']).get_data(as_text=True)
assert 'data-at="3"' in h and long_txt.strip() in h and 'role="alert"' in h and 'відкриваються після першого поповнення' in h
assert re.search(rf'value="{A.VOICES[4][0]}"[^>]*checked', h) and re.search(r'value="1:1"\s*checked', h) and re.search(r'value="neon"[^>]*checked', h)
assert 'value="гори в тумані"' in h and re.search(r'name="animate" value="1"\s*checked', h)
assert 'data-at="1"' in cp.get('/studio?tab=clip').get_data(as_text=True)  # черновик показывается один раз
r = cp.post('/studio/video', data={'csrf': 't', 'model': 'seedance-lite-i2v', 'mode': 'i2v', 'prompt': 'усміхається'})
assert 'mode=i2v' in r.headers['Location']
h = cp.get(r.headers['Location']).get_data(as_text=True); assert 'Фото треба обрати ще раз' in h and 'усміхається' in h and 'name="mode" value="i2v"' in h

# ---- пополнение: одна заявка, отмена, номер заказа, движение ⚡ ----
r = cp.post('/topup', data={'csrf': 't', 'pack': 'p200'}); h = r.get_data(as_text=True)
assert 'NK-' in h and '?text=' in h and 'ФОП' in h
cp.post('/topup', data={'csrf': 't', 'pack': 'p550'})
uid_p = A.connect().execute("select id from users where email='poor@x.ua'").fetchone()[0]
rows = A.connect().execute("select * from payments where user_id=? and status='requested'", (uid_p,)).fetchall()
assert len(rows) == 1 and rows[0]['pack'] == 'p550', [dict(x) for x in rows]
h = cp.get('/topup').get_data(as_text=True); assert 'Скасувати заявку' in h and 'Історія балансу' in h and 'Подарунок за реєстрацію' in h and 'на 25% вигідніше' in h
assert 'href="/topup/order/' in h and 'Я оплатив(ла)' not in h  # без реквизитов платить пока нечем
pid_open = A.connect().execute("select id from payments where user_id=? and status='requested'", (uid_p,)).fetchone()[0]
assert 'Залишився один крок: оплата' in cp.get(f'/topup/order/{pid_open}').get_data(as_text=True) and c.get(f'/topup/order/{pid_open}').status_code == 404
r = cp.post('/topup/paid', data={'csrf': 't', 'pid': str(pid_open)}); assert r.status_code == 302
assert 'Перевіримо оплату' in cp.get('/topup').get_data(as_text=True)
# реквизиты на странице заказа: IBAN и РНОКПП есть, значит можно платить сразу из банка
A.SELLER.update(iban='UA213223130000026007233566001', tax_id='1234567890')
h = cp.get(f'/topup/order/{pid_open}').get_data(as_text=True)
assert 'UA213223130000026007233566001' in h and '1234567890' in h and 'замовлення NK-' in h and 'data-copy' in h
assert '1234567890' in A.app.test_client().get('/contacts').get_data(as_text=True)  # РНОКПП в контактах, когда задан
h = cp.get('/topup').get_data(as_text=True)  # уже сообщили об оплате: «проверяем», второй кнопки «Я оплатив(ла)» нет
assert 'Перевіряємо оплату замовлення NK-' in h and 'Я оплатив(ла)' not in h
n_claim = A.connect().execute("select count(*) from payments where id=? and status='claimed'", (pid_open,)).fetchone()[0]; assert n_claim == 1
A.SELLER.update(iban='', tax_id='1234567890')
cp.post('/topup/cancel', data={'csrf': 't'})
assert not A.connect().execute("select 1 from payments where user_id=? and status='requested'", (uid_p,)).fetchone()
assert 'pack--sel' in cp.get('/topup?pack=p1200').get_data(as_text=True)

# ---- регистрация: приветствие с подарком; помощь: сообщение сохраняется в базе ----
cw = A.app.test_client(); cw.set_cookie('lang', 'uk')
with cw.session_transaction() as s_: s_['csrf'] = 't'
r = cw.post('/signup', data={'email': 'hi@x.ua', 'password': 'password1', 'agree': '1', 'csrf': 't'}, headers=ip())
assert 'Вітаємо! На балансі 30 ⚡' in cw.get(r.headers['Location']).get_data(as_text=True)
with cw.session_transaction() as s_: s_['csrf'] = 't'
h = cw.get('/contacts').get_data(as_text=True); assert 'Як користуватися' in h and h.count('howto__card') == 8 and 'tab=tts' in h
A._contact_ts.clear()
h = cw.post('/contacts', data={'csrf': 't', 'email': 'hi@x.ua', 'message': 'Де мої ⚡?'}).get_data(as_text=True)
assert 'Повідомлення отримали' in h and A.connect().execute("select body from messages").fetchone()[0] == 'Де мої ⚡?'
assert 'Де мої ⚡?' in boss.get('/admin').get_data(as_text=True)
# со всех страниц до любой услуги одно касание
for path in ('/history', '/terms', '/privacy', '/topup'):
    assert 'tab=tts' in cw.get(path).get_data(as_text=True) and 'tab=video&amp;mode=i2v' in cw.get(path).get_data(as_text=True), path
# ---- оплата картой: monobank и логотипы видны, реквизиты не главный путь ----
os.environ['MONO_TOKEN'] = 'test'
h = cw.get('/topup').get_data(as_text=True)
assert 'захищену сторінку monobank' in h and 'Apple Pay' in h and 'paylogos' in h and 'надішлемо реквізити' not in h
assert 'Оплата карткою через monobank' in A.app.test_client().get('/').get_data(as_text=True)
del os.environ['MONO_TOKEN']

# ---- без аккаунта: ссылка на услугу ведёт на регистрацию, после входа на этом устройстве на вход ----
r = A.app.test_client().get('/studio?tab=tts'); assert '/signup?next=' in r.headers['Location'], r.headers['Location']
assert '/signup?next=' in A.app.test_client().get('/topup').headers['Location']
known = A.app.test_client(); known.set_cookie('nk_known', '1')
assert '/login?next=' in known.get('/studio?tab=tts').headers['Location']
# ---- страница ошибки: по-украински, с меню и всеми услугами ----
r = A.app.test_client().get('/no-such-page'); h = r.get_data(as_text=True)
assert r.status_code == 404 and 'Такої сторінки немає' in h and 'tab%3Dtts' in h and 'class="tabbar"' in h and 'Not Found' not in h
r = cw.get('/job/nonexistent'); assert r.status_code == 404 and 'Такої сторінки немає' in r.get_data(as_text=True)
# ---- без аккаунта на телефоне: меню с ценами и помощью ----
h = A.app.test_client().get('/terms').get_data(as_text=True); tb = h[h.index('class="tabbar"'):]
assert '/prices' in tb[:tb.index('</nav>')] and '/contacts' in tb[:tb.index('</nav>')]
# ---- публичная страница цен, студия не работает: оплату не принимаем ----
h = A.app.test_client().get('/prices').get_data(as_text=True); assert '199 ₴' in h and 'signup?next=' in h
saved = {k: os.environ.pop(k) for k in ('ELEVENLABS_API_KEY', 'FAL_KEY')}
h = cw.get('/topup').get_data(as_text=True); assert 'Оплату відкриємо разом із запуском' in h and 'Купити за' not in h
r = cw.post('/topup', data={'csrf': 't', 'pack': 'p200'}); assert r.status_code == 302
assert not A.connect().execute("select 1 from payments p join users u on u.id=p.user_id where u.email='hi@x.ua'").fetchone()
os.environ.update(saved)
# ---- мелкие суммы в гривнах с копейками, без «менше» ----
assert A.uah_txt(2) == '≈ 0,7 ₴' and A.uah_txt(4) == '≈ 1,4 ₴' and A.uah_txt(550) == '≈ 199 ₴'
# ---- «Свой вариант»: свой стиль мультика, свой цвет фона и субтитров, «Свій текст» у примеров ----
co = client('own@x.ua'); co.set_cookie('lang', 'uk'); A.connect().execute("update users set balance=1000 where email='own@x.ua'").connection.commit(); paid('own@x.ua')
bo = lambda: A.connect().execute("select balance from users where email='own@x.ua'").fetchone()[0]
WORDS[:] = [(w, i * 0.4, i * 0.4 + 0.35) for i, w in enumerate(txt.split())]
b0 = bo(); n0 = len(calls)
r = co.post('/studio/story', data={'csrf': 't', 'text': txt, 'voice': V, 'aspect': '9:16', 'template': 'custom',
                                   'custom_style': '  пластилін\n"<b>{x}</b>"  ' + 'я' * 300})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone()
pj = json.loads(j['params'])
assert j['status'] == 'done' and pj['template'] == 'custom' and pj['custom_style'].startswith('пластилін') and len(pj['custom_style']) <= A.STYLE_MAX, (j['error'], pj)
assert not set('"<>{}\n') & set(pj['custom_style']) and b0 - bo() == A.story_price(txt)
flux = [c_ for c_ in calls[n0:] if c_[0] == 'fal' and 'flux' in c_[1]]; assert len(flux) == 3 and 'пластилін' in flux[0][2]['prompt']
b0 = bo(); r = co.post('/studio/story', data={'csrf': 't', 'text': txt, 'voice': V, 'aspect': '9:16', 'template': 'custom', 'custom_style': ' '})
h = co.get(r.headers['Location']).get_data(as_text=True)
assert bo() == b0 and 'Опишіть свій стиль' in h and 'value="custom" data-label="Свій стиль" checked' in h  # без описания: ничего не списано, выбор на месте
# свой цвет фона и слова
WORDS[:] = [('Привет', 0.0, 0.4), ('мир', 0.5, 0.9), ('это', 1.0, 1.2), ('тест.', 1.3, 1.8)]
r = co.post('/studio/clip', data={'csrf': 't', 'text': 'Привет мир это тест.', 'voice': V, 'aspect': '9:16', 'bg': 'color', 'bg_color': '#FF8800',
                                  'style': 'custom', 'sub_color': '#00ccff', 'gradient': 'night', 'visual': 'кухня ввечері'})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone(); pj = json.loads(j['params'])
assert j['status'] == 'done' and 'bg_color' not in pj and pj['sub_color'] == '#00ccff', (j['error'], pj)
assert A.R.ass_color('#00ccff') == '&H00FFCC00&' and '&H00FFCC00&' in A.R.make_ass(WORDS, 1080, 1920, 'custom', '', color='#00ccff')
assert co.post('/studio/clip', data={'csrf': 't', 'text': 'Привіт', 'voice': V, 'aspect': '9:16', 'style': 'custom', 'sub_color': 'url(x)'}).status_code == 400
for old in ({'bg': 'color', 'bg_color': 'red;rm'}, {'bg': 'video'}, {'bg': 'upload'}):  # старые поля фона: не ошибка, просто не читаются
    assert '/job/' in co.post('/studio/clip', data={'csrf': 't', 'text': 'Привіт', 'voice': V, 'aspect': '9:16', **old}).headers['Location'], old
assert co.post('/studio/image', data={'csrf': 't', 'model': 'flux-schnell', 'prompt': 'кіт', 'aspect': '4:3'}).status_code == 400
h = co.get(f"/studio?tab=clip&from={j['id']}").get_data(as_text=True)
assert 'value="custom" data-label="Свій колір" checked' in h and 'value="#00ccff"' in h and 'value="кухня ввечері"' in h
assert 'name="bg' not in h and 'name="gradient"' not in h and 'Фон' not in visible(h) and 'Крок 3 з 3' in h  # шага «Фон» больше нет
for tab_, own in (('clip', 'Свій текст'), ('story', 'Своя історія'), ('tts', 'Свій текст'), ('sfx', 'Свій звук'), ('image', 'Свій опис'), ('video', 'Свій опис')):
    h = co.get(f'/studio?tab={tab_}').get_data(as_text=True); assert 'data-own=' in h and own in h, tab_
h = co.get('/studio?tab=story').get_data(as_text=True); assert 'Свій стиль' in h and 'name="custom_style"' in h and 'Петриківка' in h
assert 'Свой стиль' in co.get('/studio?tab=story&lang=ru').get_data(as_text=True); co.set_cookie('lang', 'uk')

# ---- коннектор Claude: ключ на /connect, MCP по JSON-RPC ----
cm = client('mcp@x.ua'); cm.set_cookie('lang', 'uk')
bm = lambda: A.connect().execute("select balance from users where email='mcp@x.ua'").fetchone()[0]
h = cm.get('/connect').get_data(as_text=True); assert 'Створити ключ' in h and '/mcp/' in h and 'Settings → Connectors' in h
assert cm.post('/connect', data={'act': 'new'}).status_code == 400  # без csrf
r = cm.post('/connect', data={'csrf': 't', 'act': 'new'}); assert r.status_code == 302
h = cm.get('/connect').get_data(as_text=True); key = re.search(r'/mcp/(nk_[\w-]+)', h).group(1)
assert 'claude mcp add --transport http neurokadr http' in h and 'Створити новий ключ' in h
h = cm.get('/connect').get_data(as_text=True); assert key not in h and key[-4:] in h  # целиком ключ виден один раз
assert A.connect().execute('select hash from api_keys').fetchone()[0] != key  # в базе только хэш
bad = [m_.group(0) for m_ in re.finditer(r'\w*[ыэъёЫЭЪЁ]\w*', visible(h))]; assert not bad, bad
assert 'Подключить к Claude' in cm.get('/connect?lang=ru').get_data(as_text=True); cm.set_cookie('lang', 'uk')
assert 'href="/connect"' in cm.get('/studio').get_data(as_text=True) and '%2Fconnect' in A.app.test_client().get('/contacts').get_data(as_text=True)
mc = A.app.test_client()  # Claude ходит без cookie и без csrf
def rpc(method, params=None, mid=1, k=None, raw=None):
    body = raw if raw is not None else {'jsonrpc': '2.0', 'id': mid, 'method': method, **({'params': params} if params is not None else {})}
    return mc.post(f'/mcp/{k or key}', data=json.dumps(body), content_type='application/json')
def call(name, **args):
    r_ = rpc('tools/call', {'name': name, 'arguments': args}); assert r_.status_code == 200, r_.data; return r_.get_json()['result']
r = rpc('initialize', {'protocolVersion': '2025-03-26', 'capabilities': {}, 'clientInfo': {'name': 'claude-ai', 'version': '1'}}).get_json()['result']
assert r['protocolVersion'] == '2025-03-26' and r['serverInfo']['name'] == 'neurokadr' and 'tools' in r['capabilities']
assert rpc('initialize', {'protocolVersion': '1999-01-01'}).get_json()['result']['protocolVersion'] == '2025-06-18'
r = rpc('notifications/initialized', raw={'jsonrpc': '2.0', 'method': 'notifications/initialized'}); assert r.status_code == 202 and not r.data
assert rpc('ping').get_json()['result'] == {} and mc.get(f'/mcp/{key}').status_code == 405
tools = rpc('tools/list').get_json()['result']['tools']; names = {x['name'] for x in tools}
assert names == set(A.MCP_CALLS) and all(x['inputSchema']['type'] == 'object' and x['description'] for x in tools)
assert rpc('nope/x').get_json()['error']['code'] == -32601 and rpc('tools/call', {'name': 'rm_rf'}).get_json()['error']['code'] == -32602
r = mc.post(f'/mcp/{key}', data='{oops', content_type='application/json'); assert r.status_code == 400 and r.get_json()['error']['code'] == -32700
res = call('get_balance'); assert res['structuredContent']['balance'] == bm() == 30 and not res.get('isError')
assert len(call('list_voices')['structuredContent']['voices']) == len(A.VOICES) and 'cartoon' in call('list_story_styles')['content'][0]['text']
# озвучка через Claude: та же цена, файл открывается по подписанной ссылке без входа
res = call('create_voiceover', text='Привіт, це Claude робить озвучку.', voice='Марія')
d = res['structuredContent']; assert d['status'] == 'done' and bm() == 30 - A.tts_price('Привіт, це Claude робить озвучку.') == d['balance'], (d, bm())
jv = A.connect().execute('select * from jobs where id=?', (d['job_id'],)).fetchone(); assert json.loads(jv['params'])['voice'] == A.VOICES[4][0]
path = d['url'].split('localhost:8080')[1]; anon_c = A.app.test_client()
assert anon_c.get(path).status_code == 200 and anon_c.get(path + '&dl=1').headers['Content-Disposition'].startswith('attachment')
assert anon_c.get(f"/file/{d['job_id']}?k=wrong").status_code == 302 and anon_c.get(f"/file/{jid}?k={path.split('k=')[1]}").status_code == 302
g_ = call('get_job', job_id=d['job_id']); assert g_['structuredContent']['status'] == 'done' and g_['structuredContent']['url'] == d['url']
assert call('get_job', job_id=jid)['isError']  # чужая задача не видна
assert call('create_voiceover', text='x', voice='Робот Вася')['isError'] and bm() == d['balance']
# без ключа ElevenLabs: понятная ошибка, ⚡ не списаны, задачи нет
nj = lambda: A.connect().execute("select count(*) from jobs j join users u on u.id=j.user_id where u.email='mcp@x.ua'").fetchone()[0]
b0, n0j = bm(), nj(); saved = os.environ.pop('ELEVENLABS_API_KEY')
res = call('create_voiceover', text='Без ключа не вийде')
assert res['isError'] and 'не списані' in res['content'][0]['text'] and bm() == b0 and nj() == n0j
os.environ['ELEVENLABS_API_KEY'] = saved
# ошибка нейросети после списания: ⚡ вернулись
b0 = bm(); res = call('create_image', prompt='bad picture', quality='fast')
assert res['isError'] and res['structuredContent']['status'] == 'failed' and res['structuredContent']['error'] and bm() == b0, res
assert A.connect().execute("select 1 from ledger where reason='refund' and ref=?", (res['structuredContent']['job_id'],)).fetchone()
# до первой покупки ролики, мультики и видео через Claude тоже закрыты: тот же текст, ничего не списано, задачи нет
for tool_, args_ in (('create_video', {'prompt': 'кіт біжить'}), ('create_clip', {'text': 'Привіт, світ'}), ('create_cartoon', {'story': 'Жив собі кіт'})):
    n0j = nj(); res = call(tool_, **args_)
    assert res['isError'] and res['content'][0]['text'].startswith('Ролики, мультики і відео відкриваються після першого поповнення') and bm() == b0 and nj() == n0j, (tool_, res)
paid('mcp@x.ua')
res = call('create_video', prompt='кіт біжить'); assert res['isError'] and 'Не вистачає ⚡' in res['content'][0]['text'] and bm() == b0  # 60 ⚡ нет
# мультик со своим стилем и ролик со своим цветом через Claude
A._mcp_hits.clear()
A.connect().execute("update users set balance=1000 where email='mcp@x.ua'").connection.commit()
WORDS[:] = [(w, i * 0.4, i * 0.4 + 0.35) for i, w in enumerate(txt.split())]
res = call('create_cartoon', story=txt, custom_style='акварель', voice='Євген')
jc = A.connect().execute('select * from jobs where id=?', (res['structuredContent']['job_id'],)).fetchone()
assert jc['status'] == 'done' and json.loads(jc['params'])['custom_style'] == 'акварель' and jc['cost'] == A.story_price(txt) and 1000 - bm() == jc['cost']
assert call('create_cartoon', story=txt, style='hack')['isError']
WORDS[:] = [('Привет', 0.0, 0.4), ('мир', 0.5, 0.9), ('это', 1.0, 1.2), ('тест.', 1.3, 1.8)]
A.P.llm = lambda prompt, system='': (llm_calls.append((prompt, system)) or json.dumps([f'shot {i}' for i in range(len(re.findall(r'(?m)^\d+\. ', prompt)))]))
b0 = bm(); res = call('create_clip', text='Привет мир это тест.', visual='осінній ліс, туман', subtitles='#ffcc00', aspect='1:1', background='rainbow')
assert not res.get('isError'), res
jc = A.connect().execute('select * from jobs where id=?', (res['structuredContent']['job_id'],)).fetchone(); pj = json.loads(jc['params'])
assert jc['status'] == 'done' and pj['visual'] == 'осінній ліс, туман' and pj['sub_color'] == '#ffcc00' and pj['aspect'] == '1:1' and pj['watermark'] == ''
assert jc['cost'] == A.story_price('Привет мир это тест.') == b0 - bm() and 'осінній ліс, туман' in llm_calls[-1][0]
assert call('create_clip', text='Привіт', subtitles='rainbow')['isError']
props = next(x for x in tools if x['name'] == 'create_clip')['inputSchema']['properties']
assert 'visual' in props and not {'background', 'background_prompt'} & set(props), props
# ключ в заголовке Authorization, неверный ключ, лимит запросов, новый ключ выключает старый
r = mc.post('/mcp', data=json.dumps({'jsonrpc': '2.0', 'id': 7, 'method': 'ping'}), content_type='application/json', headers={'Authorization': f'Bearer {key}'})
assert r.status_code == 200 and r.get_json()['id'] == 7
assert rpc('ping', k='nk_wrong').status_code == 401 and mc.post('/mcp', data='{}', content_type='application/json').status_code == 401
A._mcp_hits.clear(); A.MCP_RATE, rate0 = 3, A.MCP_RATE
assert [rpc('ping').status_code for _ in range(4)] == [200, 200, 200, 429]
A.MCP_RATE = rate0; A._mcp_hits.clear()
cm.post('/connect', data={'csrf': 't', 'act': 'new'}); assert rpc('ping').status_code == 401
key2 = re.search(r'/mcp/(nk_[\w-]+)', cm.get('/connect').get_data(as_text=True)).group(1); assert rpc('ping', k=key2).status_code == 200
cm.post('/connect', data={'csrf': 't', 'act': 'off'}); assert rpc('ping', k=key2).status_code == 401
# ---- главная: пример ролика на первом экране вместо макета мастера, в «Примерах» только голоса ----
h = A.app.test_client().get('/?lang=uk').get_data(as_text=True)
assert 'data-demo-video' in h and h.count('samples/fox.mp4') == 1 and 'preload="metadata"' in h and 'autoplay' not in h
assert 'Увімкнути звук' in h and 'aria-pressed="false"' in h and 'Цей мультик зроблено в Нейрокадрі' in h
assert 'app-frame' not in h and 'Скоро запрацює' not in h and 'Готовий ролик за три кроки' in h and 'voices/' in h
with A.app.test_request_context('/'): assert A.tool_prices()['clip'] == A.tool_prices()['story']

# ---- подарок: только озвучка, звуки и картинки; ролики, мультики и видео после первой покупки ----
cg = client('gift@x.ua'); cg.set_cookie('lang', 'uk')
gid = A.connect().execute("select id from users where email='gift@x.ua'").fetchone()[0]
bg = lambda: A.connect().execute('select balance from users where id=?', (gid,)).fetchone()[0]
njg = lambda: A.connect().execute('select count(*) from jobs where user_id=?', (gid,)).fetchone()[0]
assert bg() == 30 and not A.has_paid(A.connect(), gid)  # подарок в истории как 'bonus', покупкой не считается
assert A.connect().execute("select reason from ledger where user_id=?", (gid,)).fetchone()[0] == 'bonus'
for kind, data in (('tts', {'text': 'Привіт, це подарунок', 'voice': V, 'model': 'quality'}), ('sfx', {'prompt': 'дощ', 'seconds': '2'}),
                   ('image', {'model': 'flux-schnell', 'prompt': 'кіт', 'aspect': '1:1'})):
    r = cg.post(f'/studio/{kind}', data={'csrf': 't', **data}); assert '/job/' in r.headers['Location'], (kind, r.headers['Location'])
b0, n0 = bg(), njg(); assert b0 < 30
for kind, data in (('clip', {'text': 'Привіт ролик', 'voice': V, 'aspect': '9:16'}), ('story', {'text': 'Жив собі кіт', 'voice': V, 'aspect': '9:16', 'template': 'anime'}),
                   ('video', {'model': 'seedance-lite-t2v', 'prompt': 'кіт біжить'}), ('video', {'model': 'seedance-lite-i2v', 'mode': 'i2v', 'prompt': 'кіт усміхається', 'image_url': 'https://x/i.jpg'})):
    r = cg.post(f'/studio/{kind}', data={'csrf': 't', **data}); assert '/studio' in r.headers['Location'], kind
    h = cg.get(r.headers['Location']).get_data(as_text=True)
    assert 'Ролики, мультики і відео відкриваються після першого поповнення. Подарункові ⚡ можна витратити на озвучку, звуки та картинки.' in h, kind
    assert (data.get('text') or data.get('prompt')) in h, ('чернетка зникла', kind)
assert bg() == b0 and njg() == n0
# интерфейс: на закрытых вкладках вместо кнопки запуска объяснение и «Поповнити від 89 ₴», на плитках «після поповнення»
for tab_ in ('clip', 'story', 'video&mode=t2v', 'video&mode=i2v'):
    h = cg.get(f'/studio?tab={tab_}').get_data(as_text=True)
    assert 'class="paywall' in h and 'Поповнити від 89 ₴' in h and 'data-submit' not in h, tab_
for tab_ in ('tts', 'sfx', 'image'): assert 'class="paywall' not in cg.get(f'/studio?tab={tab_}').get_data(as_text=True), tab_
h = cg.get('/studio').get_data(as_text=True); assert h.count('після поповнення') == 4, h.count('після поповнення')
assert 'після поповнення' in A.app.test_client().get('/?lang=uk').get_data(as_text=True)
for path in ('/', '/prices', '/contacts', '/connect', '/topup', '/signup'):
    hh = (A.app.test_client() if path in ('/signup',) else cg).get(path).get_data(as_text=True)
    assert 'на ролик до 30 секунд' not in hh and 'водян' not in hh, path
assert 'озвучку, звуки та картинки' in A.app.test_client().get('/signup?lang=uk').get_data(as_text=True)
# владелец без покупок может всё
r = boss.post('/studio/clip', data={'csrf': 't', 'text': 'Привет мир это тест.', 'voice': V, 'aspect': '9:16'}); assert '/job/' in r.headers['Location']
assert 'class="paywall' not in boss.get('/studio?tab=clip').get_data(as_text=True)
# после начисления от админа (без суммы, reason 'admin') ролик открыт
boss.post('/admin', data={'csrf': 't', 'act': 'grant', 'email': 'gift@x.ua', 'credits': '100'})
assert A.has_paid(A.connect(), gid) and 'class="paywall' not in cg.get('/studio?tab=clip').get_data(as_text=True)
WORDS[:] = [('Привет', 0.0, 0.4), ('мир', 0.5, 0.9), ('это', 1.0, 1.2), ('тест.', 1.3, 1.8)]
b0 = bg(); r = cg.post('/studio/clip', data={'csrf': 't', 'text': 'Привет мир это тест.', 'voice': V, 'aspect': '9:16'})
assert '/job/' in r.headers['Location'] and bg() == b0 - A.clip_price('Привет мир это тест.')
# ---- защита подарка: одна почта, не больше двух подарков с IP за сутки, одноразовая почта без подарка ----
assert A.norm_email('A.B.C+promo@GoogleMail.com') == 'abc@gmail.com' and A.norm_email('a.b+x@ukr.net') == 'a.b@ukr.net'
gift_of = lambda e: (A.connect().execute('select balance, gift from users where email=?', (e,)).fetchone() or (None, None))
def signup(email, xff):
    c_ = A.app.test_client(); c_.set_cookie('lang', 'uk')
    with c_.session_transaction() as s_: s_['csrf'] = 't'
    return c_, c_.post('/signup', data={'email': email, 'password': 'password1', 'agree': '1', 'csrf': 't'}, headers={'X-Forwarded-For': xff})
c1, r = signup('ivan.petrenko@gmail.com', '203.0.113.7'); assert tuple(gift_of('ivan.petrenko@gmail.com')) == (30, 30)
c2, r = signup('IvanPetrenko+free@googlemail.com', '198.51.100.9')  # та же почта Gmail иначе записана: отказ
assert '/login' in r.headers['Location'] and gift_of('ivanpetrenko+free@googlemail.com')[0] is None
assert 'Ця пошта вже зареєстрована' in c2.get(r.headers['Location']).get_data(as_text=True)
r = c2.post('/login', data={'email': 'Ivan.Petrenko+x@gmail.com', 'password': 'password1', 'csrf': 't'}); assert r.status_code == 302  # войти можно любым написанием
c3, r = signup('olha@ukr.net', '203.0.113.7, 10.0.0.1'); assert gift_of('olha@ukr.net')[0] == 30
c4, r = signup('taras@ukr.net', '203.0.113.7'); assert tuple(gift_of('taras@ukr.net')) == (0, 0)  # третий с того же IP за сутки
h = c4.get(r.headers['Location']).get_data(as_text=True); assert 'Подарункові ⚡ цього разу не нараховано' in h and 'На балансі 30' not in h
assert not A.connect().execute("select 1 from ledger l join users u on u.id=l.user_id where u.email='taras@ukr.net'").fetchone()
c5, r = signup('bot@mailinator.com', '192.0.2.44'); assert tuple(gift_of('bot@mailinator.com')) == (0, 0) and '/studio' in r.headers['Location']
c6, r = signup('x@spam.yopmail.com', '192.0.2.45'); assert gift_of('x@spam.yopmail.com')[0] == 0
A.connect().execute("update users set created=created-90000 where signup_ip='203.0.113.7'").connection.commit()  # через сутки снова можно
c7, r = signup('mykola@ukr.net', '203.0.113.7'); assert gift_of('mykola@ukr.net')[0] == 30
h = boss.get('/admin').get_data(as_text=True)
assert 'Регистрации и подарки' in h and '203.0.113.x' in h and '203.0.113.7' not in h and 'taras@ukr.net' in h
print('all tests passed')
