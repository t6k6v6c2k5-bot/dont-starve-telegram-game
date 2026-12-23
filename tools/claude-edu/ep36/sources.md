# ep36 — «Озвучка для роликов бесплатно — без ElevenLabs» (Gemini TTS, edge-tts, Vosk, Piper)

Мета-ролик: сам ролик озвучен бесплатным Gemini TTS (голос Puck). ElevenLabs не вызывался ни разу.

## Проверка 04.12.2026
### Gemini TTS — https://ai.google.dev/gemini-api/docs/speech-generation (Firecrawl, редирект на aistudio.google.com/docs/speech-generation)
- Модели TTS: gemini-3.8-flash-tts, gemini-3.8-flash-lite-tts, gemini-3.1-flash-tts-preview, gemini-2.5-pro-preview-tts (и 2.5 flash preview tts на странице цен).
- «Prebuilt studio voices: 30 curated voices»: Zephyr, Puck (Upbeat), Charon (Informative), Kore (Firm), Fenrir (Excitable), Leda, Orus, Aoede (Breezy), Callirrhoe, Autonoe, Enceladus, Iapetus, Umbriel, Algieba, Despina, Erinome, Algenib, Rasalgethi, Laomedeia, Achernar, Alnilam, Schedar, Gacrux, Pulcherrima, Achird, Zubenelgenubi, Vindemiatrix, Sadachbia, Sadaltager, Sulafat. Плюс Extended Voice Library («hundreds of additional voices»).
  В кадре: «30 голосов», сетка из ровно этих 30 имён; в хуке пикер Puck/Kore/Charon/Aoede с их описаниями из таблицы.
- Языки: язык определяется автоматически; Russian ✔ для 3.8 Flash и Flash-Lite. Ukrainian в таблице НЕТ → про украинский у Gemini не говорим; украинский — только у edge-tts (наши сэмплы uk-UA-OstapNeural/PolinaNeural).
- Веб-интерфейс: в доках ссылка «test the Gemini TTS models in AI Studio» → https://aistudio.google.com/generate-speech (страница существует, требует вход в Google; элементы управления не проверены — в инструкции нейтрально «запусти генерацию»).
- Цены https://ai.google.dev/gemini-api/docs/pricing: у всех TTS-моделей Free Tier «Free of charge» (вход и выход); строка «Used to improve our products: Yes» для Free Tier, «No» для Paid. Карточка Free: «Content used to improve our products». → в ролике «тексты Google может брать на обучение», в подписи/инструкции «может использовать для улучшения своих продуктов».
- Лимиты https://ai.google.dev/gemini-api/docs/rate-limits: RPD/RPM для TTS публично не указаны, смотреть в AI Studio; лимиты на проект, RPD сбрасываются в полночь по тихоокеанскому времени, у preview строже. «Около 10 озвучек в день на модель» — НАШ опыт 04.12 (429 RESOURCE_EXHAUSTED на gemini-3.8-flash-tts), так и подписано («у нас выходило»).
- Free tier: «Active project or free trial», биллинг не нужен → «без привязки карты».

### edge-tts — https://github.com/rany2/edge-tts (gh api search/repositories)
★12 712, push 01.12.2026, не archived. GitHub license NOASSERTION; файл LICENSE: «The MIT license is used for 'src/edge_tts/srt.py' only. All remaining files are licensed under the LGPLv3.» → лицензию в кадре не пишем, ★12,7k.
README: «use Microsoft Edge's online text-to-speech service»; `pip install edge-tts`; `edge-tts --text "Hello, world!" --write-media hello.mp3`, `--voice`, `--list-voices`; Troubleshooting: NoAudioReceived. Неофициальный клиент (не продукт Microsoft) → «может перестать работать». Голоса ru-RU-SvetlanaNeural, uk-UA-OstapNeural, uk-UA-PolinaNeural — проверены нашими сэмплами ../tts_sample_edge_*.mp3.

### Vosk TTS — https://github.com/alphacep/vosk-tts
★278, Apache-2.0, push 06.06.2026, не archived. README: `pip3 install vosk-tts`; `vosk-tts -n vosk-model-tts-ru-0.9-multi -s 2 --input "Привет мир!" --output out.wav`; «several Russian voices 3 females and 2 males», speaker IDs 0–4. Сэмплы ../tts_sample_vosk_*.mp3.

### Piper
rhasspy/piper: ★11 346, MIT, ARCHIVED; README «Development has moved: https://github.com/OHF-Voice/piper1-gpl».
OHF-Voice/piper1-gpl: ★6 525, GPL-3.0, push 03.12.2026 (ищут мейнтейнеров). README «A fast and local neural text to speech engine»; `pip install piper-tts`; docs/CLI.md: `python3 -m piper_tts.download_voices <voice>`, `python3 -m piper_tts -m <voice> -f test.wav -- 'text'` (модуль piper_tts проверен локально, piper-tts 1.9.0). Русские голоса ru_RU-dmitri/ruslan — сэмплы ../tts_sample_piper_*.mp3. В кадре GPL-3.0 (актуальный репозиторий).

## Хук (virality + viral-hook-writer), 10 вариантов
1. «Озвучка почти как в ElevenLabs, только бесплатно. Ты её сейчас слышишь.» ← ВЫБРАН: результат и доказательство в кадре 0 (живая волна этого же голоса, ценник «/bin/bash», пикер с настоящими голосами Gemini, штамп GEMINI · FREE на 1,25 с), self-proving, «почти» — честно.
2. «Этот голос бесплатный. Его сделал Google.»
3. «Хватит платить за озвучку роликов.» (отброшен: контрариан без доказательства)
4. «Тридцать голосов для твоих роликов — за ноль долларов.»
5. «Я перестал платить за ElevenLabs.» (отброшен: про «меня»)
6. «Озвучка как у ElevenLabs — бесплатно.» (отброшен: без «почти» нечестно)
7. «Твои рилсы может озвучить Google. Бесплатно.»
8. «Нейроголос на русском без подписки.»
9. «Ты слушаешь бесплатный голос прямо сейчас.»
10. «Три бесплатные замены ElevenLabs.» (отброшен: замены не равноценны)

## Озвучка
Gemini TTS, голос Puck, 1 вызов на gemini-3.1-flash-tts-preview (3.8-flash-tts без дневной квоты) → out/voice_a.mp3 (23,6 с);
паузы ужаты и темп ×1,10: `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.15` (22,1 с) → `atempo=1.10` → out/voice.mp3 (20,1 с). Всего 1 вызов TTS.
Текст 319 символов; бренды кириллицей для TTS (Илевен Лабс, Джемини, Гугл, Майкрософт Эдж, Воск, Пайпер), в субтитрах латиницей. «Клод» не склоняется.
Whisper (faster-whisper small, out/words.json): «А звучка почти как в Eleven Labs, только бесплатно. Ты её сейчас слышишь. Это джемени от Google. Бесплатный ключ 30 голосов говорит по -русски. Запасные Microsoft Edge и Offline Vosk или Piper. Честно, лимит в день, а тексты Google может брать на обучение. Напиши «клот» в комментариях, пришлю ссылку и инструкцию.»
Огибающая громкости голоса (env.py → out/env.json) рисует волны в хуке и сцене «Этот голос».
Финал: ./finish.sh (words.py → env.py → render.js → ../mux.sh ep36). −14,0 LUFS, пик −2,6 dBFS, 20,74 с.
Всё в кадре нарисовано кодом (HTML/CSS/SVG, demo.html): окно AI Studio, ключ «AIzaSy•••» — маска-иллюстрация, не настоящий ключ.
