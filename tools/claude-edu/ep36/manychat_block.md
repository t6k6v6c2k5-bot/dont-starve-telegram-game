## ep36 — бесплатная озвучка для роликов без ElevenLabs (Директ)
Привет! Вот бесплатная озвучка 🎙
1. Gemini TTS от Google: открой aistudio.google.com/generate-speech, вставь текст, выбери голос (у нас Puck) и запусти генерацию (нужен вход в Google-аккаунт). Ключ для программ: aistudio.google.com/api-keys → Create API key, бесплатно.
2. edge-tts (голоса Microsoft Edge, неофициально):
pip install edge-tts
edge-tts --voice ru-RU-SvetlanaNeural --text "Привет" --write-media voice.mp3
3. Без интернета: Vosk TTS (github.com/alphacep/vosk-tts) или Piper (github.com/OHF-Voice/piper1-gpl).
Честно: у Gemini лимит в день, а тексты на бесплатном тарифе Google может использовать для улучшения продуктов.
Пошагово для новичков: https://telegra.ph/Besplatnaya-ozvuchka-dlya-rolikov-bez-ElevenLabs-12-04
Все инструкции: t.me/ya_promptik
