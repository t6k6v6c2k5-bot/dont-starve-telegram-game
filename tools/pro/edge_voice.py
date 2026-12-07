# usage: edge_voice.py "text" outdir [voice] [rate]  -> outdir/voice_raw.mp3 + words_raw.json
import sys, json, asyncio, edge_tts
text, d = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv)>3 else 'ru-RU-SvetlanaNeural'
rate = sys.argv[4] if len(sys.argv)>4 else '+8%'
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
for i in range(10):
    try: asyncio.run(main()); break
    except Exception as e: print("retry",type(e).__name__)
