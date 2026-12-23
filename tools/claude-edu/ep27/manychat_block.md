## ep27 — Вебкамера = глаза для Claude (Директ)
Привет! Вот как дать Claude «глаза» через вебкамеру 📷
1. Нужны компьютер, Claude Desktop и вебкамера (встроенная в ноутбук или любая USB, ~$10 / ~400–600 ₴).
2. Поставь Node.js (LTS) с nodejs.org.
3. Claude Desktop → Настройки → Developer → Edit Config, в "mcpServers" добавь:
"webcam": { "command": "npx", "args": ["-y", "@llmindset/mcp-webcam"] }
Перезапусти Claude.
4. Открой http://localhost:3333, разреши камеру, вкладку не закрывай.
5. Покажи предмет и спроси Claude: «Посмотри в камеру: что я держу?»
Честно: это один кадр по запросу, не видео; мелкую маркировку проверяй сам.
Программа бесплатная (MIT): github.com/evalstate/mcp-webcam
Пошагово для новичков: {TELEGRAPH_URL}
Все инструкции: t.me/ya_promptik
