# журнал живого сайта: python3 logs.py <минут назад> [regex]. Без IP, координат и заголовков
import os,json,sys,time,re,urllib.request,ssl
A=os.environ['CLOUDFLARE_ACCOUNT_ID'];now=int(time.time()*1000);frm=now-int(float(sys.argv[1])*60000);rx=re.compile(sys.argv[2]) if len(sys.argv)>2 else None
ev={};off=None
for _ in range(12):
    b={"queryId":"q","view":"events","limit":1000,"timeframe":{"from":frm,"to":now},"parameters":{"datasets":["cloudflare-workers"],"filters":[{"key":"$metadata.service","operation":"eq","type":"string","value":"dvorik"}]}}
    if off:b["offset"]=off
    r=urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{A}/workers/observability/telemetry/query',json.dumps(b).encode(),{'content-type':'application/json','user-agent':'curl/8'})
    e=json.load(urllib.request.urlopen(r,timeout=40))['result']['events']['events'];n=len(ev)
    for x in e: ev[x['$metadata']['id']]=x
    if len(e)<1000 or len(ev)==n:break
    off=e[-1]['$metadata']['id']
for x in sorted(ev.values(),key=lambda x:x['timestamp']):
    w=x['$workers'];q=(w.get('event')or{}).get('request')or{};cf=q.get('cf')or{};h=q.get('headers')or{};ua=h.get('user-agent','')
    m=x['source'].get('message') if isinstance(x['source'],dict) else x['source'];m=m if isinstance(m,str) else json.dumps(x['source'],ensure_ascii=False)
    m=re.sub(r'(tgWebAppData|token|init|hash)=[^&\s]+',r'\1=…',m).replace('https://dvorik.vladgol2284.workers.dev','')
    l=f"{time.strftime('%H:%M:%S',time.gmtime(x['timestamp']/1000))}.{x['timestamp']%1000:03d} {w.get('eventType','')} {w.get('entrypoint','')} {(w.get('durableObjectId')or'')[:6]} {w.get('outcome','')} {((w.get('event')or{}).get('response')or{}).get('status','')} {cf.get('country','')} {'iOS' if 'iPhone' in ua else 'And' if 'Android' in ua else ua[:12]} {','.join((w.get('event')or{}).get('rpcMethods',[]))} {m[:260]}"
    if not rx or rx.search(l):print(l)
