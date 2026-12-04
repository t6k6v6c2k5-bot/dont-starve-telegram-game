## ep28 — Claude ведёт стрим в OBS (Директ)
Привет! Вот как подключить Claude к OBS 🎬
1. Нужен компьютер, бесплатная OBS Studio 31+, Node.js (nodejs.org) и Claude Desktop.
2. В OBS: Сервис → Настройки сервера WebSocket → «Включить», скопируй пароль.
3. Claude Desktop: Настройки → Developer → Edit Config, добавь сервер obs: команда npx, аргументы -y obs-mcp@latest, пароль в OBS_WEBSOCKET_PASSWORD (готовый блок — в инструкции).
4. Перезапусти Claude и напиши: «Переключи на камеру и начни запись».
Честно: проект любительский (обновлялся в августе 2025), каждая команда тратит лимит сообщений.
Пошагово для новичков: https://telegra.ph/Claude-vedyot-tvoj-strim-v-OBS-obs-mcp-12-04
Все инструкции: t.me/ya_promptik
