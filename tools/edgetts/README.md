# edgetts — free voiceover service (Microsoft Edge neural voices)
POST /tts  header X-TTS-Token, JSON {"text": "...", "voice": "ru-RU-DmitryNeural", "rate": "+8%"} -> audio/mpeg
GET /voices?lang=ru  (header X-TTS-Token) -> voice names
Deployed on Railway (project otvetka, service edgetts, root dir tools/edgetts). Env: TTS_TOKEN.
