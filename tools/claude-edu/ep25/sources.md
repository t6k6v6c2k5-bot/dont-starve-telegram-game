# ep25 — «Панель за $30 — и Claude рисует на ней пиксель-арт» (DeskDot MCP + iDotMatrix 32×32)

Проверка 02.12.2026 через `gh api -X GET search/repositories -f q='repo:shivpatel2468/idotmatrix'` + README/LICENSE/docs/MCP.md/pyproject.toml/.mcp.json/src/deskdot/mcp_server.py с raw.githubusercontent.com.

- shivpatel2468/idotmatrix (DeskDot): https://github.com/shivpatel2468/idotmatrix
  ★2, создан 01.10.2026, push 11.11.2026, не fork, LICENSE MIT («Copyright (c) 2026 Shiv Patel»), версия 3.10.3, CI, релизы (Windows .exe, macOS .dmg, Android .apk).
  README: «an MCP server so AI agents like Claude can see the panel and drive it»; «Independent, community-built project … not affiliated with … the makers of iDotMatrix».
  MCP: `uv sync --extra mcp`, `uv run deskdot serve` (или `--sim` без панели), `claude mcp add deskdot -- uv run --project <путь> deskdot-mcp`; для Claude Desktop — JSON `mcpServers.deskdot` (docs/MCP.md).
  Цепочка: Claude ─MCP(stdio)→ deskdot-mcp ─HTTP→ движок DeskDot ─BLE→ панель (docs/MCP.md).
  `draw_pixel_art(rows, palette)` — «≤ 32×32 character art → panel; returns a snapshot» (код: возвращает panel_snapshot()); `panel_snapshot` — «returns an image of the panel right now — the agent can see its work»;
  пример из docs/MCP.md: «Draw a pixel-art rocket on my panel, then check the snapshot and fix anything that looks off» → в ролике «просишь ракету — рисует, смотрит снимок и исправляет».
  СЧЁТ ИНСТРУМЕНТОВ: README и бейдж — «21 tools»; в коде mcp_server.py 22 декоратора @mcp.tool() (есть ещё fly_brain и page_theme). В ролике число не называем, в подписи/гайде — «22 команды» (по коду).
  Совместимость (README «Compatibility»): Windows 10/11 — «Verified on hardware»; Raspberry Pi/Linux — supported, untested on real Pi; macOS — «Should work, untested»; панели: 32×32 — verified, 16×16/64×64 — untested.
  Требования Quick Start: панель iDotMatrix 32×32, компьютер с Bluetooth LE, uv, Node.js 20+ (собрать студию один раз); закрыть приложение iDotMatrix на телефоне (одно подключение).
  «Без пайки и проводов» — панель готовая, подключение по Bluetooth LE (питание USB).
  Демо: README-гифки отрендерены самой программой с симулятора панели («rendered by DeskDot itself from the simulated panel»); phone-tour.gif записан автором на телефоне. Чужие видео/гифки в ролике НЕ используем — рисуем кодом.
- Альтернативы (не выбраны): Nailan/idotmatrix-mcp (★1, без лицензии), MATVLAS/idotmatrix-mcp (без лицензии), cyanheads/pixoo-mcp-server (Apache-2.0, но Divoom Pixoo 64 дороже $30).
- Цена (поиск 02.12.2026; только $ и ₴):
  Walmart, 32×32 «iDotMatrix APP Control» — $19.99; YouTube SmartPhone.ua 12.01.2026 «Pixel Display 32x32 з Aliexpress за $30»; hotdealskw — $50 CAD (~$36);
  Rozetka — IdotMatrix 32×32, 1489 ₴ (нет в наличии на 02.12), Prom.ua — 1489 ₴. AliExpress-страница не отрисовалась у скрейпера (цена у продавцов ~$25–35 по обзорам).
  → в ролике «панель за $30», в подписи «~$20–35, в Украине ~1500 ₴ на Rozetka/Prom».
- «1024 светодиода» — README «32×32 RGB LEDs (1,024 pixels)».
- Не в журнале NOTES.md и не в ep14/ep18/ep20/ep21/ep22/ep23/ep24 (там WLED, TRMNL, Desk Hub, брелок и т.д.; LED-панелей iDotMatrix/Pixoo не было).
Озвучка: ElevenLabs eleven_v4, Evgeniy Rybakov, 1 генерация (299 кредитов), flow 6prER7Taj0TIlWyja0VZ, 18.3 с.
