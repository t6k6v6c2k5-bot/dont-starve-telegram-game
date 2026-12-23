# Капи: один ролик без ElevenLabs (с 07.12.2026)

ElevenLabs НЕ использовать: ни их MCP, ни модели eleven_* в Runway.

## Голос (бесплатно)
- `pip install edge-tts`, затем один раз: `cat /root/.ccr/ca-bundle.crt >> $(python3 -c "import certifi;print(certifi.where())")`
- `python3 tools/pro/edge_voice.py "$(cat EP/script.txt)" EP` (по умолчанию ru-RU-DmitryNeural +20%)
  Скрипт пишет EP/voice_raw.mp3 и EP/words_raw.json и сам повторяет попытку до 10 раз.
  ГОЛОС КАПИ МУЖСКОЙ (пользователь, 07.12). Женский голос (Svetlana) НЕ использовать.
  Dmitry часто не отвечает: скрипт озвучивает текст по предложениям с повторами, а если Microsoft недоступен —
  весь текст озвучивает локальный Piper (мужской, env PIPER_VOICE, по умолчанию denis; нужен `pip install piper-tts`,
  модель скачается сама в ~/.cache/piper). Andrew и женские голоса ЗАПРЕЩЕНЫ (пользователь 07.12).
  Какой голос сработал, видно в строке «voice …»; укажи его в отчёте.
- `python3 voice_edit.py EP 1.0`, затем `python3 tools/pro/punct.py EP`: возвращает пунктуацию в
  words.json, без этого субтитры склеивают предложения.
- Цель: 85–95 слов, 37–40 с. Если длиннее, поднять rate (+18% → +22%).

## Картинки (Runway MCP, бесплатный план)
- Модель nano-banana-2-lite, ratio 9:16, 4 кредита за картинку. 7 картинок на ролик, это ≈28 кредитов.
- Референс Капи (asset fd34be59-d2fa-4492-b4ef-4a33f672a4a5): загрузить scratchpad-копию
  videos-кадра через init_upload/complete_upload или взять URL из прошлой загрузки.
  Тег `kapi`, в промпте: «same face, plain white t-shirt with blue trim … No text, no letters, no humans».
  Для кадров без Капи тоже передавать @kapi как референс стиля.
- Результат забрать через get_task и сразу скачать (ссылки истекают).
- Кадры: s01 Капи (хук), 5–6 предметных кадров, s09 Капи (вопрос), s08 = tools/pro/cta.png.
- Остаток кредитов проверять через show_plans_and_credits. Меньше 30 кредитов: остановиться и сообщить пользователю.

## Сборка
- Скопировать build_pro.py, make_ass.py, voice_edit.py, music.mp3, sfx_*.mp3 и cta.png (как s08.png) в EP.
- Добавить план в gen_shots.py (пример: ep68) и запустить `python3 gen_shots.py epNN`.
- `make_ass.py`, затем sed `,2,130,200,690,1` → `,2,130,200,560,1`, затем `build_pro.py`.
- QA: нарезать кадры ffmpeg в сетку и проверить на AI-дефекты.
- Подписи на плашках не длиннее ~16 символов.

## Публикация
Как раньше: файл videos/epNN-slug.mp4 → строки в topics.md и playbook.md → commit и push →
проверка raw 200 → IG create_video_post (Windsor) → комментарий Капи → YouTube через Metricool
(запланировать на +2,2 ч) → id записать в replied.txt.

## Громкость (пользователь, 07.12)
Фоновая музыка и звуки не должны перекрывать голос. В gen_shots.py: music_vol 0.08, whoosh и shimmer 0.18–0.2, ding 0.45.
Не повышать. Если голос всё равно тонет, снизить фон ещё.
