# ep28 — «Claude ведёт твой стрим: 125 команд в бесплатной OBS» (royshil/obs-mcp)

Проверка 03.12.2026: `gh api -X GET search/repositories -f q='repo:royshil/obs-mcp'` + README.md, LICENSE, package.json, src/server.ts, src/client.ts, src/tools/*.ts (14 модулей) с raw.githubusercontent.com; npm-пакет `obs-mcp@1.1.0` (`npm pack`, build/tools/*.js).

- royshil/obs-mcp: https://github.com/royshil/obs-mcp
  ★177, 30 форков, создан 22.03.2025, последний push 26.08.2025, не fork, не archived, 5 open issues, LICENSE GPL-2.0.
  npm `obs-mcp` 1.1.0 (последний), мейнтейнеры royshilkrot и zeke, обновлён 26.08.2025.
  ⚠ Больше года без обновлений — сказано в подписи и инструкции («любительский, август 2025»).
  Автор Roy Shilkrot — известный разработчик плагинов OBS (по профилю; в ролике не утверждаем).
- README (дословно в кадре): блок `claude_desktop_config.json` — `"command": "npx"`, `"args": ["-y", "obs-mcp@latest"]`, `"env": {"OBS_WEBSOCKET_PASSWORD": "<password_from_obs>"}`;
  «Tools > WebSocket Server Settings»; переменные OBS_WEBSOCKET_URL (по умолчанию ws://localhost:4455) и OBS_WEBSOCKET_PASSWORD; требования: Node.js 16+, OBS Studio 31+, Claude desktop.
- СЧЁТ команд (сам, по коду):
  • ветка main, src/tools/*.ts: 127 вызовов `server.tool(` (config 17, inputs 20, outputs 17, filters 10, general 10, record 9, transitions 9, scenes 8, ui 8, scene-items 7, streaming 5, media-inputs 4, sources 3), 127 уникальных имён;
  • опубликованный npm 1.1.0 (его ставит `npx -y obs-mcp@latest` из README): 125 — нет `obs-get-status` и `obs-test-connection`.
  В ролике и подписи «125 команд» (то, что реально получит новичок). Список имён в кадре — ep28/tool_names.txt (из npm-сборки).
- Команды из примера в кадре (src/tools/scenes.ts, record.ts):
  `obs-set-current-scene` {sceneName} → ответ «Successfully switched to scene: <имя>»; `obs-start-record` → «Recording started»;
  в «лимит»-сцене имена obs-get-scene-list, obs-set-input-mute, obs-stop-record — реальные.
- Логи в терминале — дословные строки logger.log из src/server.ts и src/client.ts в порядке запуска
  (Initialized MCP tools → OBS MCP Server running on stdio → Attempting to connect… → … at: ws://localhost:4455 → WebSocket connection opened successfully →
  Authentication required, generating auth string... → Successfully identified with OBS WebSocket server → Connected to OBS WebSocket server → Server startup complete → ✅ OBS WebSocket: Connected).
  Строку с версиями OBS («Received hello… v…») не показывали, чтобы не выдумывать номера версий.
- Интерфейс OBS в ролике — упрощённая отрисовка (CSS), не скриншот и не логотип; подписи доков по русской локализации OBS («Сцены», «Микшер аудио», «Управление», «Начать трансляцию», «Остановить запись»).
  Окно чата — нейтральное «AI-чат», без логотипа и фирменного вида Anthropic; ответ ассистента «Готово: сцена «Камера», запись идёт.» — иллюстрация.
  Плашка «Лимит сообщений» — иллюстрация общего свойства (каждый вызов инструмента = ответ модели), не из README.
- Альтернативы (не выбраны): xDarkzx/OBS_MCP (★32, Apache-2.0, 148 tools), ironystock/agentic-obs (★45, MIT), sbroenne/mcp-server-obs (★17, MIT, обновлён 03.12.2026) — меньше звёзд; royshil/obs-mcp проще в установке (один npx, без клонирования).
- Не в журнале NOTES.md и не в списках ep14/16/18/20–26 (OBS упоминался только в ideas_addons.md как идея).
- Формат: «запись экрана / product demo» — HTML (ep28/demo.html) + Playwright покадрово (ep28/render.js), без рисованных сцен lib_*/scenes.js и без ИИ-картинок.
Озвучка: НЕ сгенерирована — у ElevenLabs осталось 1272 кредита (< 2500, правило PIPELINE.md «остановиться и сообщить»). Оценка вызова: ~294 кредита (estimate_only, ничего не списано).
Текст для озвучки — ep28/voice_text.txt; после разрешения владельца: 1 вызов creative_generate_speech (voice ws3YyKFd5whKb21yaXES, eleven_v4, generations_count 1, flow 6prER7Taj0TIlWyja0VZ) → out/voice.mp3 → ./finish.sh.
