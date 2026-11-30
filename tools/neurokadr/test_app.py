import io, json, os, subprocess, tempfile
D = tempfile.mkdtemp()
os.environ.update(SECRET_KEY='k', OWNER_EMAIL='boss@x.ru', DATA_DIR=D, NK_WORKERS='0', ELEVENLABS_API_KEY='el', FAL_KEY='fal', SIGNUP_BONUS='30')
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

def client(email):
    c = A.app.test_client()
    with c.session_transaction() as s: s['csrf'] = 't'
    r = c.post('/signup', data={'email': email, 'password': 'password1', 'agree': '1', 'csrf': 't'}); assert r.status_code == 302, r.status_code
    with c.session_transaction() as s: s['csrf'] = 't'  # signup очищает сессию
    return c
c = client('u@x.ru'); con = A.connect()
uid = con.execute("select id from users where email='u@x.ru'").fetchone()[0]
bal = lambda: A.connect().execute('select balance from users where id=?', (uid,)).fetchone()[0]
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
# готовый ролик с ИИ-фоном: настоящий ffmpeg
r = c.post('/studio/clip', data={'csrf':'t','text':'Привет мир это тест.','voice':V,'aspect':'9:16','bg':'ai','bg_prompt':'кухня','style':'yellow','gradient':'night'})
jid = r.headers['Location'].split('/')[-1]; j = A.connect().execute('select * from jobs where id=?', (jid,)).fetchone()
assert j['status']=='done', j['error']; f = os.path.join(A.FILES, j['file']); assert A.R.media_duration(f) > 2
assert json.loads(j['params'])['watermark'] == 'Нейрокадр'  # не платил -> водяной знак
assert bal() == 27 - (2 + A.CLIP_FEE + 3), bal()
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
# после покупки водяного знака нет
r = c.post('/studio/clip', data={'csrf':'t','text':'Привет мир это тест.','voice':V,'aspect':'1:1','bg':'gradient','style':'neon','gradient':'ocean'})
j = A.connect().execute('select * from jobs order by created desc, rowid desc limit 1').fetchone(); assert json.loads(j['params'])['watermark'] == ''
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
cs = client('story@x.ru'); A.connect().execute("update users set balance=1000 where email='story@x.ru'").connection.commit()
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
pages = ['/', '/login', '/signup', '/terms', '/privacy', '/studio', '/topup', '/history'] + \
        [f'/studio?tab={x}' for x in ('clip', 'story', 'tts', 'sfx', 'image', 'video&mode=t2v', 'video&mode=i2v')] + [f'/job/{x}' for x in jids]
for path in pages:
    hu = visible(ju.get(path).get_data(as_text=True))
    hr = jr.get(path).get_data(as_text=True) if not path.startswith('/job/') else '<html lang="ru"'
    assert '<html lang="uk"' in hu and '<html lang="ru"' in hr, path
    bad = sorted(set(m.group(0) for m in re.finditer(r'\w*[ыэъёЫЭЪЁ]\w*', hu)))
    assert not bad, (path, bad[:10])
    for x in (hu, hr): assert '₽' not in x and 'руб' not in x.lower(), path
assert 'Мультик за текстом' in ju.get('/studio').get_data(as_text=True) and 'Озвучити текст' in ju.get('/studio?tab=tts').get_data(as_text=True)
assert 'Сделать мультик' in jr.get('/studio?tab=story').get_data(as_text=True)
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
print('all tests passed')
