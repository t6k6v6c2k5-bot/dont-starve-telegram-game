import hashlib, hmac, json, os, re, tempfile
os.environ.update(SECRET_KEY='k', OWNER_EMAIL='me@x.ru', IG_APP_ID='1', IG_APP_SECRET='sec', IG_VERIFY_TOKEN='vt',
                  BASE_URL='http://t', FB_CONFIG_ID='cfg', IGPW_POLLER='0', DB_PATH=os.path.join(tempfile.mkdtemp(), 't.db'))
import app as A
sent=[]
class R:
    def __init__(s,d,code=200): s.d=d; s.status_code=code; s.text=json.dumps(d)
    def json(s): return s.d
def fake_get(url,**k):
    if 'getMe' in url: return R({'ok':True,'result':{'id':777,'username':'demo_bot'}})
    return R({})
def fake_post(url,**k):
    sent.append((url,k.get('json') or k.get('data')))
    return R({'ok':True})
A.requests.get=fake_get; A.requests.post=fake_post
c=A.app.test_client()
def csrf():
    with c.session_transaction() as s: s.setdefault('csrf','tok'); return s['csrf']
# signup owner
r=c.post('/signup',data={'email':'me@x.ru','password':'password1','csrf':csrf()}); assert r.status_code==302
assert 'Владелец' in c.get('/app').get_data(as_text=True)
# csrf enforced
assert c.post('/connect/telegram',data={'token':'x'}).status_code==400
# connect telegram
tok='123456:'+'A'*35
c.post('/connect/telegram',data={'token':tok,'csrf':csrf()})
assert any('setWebhook' in u for u,_ in sent)
con=A.raw_db(); ch=con.execute("select * from channels where kind='telegram'").fetchone(); assert ch['name']=='@demo_bot'
# automation
c.post('/app/automation/new',data={'csrf':csrf(),'channel_id':ch['id'],'title':'t','keywords':'клод, гайд','dm_text':'Держи ссылку','public_replies':'ok','active':'1','media_id':'start'})
a=con.execute('select * from automations').fetchone(); assert a and a['keywords']=='клод, гайд'
# tg webhook: wrong secret, then match, then duplicate, then /start
assert c.post(f'/tg/{ch["hook"]}',json={},headers={'X-Telegram-Bot-Api-Secret-Token':'bad'}).status_code==403
H={'X-Telegram-Bot-Api-Secret-Token':ch['hook']}
n=len(sent); c.post(f'/tg/{ch["hook"]}',json={'update_id':1,'message':{'text':'Хочу ГАЙД','chat':{'id':5}}},headers=H); assert len(sent)==n+1 and sent[-1][1]['text']=='Держи ссылку'
c.post(f'/tg/{ch["hook"]}',json={'update_id':1,'message':{'text':'Хочу ГАЙД','chat':{'id':5}}},headers=H); assert len(sent)==n+1
c.post(f'/tg/{ch["hook"]}',json={'update_id':2,'message':{'text':'/start','chat':{'id':6}}},headers=H); assert len(sent)==n+2
c.post(f'/tg/{ch["hook"]}',json={'update_id':3,'message':{'text':'привет','chat':{'id':6}}},headers=H); assert len(sent)==n+2
# instagram channel + webhook
con.execute("insert into channels(user_id,kind,ext_id,name,token,created) values(1,'instagram','178','@ya','igt',0)"); con.commit()
ig=con.execute("select id from channels where kind='instagram'").fetchone()['id']
con.execute("insert into automations(user_id,channel_id,title,keywords,media_id,public_replies,dm_text,active,created) values(1,?,?,?,?,?,?,1,0)",(ig,'ig','клод','M1','Отправил','Ссылка')); con.commit()
assert c.get('/webhook/instagram?hub.mode=subscribe&hub.verify_token=vt&hub.challenge=9').data==b'9'
def igpost(body):
    raw=json.dumps(body).encode(); sig='sha256='+hmac.new(b'sec',raw,hashlib.sha256).hexdigest()
    return c.post('/webhook/instagram',data=raw,headers={'X-Hub-Signature-256':sig})
