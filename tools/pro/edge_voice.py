# usage: edge_voice.py "text" outdir [voice] [rate]  -> outdir/voice_raw.mp3 + words_raw.json
# Kapi = male Russian voice ru-RU-DmitryNeural ONLY (user 07.12: no female voice, no Andrew/multilingual).
# Dmitry (Microsoft) often fails, so we synthesize sentence by sentence and retry each one.
# If Edge stays down, fall back to LOCAL Piper male voice (env PIPER_VOICE, default denis) — never Andrew/female.
import sys, json, asyncio, re, subprocess, time, os, edge_tts
text, d = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv) > 3 else 'ru-RU-DmitryNeural'
rate = sys.argv[4] if len(sys.argv) > 4 else '+20%'
GAP = 0.15  # silence between sentences, s

async def synth(t, path):
    c = edge_tts.Communicate(t, voice, rate=rate, boundary="WordBoundary")
    words = []; data = b""
    async for ch in c.stream():
        if ch["type"] == "audio": data += ch["data"]
        elif ch["type"] == "WordBoundary":
            s = ch["offset"] / 1e7
            words.append({"text": ch["text"], "start": s, "end": s + ch["duration"] / 1e7, "type": "word"})
    if not data: raise RuntimeError("no audio")
    open(path, "wb").write(data)
    return words

def dur(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                                capture_output=True, text=True).stdout)

PV = os.environ.get("PIPER_VOICE", "denis")
def piper_all():
    import wave
    mdir = os.path.expanduser("~/.cache/piper"); os.makedirs(mdir, exist_ok=True)
    m = os.path.join(mdir, f"ru_RU-{PV}-medium.onnx")
    for ext in ("", ".json"):
        if not os.path.exists(m + ext):
            subprocess.run(["curl", "-sSL", "-o", m + ext, f"https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/{PV}/medium/ru_RU-{PV}-medium.onnx{ext}"], check=True)
    ls = 1 / (1 + float(rate.strip('%+')) / 100) if rate.strip('%+') else 1.0
    allw = []; files = []; off = 0.0
    for i, p in enumerate(parts):
        wp = os.path.join(tmp, f"p{i:02d}.wav")
        subprocess.run(["piper", "-m", m, "--length-scale", f"{ls:.3f}", "-f", wp], input=p.encode(), check=True, capture_output=True)
        dd = dur(wp)
        toks = re.findall(r"[\w\-]+", p)
        # proportional word timing inside the sentence (Piper gives no word boundaries); trim ~0.1 s lead/tail
        lead, tail = 0.1, 0.15; span = max(dd - lead - tail, 0.3)
        tot = sum(len(t) + 2 for t in toks); c = 0
        for t in toks:
            st = off + lead + span * c / tot; c += len(t) + 2
            allw.append({"text": t, "start": round(st, 3), "end": round(off + lead + span * c / tot, 3), "type": "word"})
        files.append(wp); off += dd + GAP
    lst = os.path.join(tmp, "plist.txt"); sil = os.path.join(tmp, "psil.wav")
    sr = json.load(open(m + ".json"))["audio"]["sample_rate"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"anullsrc=r={sr}:cl=mono", "-t", str(GAP), sil], check=True)
    with open(lst, "w") as f:
        for fp in files: f.write(f"file '{os.path.abspath(fp)}'\nfile '{os.path.abspath(sil)}'\n")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-ac", "1", "-b:a", "128k", os.path.join(d, "voice_raw.mp3")], check=True)
    json.dump({"words": allw}, open(os.path.join(d, "words_raw.json"), "w"), ensure_ascii=False)
    print(len(allw), "words, last end", allw[-1]["end"], "voice piper", PV)

parts = [p for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p]
tmp = os.path.join(d, "_parts"); os.makedirs(tmp, exist_ok=True)
allw = []; files = []; off = 0.0
for i, p in enumerate(parts):
    path = os.path.join(tmp, f"{i:02d}.mp3")
    for attempt in range(int(os.environ.get('EDGE_TRIES', '12'))):
        try:
            ws = asyncio.run(asyncio.wait_for(synth(p, path), 60)); break
        except Exception as e:
            print("retry", i, attempt, type(e).__name__); time.sleep(4 + attempt * 2)
    else:
        print("edge Dmitry down -> piper fallback"); piper_all(); sys.exit(0)
    for w in ws:
        allw.append({**w, "start": round(w["start"] + off, 3), "end": round(w["end"] + off, 3)})
    files.append(path); off += dur(path) + GAP

# glue with GAP silence
lst = os.path.join(tmp, "list.txt"); sil = os.path.join(tmp, "sil.mp3")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", str(GAP), "-b:a", "48k", sil], check=True)
with open(lst, "w") as f:
    for fp in files: f.write(f"file '{os.path.abspath(fp)}'\nfile '{os.path.abspath(sil)}'\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-ar", "24000", "-ac", "1", "-b:a", "96k",
                os.path.join(d, "voice_raw.mp3")], check=True)
json.dump({"words": allw}, open(os.path.join(d, "words_raw.json"), "w"), ensure_ascii=False)
print(len(allw), "words, last end", allw[-1]["end"], "voice", voice)
