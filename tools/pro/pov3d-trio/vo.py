import asyncio,edge_tts,os
J=[(d,i,l.strip()) for d in 'nky' for i,l in enumerate(open(f'{d}/lines.txt'))]
async def main():
    sem=asyncio.Semaphore(4)
    async def one(d,i,s):
        p=f'{d}/vp/{i:02d}.mp3'
        for a in range(150):
            if os.path.exists(p):return
            async with sem:
                try:
                    b=b''
                    async def go():
                        nonlocal b
                        async for c in edge_tts.Communicate(s,'ru-RU-DmitryNeural').stream():
                            if c['type']=='audio':b+=c['data']
                    await asyncio.wait_for(go(),9)
                    if b:open(p,'wb').write(b)
                except Exception as e:err=repr(e)[:90]
            await asyncio.sleep(1)
        if not os.path.exists(p):print('FAIL',p,err)
    await asyncio.gather(*[one(*j) for j in J])
asyncio.run(main())
