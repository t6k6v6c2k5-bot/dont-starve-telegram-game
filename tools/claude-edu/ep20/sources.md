# ep20 — Claude печатает план на день на чековом принтере (tearoff)

- Инструмент: bennybuoy/tearoff — https://github.com/bennybuoy/tearoff (MIT, создан 16.11.2026, push 29.11.2026, ★1 на 01.12.2026 — проект молодой).
  README: «Give your AI agent a receipt printer»; skill + zero-dependency MCP server для Claude Code / Hermes / Antigravity;
  Claude Code: `./install.sh claude` → ~/.claude/skills/tearoff; `bin/tearoff setup --printer ... ; bin/tearoff test`; `bin/tearoff studio --open` (виртуальный принтер).
  Печатает: daily briefing (погода Open-Meteo, to-do), week ahead, shopping lists (сортировка по отделам — по английским ключевым словам), recipe cards, sudoku, maze, labels и др. (63 виджета).
  Любой ESC/POS-принтер: tcp://IP, usb:///dev/usb/lp0 (Linux), cups://Name (macOS/Linux, `lp -o raw`), serial://. Ширина 58 мм = 384 точки.
  «needs no ink»; «Thermal paper fades in sunlight and heat». Печать идёт картинкой (шрифты Noto) → кириллица отображается (Noto Sans поддерживает кириллицу; в контейнере не запускали — код чужой, классификатор запретил).
  Windows: транспорта для USB нет, только сетевой (tcp) принтер.
- Цена принтера (поиск 01.12.2026; правило владельца: только $ и ₴, без российских сервисов):
  Xprinter XP-58IIH 58 мм USB — $26.27 (electronics.alibaba.com, MOQ 1), $34.9 (aliexpress.com/item/1005006776439906.html);
  Украина: prom.ua POS-Smart KS-H58 USB 58 мм — 1580 ₴ (prom.ua/ua/p1867926763-pos-printer-dlya.html), rozetka.com.ua Keruyun USB 58 мм — 1599 ₴ (p612842825).
  → в ролике «около тридцати долларов», в подписи «~$30 на AliExpress, ~1600 ₴ на Rozetka/Prom».
- Альтернатива (не в ролике): s04/phomemo (MIT, MCP для Phomemo M02 Pro по Bluetooth, но принтер ~$69).
Формулировки ролика: «Claude распечатает дела на чеке» — квик-команда todo / checklist-виджет; «план на день → лента с погодой и делами» — daily briefing из README;
«списки покупок, рецепты и судоку» — Quick Reference SKILL.md; ограничение — Claude Code + выцветание бумаги (README).
Картинка ролика — рисованная (свои рисунки кодом), чужих видео нет.
