# Нейрокадр

Простая ИИ-студия для новичков: готовые ролики с озвучкой и субтитрами, озвучка, звуки (ElevenLabs),
картинки и видео (fal.ai). Внутренняя валюта ⚡, админка `/admin` для владельца (OWNER_EMAIL).

Переменные: `SECRET_KEY`, `BASE_URL`, `OWNER_EMAIL`, `DATA_DIR=/data`, `ELEVENLABS_API_KEY`, `FAL_KEY`,
`TG_BOT_TOKEN` + `TG_OWNER_CHAT` (уведомления), `SIGNUP_BONUS`, `EL_RESERVE`, `PAY_CONTACT`.

Деплой: Railway, Dockerfile, том на `/data`. Тесты: `python test_app.py` (провайдеры подменены, ffmpeg настоящий).
Модели fal.ai и цены меняются в админке без деплоя. Шрифт Montserrat — OFL.
