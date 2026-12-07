# usage: edge_voice.py "text" outdir [voice] [rate]  -> outdir/voice_raw.mp3 + words_raw.json
import sys, json, asyncio, edge_tts
text, d = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv)>3 else 'ru-RU-DmitryNeural'
rate = sys.argv[4] if len(sys.argv)>4 else '+20%'
async def main():
    c = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words=[]; f=open(d+'/voice_raw.mp3','wb')
    async for ch in c.stream():
        if ch["type"]=="audio": f.write(ch["data"])
        elif ch["type"]=="WordBoundary":
            s=ch["offset"]/1e7; e=s+ch["duration"]/1e7
            words.append({"text":ch["text"],"start":round(s,3),"end":round(e,3),"type":"word"})
    f.close()
    json.dump({"words":words}, open(d+'/words_raw.json','w'), ensure_ascii=False)
    print(len(words),"words, last end",words[-1]["end"] if words else None)
# Kapi = male voice (user 07.12). Dmitry is flaky: per-try timeout, then fallback male multilingual voice.
voices=[voice]*8+['en-US-AndrewMultilingualNeural']*3
ok=False
for v in voices:
    voice=v
    try: asyncio.run(asyncio.wait_for(main(),90)); ok=True; print("voice",v); break
    except Exception as e: print("retry",v,type(e).__name__); __import__("time").sleep(6)
if not ok: sys.exit("edge-tts failed")
