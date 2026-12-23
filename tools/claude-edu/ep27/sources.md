# ep27 — «Вебкамера за $10 — глаза для Claude» (mcp-webcam), киношная подача

Проверка 03.12.2026 через `gh api -X GET search/repositories -f q='repo:evalstate/mcp-webcam'` + README.md, LICENSE, package.json, server.ts, webcam-server-factory.ts с raw.githubusercontent.com.

- evalstate/mcp-webcam: https://github.com/evalstate/mcp-webcam
  ★125, 15 форков, создан 21.01.2025, push 01.12.2026, LICENSE MIT («Copyright (c) 2025 llmindset.co.uk»). npm-пакет @llmindset/mcp-webcam, версия 0.2.2 (package.json, bin dist/server.js).
  СЧЁТ в коде (webcam-server-factory.ts): 2 вызова mcpServer.tool — "capture" («Gets the latest picture from the webcam … examine an object they may be referring to or showing you», readOnlyHint) и "screenshot"; плюс ресурс «Current view from the Webcam». Ответ — content type "image" (строки 227, 301) → Claude Desktop видит картинку.
  README: Claude Desktop — mcpServers.webcam {command "npx", args ["-y","@llmindset/mcp-webcam"]}, затем открыть http://localhost:3333; примеры «take a look at what I'm holding», «what colour top am i wearing?»; кнопка freeze; скриншот не работает в Safari; общий инстанс webcam.fast-agent.ai «for fun, not security» → в гайде советуем ставить локально. Claude Desktop не поддерживает sampling (кнопка Sample) — в ролике не упоминаем.
  Нужны Node.js и открытая вкладка localhost:3333 (снимок берётся из браузера: /api/capture-result в server.ts). Если вкладка закрыта — инструмент возвращает isError («нет подключённых клиентов»).
  «Один кадр по запросу, не видео» — capture берёт последний кадр в момент вызова, потока в Claude нет.
- Цена вебкамеры: USB 720p/1080p на AliExpress ~$8–15, в Украине ~400–600 ₴ (Rozetka/Prom), встроенная в ноутбук — $0. Оценка по рынку, в ролике «за десять долларов».
- Отклонены: rzeldent/esp32-cam-ai (★35, MIT) — снимок отдаётся base64-строкой в structuredContent, а не image-блоком (lib/mcp/mcp_schema_response.h, src/main.cpp:607), подключение только HTTP по LAN → «Claude видит» не подтверждено; ssjrocks/claude-cam (AGPL, ★1); roborock-mcp-server (★3, нужен пылесос $250+); s04/phomemo (★2, повтор ep20 с принтером); NikEdtech/pen-agent (★0).
- Не в журнале NOTES.md, не в списках ep14/ep18/ep21/ep24, не в ep20/22/23/25/26 (проверено по caption.txt). В topics.md есть только идея «вебкамера-рентген-зеркало» — другая (не публиковалась).
Музыки нет: происхождение tools/pro/music.mp3 не задокументировано (HANDOFF: CTA/ассеты Капи), tools/claude-edu/pro/ не существует.
Картинки — сгенерированные фото-кадры Seedream 4.5 (без реальных людей/брендов), озвучка Evgeniy Rybakov eleven_v4.
