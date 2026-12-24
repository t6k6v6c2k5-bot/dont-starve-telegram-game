import asyncio,edge_tts,os,sys
d=sys.argv[1];J=[l.rstrip('\n').split('|') for l in open(f'{d}/say.txt') if l.strip()]
async def main():
    sem=asyncio.Semaphore(3)
    async def one(i,j):
        p=f'{d}/vp/{i:02d}.mp3';err=''
        for a in range(600):
            if os.path.exists(p):return
            async with sem:
                try:
                    b=b''
                    async def go():
                        nonlocal b
                        async for c in edge_tts.Communicate(j[3],'ru-RU-DmitryNeural',rate=j[1],pitch=j[2]).stream():
                            if c['type']=='audio':b+=c['data']
                    await asyncio.wait_for(go(),7)
                    if b:open(p,'wb').write(b)
                except Exception as e:err=repr(e)[:90]
            await asyncio.sleep(1)
        if not os.path.exists(p):print('FAIL',p,err)
    await asyncio.gather(*[one(i,j) for i,j in enumerate(J)])
asyncio.run(main())
