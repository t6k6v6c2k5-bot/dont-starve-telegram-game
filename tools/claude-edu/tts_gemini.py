#!/usr/bin/env python3
"""Free voiceover via Gemini TTS (default voice Puck) -> mp3.

Usage: python3 tts_gemini.py voice_text.txt out/voice.mp3 [--voice Puck] [--model gemini-3.8-flash-tts]
Key: env GEMINI_API_KEY, else file in $GEMINI_KEY_FILE. If the environment's proxy injects the
key for generativelanguage.googleapis.com, any dummy value works.
Pass ONLY the text to speak: Gemini reads instructions aloud.
Free tier ~5 req/min: on 429 the script waits and retries (max 4).
Pronunciation: write «Клод» as «Клауд»/«Клод» test by ear; numbers in words.
"""
import argparse, base64, json, os, subprocess, sys, tempfile, time, urllib.request, urllib.error

ap = argparse.ArgumentParser()
ap.add_argument("text_file"); ap.add_argument("out_mp3")
ap.add_argument("--voice", default="Puck"); ap.add_argument("--model", default="gemini-3.8-flash-tts")
a = ap.parse_args()
text = open(a.text_file, encoding="utf-8").read().strip()
key = os.environ.get("GEMINI_API_KEY") or (open(os.environ["GEMINI_KEY_FILE"]).read().strip() if os.environ.get("GEMINI_KEY_FILE") else "proxy-injected")
body = {"contents": [{"parts": [{"text": text}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
                             "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": a.voice}}}}}
url = f"https://generativelanguage.googleapis.com/v1beta/models/{a.model}:generateContent"
for attempt in range(4):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=180)); break
    except urllib.error.HTTPError as e:
        msg = e.read()[:300]
        if e.code == 429 and attempt < 3:
            print("429, waiting 35 s", file=sys.stderr); time.sleep(35); continue
        sys.exit(f"Gemini TTS error {e.code}: {msg}")
p = d["candidates"][0]["content"]["parts"][0]["inlineData"]
pcm = base64.b64decode(p["data"])
rate = int(p["mimeType"].split("rate=")[1].split(";")[0]) if "rate=" in p.get("mimeType", "") else 24000
with tempfile.NamedTemporaryFile(suffix=".pcm") as f:
    f.write(pcm); f.flush()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", f.name,
                    "-b:a", "192k", a.out_mp3], check=True)
print(f"{a.out_mp3}: {len(pcm)/2/rate:.1f} s, voice {a.voice}")
