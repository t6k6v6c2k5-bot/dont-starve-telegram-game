# Как Claude чертит деталь и отправляет её на твой 3D-принтер (openscad-mcp + bambu-printer-mcp / mcp-3D-printer-server)

## Что нужно

1. Свой 3D-принтер в домашней сети: Bambu Lab (A1, P1S, X1C, P2S, H2 и др.), Prusa с PrusaLink (MK4, XL, Mini+), любой принтер на Klipper (Moonraker) или OctoPrint.
2. Компьютер рядом с принтером (macOS, Windows или Linux) и Claude Desktop или Claude Code.
3. OpenSCAD — бесплатная программа, где модель пишется кодом: https://openscad.org/downloads.html
4. uv (для чертёжного сервера) и Node.js (для принтерного сервера).
5. Слайсер на компьютере: Bambu Studio или OrcaSlicer для Bambu, PrusaSlicer для Prusa/Klipper/OctoPrint. Сам MCP-сервер ничего не нарезает — он запускает твой слайсер.
6. Штангенциркуль: размеры детали Claude берёт с твоих слов.

## Шаги

1. Чертёжный сервер (Claude Code): claude mcp add openscad --transport stdio -- uvx openscad-mcp
   Если OpenSCAD не находится: добавь --env OPENSCAD_PATH=/путь/к/openscad
2. Проверка: попроси Claude «Нарисуй кубик со скруглёнными краями и покажи картинку». Сервер рендерит PNG-превью, проверяет размеры и выгружает STL или 3MF.
3. Bambu Lab: на экране принтера → Настройки → Сеть (WLAN) включи LAN Only Mode, затем Developer Mode. Перепиши IP, серийный номер и Access Code (код доступа).
4. Bambu Lab, подключение:
   claude mcp add bambu -e PRINTER_HOST=192.168.1.100 -e BAMBU_SERIAL=серийник -e BAMBU_TOKEN=код_доступа -e BAMBU_MODEL=p1s -e SLICER_TYPE=bambustudio -- npx -y bambu-printer-mcp
   Модель принтера (p1s, a1, x1c…) указывай точно — неверная модель может ударить стол о сопло.
5. Prusa / Klipper / OctoPrint, подключение:
   claude mcp add printer -e PRINTER_TYPE=klipper -e PRINTER_HOST=192.168.1.50 -e PRINTER_PORT=7125 -e SLICER_TYPE=prusaslicer -- npx -y mcp-3d-printer-server
   Для OctoPrint: PRINTER_TYPE=octoprint и API_KEY (OctoPrint → User Settings → Application Keys). Для Prusa: PRINTER_TYPE=prusa и API_KEY из PrusaLink.
6. Claude Desktop: Настройки → Developer → Edit Config и добавь те же серверы в "mcpServers" (command: uvx / npx, args, env). Перезапусти Claude.
7. Пиши Claude: «Сломался крючок для полотенца. Ширина двадцать миллиметров, отверстие под шуруп пять миллиметров. Начерти, покажи картинку, потом нарежь PLA и отправь на принтер».
8. Посмотри превью, попроси поправить размеры, если нужно. Когда Claude спросит разрешение на вызов инструмента печати — подтверждай только после проверки стола.
9. Альтернатива «всё в одном»: Kiln (pip install kiln3d) — сам пишет модель в OpenSCAD, нарезает PrusaSlicer/OrcaSlicer/BambuStudio и печатает на Bambu, Prusa, Klipper, OctoPrint. Перед печатью просит твоё одобрение. Но нужно принять условия сервиса, а часть функций — в платных тарифах.

## Важно

1. Сами серверы не спрашивают «точно печатать?»: подтверждение — это разрешение инструмента в Claude. Не включай автоподтверждение для печати и всегда убирай со стола старую деталь.
2. Bambu в режиме LAN Only отключается от облака: приложение Bambu Handy не работает, Bambu Studio и OrcaSlicer по сети — работают.
3. Простые детали (крючки, кронштейны, заглушки, держатели) получаются хорошо. Сложные формы и точные посадки почти всегда требуют второй попытки: закладывай зазор 0,2–0,3 мм на отверстия.
4. Код доступа и API-ключи храни в конфиге, не пиши их в чат.
5. Репозитории (бесплатно, открытый код):
   https://github.com/RobertCoop/openscad-mcp (MIT) — чертёж в OpenSCAD и картинки.
   https://github.com/DMontgomery40/bambu-printer-mcp (GPL-2.0) — Bambu Lab, самый проверенный на железе.
   https://github.com/DMontgomery40/mcp-3D-printer-server (GPL-2.0) — OctoPrint, Klipper, PrusaLink; кроме Bambu, поддержка в основном по отзывам сообщества.
   https://github.com/codeofaxel/Kiln (AGPL-3.0) — всё в одном, есть платные тарифы.
   Проекты молодые и часто обновляются — если команда не сработала, смотри README.

Больше разборов — в Telegram: t.me/ya_promptik
