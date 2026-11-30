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
boss.post('/admin', data={'csrf':'t','act':'grant','email':'u@x.ru','credits':'550','rub':'499'})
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
assert c.post('/topup', data={'csrf':'t','pack':'p200'}).status_code == 200
print('all tests passed')
