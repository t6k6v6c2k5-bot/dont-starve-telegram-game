import hashlib, hmac, json, os, tempfile
os.environ.update(IG_USER_ID='1784', IG_TOKEN='x', APP_SECRET='s3cret', VERIFY_TOKEN='vt',
                  DB_PATH=os.path.join(tempfile.mkdtemp(), 't.db'))
import app as A
calls=[]
A.graph_post=lambda path,payload: calls.append((path,payload)) or {}
c=A.app.test_client()
def post(body):
    raw=json.dumps(body).encode()
    sig='sha256='+hmac.new(b's3cret',raw,hashlib.sha256).hexdigest()
    return c.post('/webhook',data=raw,headers={'X-Hub-Signature-256':sig,'Content-Type':'application/json'})
assert c.get('/webhook?hub.mode=subscribe&hub.verify_token=vt&hub.challenge=42').data==b'42'
assert c.get('/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42').status_code==403
assert c.post('/webhook',data=b'{}',headers={'X-Hub-Signature-256':'sha256=bad'}).status_code==403
ev=lambda cid,text,uid='999',media='18149687611573471':{'entry':[{'changes':[{'field':'comments','value':{'id':cid,'text':text,'from':{'id':uid,'username':'u'},'media':{'id':media}}}]}]}
post(ev('c1','Клод'));                       assert len(calls)==2 and 'smartest-tv' in calls[0][1]['message']['text'] and 'telegra.ph' in calls[0][1]['message']['text'], calls
post(ev('c1','Клод'));                       assert len(calls)==2   # duplicate ignored
post(ev('c2','класс видео'));                assert len(calls)==2   # no keyword
post(ev('c3','КЛОД','1784'));                assert len(calls)==2   # own comment
post(ev('c4','claude пожалуйста',media='unknown')); assert calls[-2][1]['message']['text'].count('t.me/ya_promptik')==2
post({'entry':[{'messaging':[{'sender':{'id':'55'},'message':{'mid':'m1','text':'клод'}}]}]}); assert calls[-1][1]['recipient']=={'id':'55'}
print('all tests passed', len(calls), 'graph calls')
