# ep28 — Директ-инструкция (кратко)
Привет! Вот как сделать, чтобы Claude сам управлял OBS 👇
1) Нужен компьютер (Windows, Mac или Linux). Покупать ничего не нужно.
2) Поставь OBS Studio 31+ (obsproject.com) и Node.js LTS (nodejs.org).
3) OBS: создай сцены «Экран» и «Камера». Сервис → Настройки сервера WebSocket → «Включить сервер WebSocket» (порт 4455) → «Показать сведения о подключении» → скопируй пароль.
4) Claude Desktop: Настройки → Developer → Edit Config, вставь в mcpServers:
   "obs": { "command": "npx", "args": ["-y", "obs-mcp@latest"], "env": { "OBS_WEBSOCKET_PASSWORD": "<пароль из OBS>" } }
   Сохрани, закрой Claude через Quit и открой снова.
5) С открытой OBS напиши: «Какие у меня сцены?», «Переключи на камеру и начни запись», «Выключи звук микрофона».
Честно: obs-mcp — любительский проект (GPL-2.0, последнее обновление август 2025), каждая команда тратит лимит сообщений Claude; запуск трансляции подтверждай сам.
Пошагово для новичков: https://telegra.ph/Claude-vedyot-tvoj-strim-v-OBS-obs-mcp-12-04
Проект: github.com/royshil/obs-mcp