ev=lambda cid,txt,media='M1',uid='9':{'entry':[{'id':'178','changes':[{'field':'comments','value':{'comment_id':cid,'text':txt,'from':{'id':uid,'username':'u'},'media':{'id':media}}}]}]}
n=len(sent); igpost(ev('c1','КЛОД!')); assert len(sent)==n+2 and sent[n][1]['recipient']=={'comment_id':'c1'}
igpost(ev('c1','КЛОД!')); assert len(sent)==n+2
igpost(ev('c2','клод','OTHER')); assert len(sent)==n+2      # other post
igpost(ev('c3','клод','M1','178')); assert len(sent)==n+2   # own comment
assert c.post('/webhook/instagram',data=b'{}',headers={'X-Hub-Signature-256':'sha256=0'}).status_code==403
# free user limits + isolation
c2=A.app.test_client()
with c2.session_transaction() as s: s['csrf']='t2'
c2.post('/signup',data={'email':'u@x.ru','password':'password2','csrf':'t2'})
assert 'Старт' in c2.get('/app').get_data(as_text=True)
assert c2.get(f'/app/automation/{a["id"]}').status_code==404
assert c.get('/').status_code==200 and c.get('/privacy').status_code==200
# oauth redirect uses facebook dialog with config_id
r=c.get('/connect/instagram'); assert 'facebook.com/dialog/oauth' in r.headers['Location'] and 'config_id=cfg' in r.headers['Location']
# ---- igpw: login flow with 2FA code + polling ----
import time as _t, datetime as _dt, types
from instagrapi.exceptions import TwoFactorRequired
calls=[]
class FakeCl:
    user_id=4242
    def __init__(s): s.delay_range=None; s.challenge_code_handler=None
    def set_proxy(s,p): calls.append(('proxy',p))
    def login(s,u,p,verification_code=''):
        if not verification_code and not getattr(s,'_settings',None): raise TwoFactorRequired('2fa')
        calls.append(('login',u,verification_code)); return True
    def get_settings(s): return {'sess':1}
    def set_settings(s,x): s._settings=x
    def user_medias_v1(s,uid,n): return [types.SimpleNamespace(id='M_1',pk=1,taken_at=_dt.datetime.now(_dt.timezone.utc))]
    def media_comments(s,mid,amount=30):
        now=_dt.datetime.now(_dt.timezone.utc)
        U=lambda pk,n: types.SimpleNamespace(pk=pk,username=n)
        return [types.SimpleNamespace(pk=11,text='хочу КЛОД',user=U(5,'bob'),created_at_utc=now),
                types.SimpleNamespace(pk=12,text='клод',user=U(4242,'me'),created_at_utc=now),
                types.SimpleNamespace(pk=13,text='клод',user=U(6,'old'),created_at_utc=now-_dt.timedelta(days=3)),
                types.SimpleNamespace(pk=14,text='привет',user=U(7,'x'),created_at_utc=now)]
    def direct_send(s,t,user_ids): calls.append(('dm',t,user_ids))
    def media_comment(s,mid,t,replied_to_comment_id): calls.append(('reply',mid,replied_to_comment_id))
A.igpw._client=lambda proxy='': FakeCl()
A.igpw.time=types.SimpleNamespace(time=_t.time, sleep=lambda *_: None)
r=c.post('/connect/igpw',data={'csrf':csrf(),'username':'@ya.promptik','password':'pw'}); assert r.status_code==302
for _ in range(50):
    if A.igpw.LOGINS[1]['status']=='need_code': break
    _t.sleep(0.05)
assert 'двухфактор' in c.get('/connect/igpw/status').get_data(as_text=True)
c.post('/connect/igpw/status',data={'csrf':csrf(),'code':' 123456 '})
for _ in range(300):
    if A.igpw.LOGINS[1]['status'] in ('ok','error'): break
    _t.sleep(0.05)
assert ('login','ya.promptik','123456') in calls
r=c.get('/connect/igpw/status'); assert r.status_code==302
ch=con.execute("select * from channels where kind='igpw'").fetchone(); assert ch['ext_id']=='4242' and json.loads(ch['token'])['password']=='pw'
con.execute("update channels set created=? where id=?",(int(_t.time())-3600,ch['id']))
con.execute("insert into automations(user_id,channel_id,title,keywords,media_id,public_replies,dm_text,active,created) values(1,?,?,?,?,?,?,1,0)",(ch['id'],'p','клод','','Лови','Ссылка тут')); con.commit()
work=A._igpw_work(); assert len([w for w in work if w[0]['kind']=='igpw'])==1
kw=dict(record=A.record,within_limit=A._igpw_within,matches=A.matches,
        save=lambda cid,tok: A._igpw_exec('UPDATE channels SET token=? WHERE id=?',(tok,cid)),
        set_status=lambda cid,st: A._igpw_exec('UPDATE channels SET hook=? WHERE id=?',(st,cid)))
for chx,autos in work:
    if chx['kind']=='igpw': n1=A.igpw.poll_channel(chx,autos,**kw)
assert n1==1 and ('dm','Ссылка тут',[5]) in calls and ('reply','M_1',11) in calls
assert not any(x[0]=='dm' and x[2]!=[5] for x in calls)
for chx,autos in A._igpw_work():
    if chx['kind']=='igpw': assert A.igpw.poll_channel(chx,autos,**kw)==0   # dedup
assert 'Instagram' in c.get('/app').get_data(as_text=True)
print('all tests passed')
