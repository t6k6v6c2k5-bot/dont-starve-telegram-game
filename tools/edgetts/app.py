"""Tiny Edge TTS service: POST /tts -> mp3. Protected by TTS_TOKEN."""
import os, io, hmac
from flask import Flask, request, Response, jsonify
import edge_tts

app = Flask(__name__)
TOKEN = os.environ.get("TTS_TOKEN", "")
MAX_CHARS = int(os.environ.get("TTS_MAX_CHARS", "3000"))


def authed():
    got = request.headers.get("X-TTS-Token", "")
    return bool(TOKEN) and hmac.compare_digest(got, TOKEN)


@app.get("/")
def health():
    return {"ok": True}


@app.get("/voices")
async def voices():
    if not authed():
        return jsonify(error="unauthorized"), 401
    vs = await edge_tts.list_voices()
    lang = request.args.get("lang", "")
    return jsonify([v["ShortName"] for v in vs if v["Locale"].startswith(lang)])


@app.post("/tts")
async def tts():
    if not authed():
        return jsonify(error="unauthorized"), 401
    d = request.get_json(force=True, silent=True) or {}
    text = (d.get("text") or "").strip()
    if not text or len(text) > MAX_CHARS:
        return jsonify(error=f"text required, max {MAX_CHARS} chars"), 400
    voice = d.get("voice") or "ru-RU-DmitryNeural"
    rate = d.get("rate") or "+0%"
    pitch = d.get("pitch") or "+0Hz"
    buf = io.BytesIO()
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    async for chunk in com.stream():
        if chunk["type"] == "audio":
            buf.write(chunk["data"])
    if not buf.tell():
        return jsonify(error="no audio"), 502
    return Response(buf.getvalue(), mimetype="audio/mpeg")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "8080")))
