import asyncio,edge_tts,json,os,re,subprocess,time
T=[l.strip() for l in open('lines.txt')]
async def syn(t,p):
    w=[];d=b''
    async for c in edge_tts.Communicate(t,'ru-RU-DmitryNeural',rate='+0%',boundary='WordBoundary').stream():
        if c['type']=='audio':d+=c['data']
        elif c['type']=='WordBoundary':w.append(dict(text=c['text'],start=c['offset']/1e7,end=(c['offset']+c['duration'])/1e7))
    assert d;open(p+'.mp3','wb').write(d);json.dump(w,open(p+'.json','w'),ensure_ascii=False)
os.makedirs('vp',exist_ok=True)
jobs=[(i,k,s) for i,l in enumerate(T) if not os.path.exists(f'v/{i:02d}/words_raw.json') for k,s in enumerate(re.split(r'(?<=[.!?])\s+',l))]
async def main():
    sem=asyncio.Semaphore(2)
    async def one(i,k,s):
        p=f'vp/{i}_{k}'
        for a in range(60):
            if os.path.exists(p+'.json'):break
            async with sem:
                try:await asyncio.wait_for(syn(s,p),25);print('ok',p,a,flush=True)
                except Exception as e:pass
            await asyncio.sleep(1.5)
    await asyncio.gather(*[one(*j) for j in jobs])
asyncio.run(main())
for i,l in enumerate(T):
    if os.path.exists(f'v/{i:02d}/words_raw.json'):continue
    off=0;W=[];fs=[]
    for k,s in enumerate(re.split(r'(?<=[.!?])\s+',l)):
        p=f'vp/{i}_{k}';d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p+'.mp3']))
        W+=[dict(text=w['text'],start=w['start']+off,end=w['end']+off) for w in json.load(open(p+'.json'))];fs.append(p+'.mp3');off+=d+.15
    a=sum((['-i',f] for f in fs),[]);n=len(fs)
    subprocess.run(['ffmpeg','-v','error','-y',*a,'-filter_complex',''.join(f'[{j}]apad=pad_dur=0.15[a{j}];' for j in range(n))+''.join(f'[a{j}]' for j in range(n))+f'concat=n={n}:v=0:a=1','-b:a','128k',f'v/{i:02d}/voice_raw.mp3'],check=True)
    json.dump(dict(words=W),open(f'v/{i:02d}/words_raw.json','w'),ensure_ascii=False);print('line',i,'done',flush=True)
