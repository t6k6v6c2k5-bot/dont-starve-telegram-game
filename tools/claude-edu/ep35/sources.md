# ep35 — «Канал на YouTube/Shorts на нейросетях без съёмок — бесплатный открытый код» (harry0703/MoneyPrinterTurbo)

Проверка 04.12.2026: `gh api -X GET search/repositories -f q='repo:harry0703/MoneyPrinterTurbo'` + `git clone --depth 1` (HEAD 0be6677, 04.12.2026, pyproject version 1.3.11):
README-en.md, README.md, LICENSE, config.example.toml, cli.py, app/models/llm_provider.py, Dockerfile.claude, docker-compose.claude.yml, docs/skill/SKILL.md, docs/voice-list.txt, webui/i18n/ru.json.

## Выбран: harry0703/MoneyPrinterTurbo — https://github.com/harry0703/MoneyPrinterTurbo
★147 550, 23 819 форков, LICENSE MIT («Copyright (c) 2024 Harry»), создан 11.03.2024, push 03.12.2026, не archived.
- Описание GitHub: «Generate HD short videos from a topic or keyword with an automated AI workflow.» (дословно в кадре repo).
- README «Features»: тема → script, voiceover, footage, subtitles, music, editing; сценарии на разных языках или свой готовый сценарий;
  footage: свои файлы или стоки «Pexels (free)», «Pixabay (free)», Coverr; озвучка «Edge TTS (free, no API key required)» + платные (Azure, ElevenLabs, Gemini…);
  субтитры по TTS-таймингам или whisper, «word-by-word display»; музыка; экспорт 9:16 1080×1920.
  Сцена feat: Сценарий (LLM) / Озвучка (Edge TTS, русские голоса: docs/voice-list.txt ru-RU-DmitryNeural, ru-RU-SvetlanaNeural, uk-UA-OstapNeural) / Видео со стоков (Pexels, Pixabay, свои файлы) / Субтитры + музыка.
- Claude: провайдер «Anthropic Claude» (API-ключ, platform.claude.com, default_model claude-sonnet-5) и «Claude Code (Claude subscription)» — adapter claude_code вызывает локальный залогиненный claude CLI (комментарий в llm_provider.py: подписка Pro/Max/Team не даёт API-ключ). Плюс OpenAI, Gemini, DeepSeek, Ollama (requires_api_key=False) и десятки других. Список в сцене llm — реальные display-имена из llm_provider.py (Claude Code сокращено, приписка «подписка»).
- Ключи и деньги: config.example.toml `video_source = "pexels"`, `pexels_api_keys = []` → нужен бесплатный ключ Pexels (WebUI: «API-ключ Pexels … Бесплатно · Рекомендуется»). LLM по умолчанию moonshot — нужно выбрать провайдера. Claude Pro $20/мес или оплата API за запросы. Ollama локально бесплатно.
- Установка (README дословно): desktop ZIP (macOS 14+ Apple Silicon / Windows x64 / Ubuntu 22.04) или `python3 -m venv .venv` / `source .venv/bin/activate` / `python -m pip install mpt` / `mpt webui` (PyPI-пакет mpt — официальный, «MoneyPrinterTurbo» на PyPI — сторонний). Требования: Python 3.11+, 4 ГБ RAM минимум, GPU не обязателен.
- WebUI есть на русском (webui/i18n/ru.json): «Тема видео», «Язык сценария», «Основные настройки», «Провайдер LLM», «Создать видео».
- Честные минусы в инструкции/подписи: README полон рекламы платных API-сервисов (необязательны); встроенная музыка «from YouTube videos. If there are copyright issues, please delete them»; стоковый однотипный контент — YouTube не монетизирует такие ролики (политика YPP о неоригинальном/повторяющемся контенте). Автопубликация через сторонний Upload-Post — в ролик не брали.
- Всё в кадре нарисовано кодом (ep35/demo.html): телефон с Shorts (кит, субтитры, плашка «пример» — иллюстрация, без счётчиков просмотров и без выдуманной статистики), окно GitHub, список провайдеров. Числа ★147 550 / ⑂23 819 / MIT — реальные на 04.12.2026. Подпись в мини-ролике «Кашалоты спят вертикально, как поплавки» — реальный факт (кашалоты спят в вертикальном положении у поверхности).

## Отклонённые кандидаты
- FujiwaraChoki/MoneyPrinter (★14 283, MIT): оригинал, последний push 26.03.2026, проще и менее развит; MoneyPrinterTurbo — его развитие.
- RayVentura/ShortGPT (★8 241, MIT): последний push 10.02.2025, заброшен.
- gyoridavid/short-video-maker (★1 536, MIT): archived.
- elebumm/RedditVideoMakerBot (★12 575): GPL-3.0, только ролики из постов Reddit.
- SaarD00/AI-Youtube-Shorts-Generator (★294), SamurAIGPT/Text-To-Video-AI (★9): мало звёзд.

## Хук (virality + viral-hook-writer)
1. «Канал на Ютубе без съёмок: пишешь тему, получаешь готовый шортс.» ← ВЫБРАН: result-first, узнаваемый YouTube/Shorts в кадре 0 (ролик уже играет), про зрителя («пишешь… получаешь»), в 2–3 с печатается тема и падает штамп «ГОТОВО ✓».
2. «Ютуб-канал, где ты ни разу не включал камеру.»
3. «Сто сорок семь тысяч звёзд: шортсы из одной темы.»
4. «Хватит монтировать шортсы руками.»
5. «Пишешь одну строчку — получаешь ролик со звуком и субтитрами.»
6. «Шортс без камеры, монтажа и голоса.» (отброшен: голос всё же синтетический, ок, но слабее про результат)
7. «Этот ролик собрала программа за пять минут.» (отброшен: время не проверено)
8. «Безлимитные шортсы бесплатно.» (отброшен: Claude платный, «безлимит» — неправда)
9. «Хочешь канал на Ютубе, но стесняешься камеры?»
10. «Тема на входе, готовое видео на выходе.»

## Озвучка
Gemini TTS, голос Puck, модель gemini-3.1-flash-tts-preview, 1 вызов → out/voice_a.mp3 (22,5 с);
паузы ужаты и темп ×1,05: `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.15,atempo=1.05` → out/voice.mp3 (20,7 с).
«Клод» только в именительном/винительном («писать Клод», «за Клод платишь», «Напиши «Клод»») — whisper слышит «клод». Числа словами («сто сорок семь тысяч»). «Пексельс» whisper слышит как «пиксельс» — на слух нормально.
Финал: ./finish.sh (words → render.js → ../mux.sh с volume 1.15 вместо 1.28, т.к. 1.28 дало −13,6 LUFS) → −14,6 LUFS, peak −3,5 dBFS.
