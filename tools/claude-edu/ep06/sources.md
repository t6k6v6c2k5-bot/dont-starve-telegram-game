# ep06 — источники (проверено 2026-11-29, GitHub search API + README + PyPI/npm)

## Используем в ролике/гайде
- https://github.com/RobertCoop/openscad-mcp — ★178, last push 2026-09-10, MIT, PyPI openscad-mcp 0.6.1 (2026-09-10).
  OpenSCAD MCP (FastMCP): `render` возвращает изображения (views/section/parts/compare), `measure`, `validate printability`, `export_model` STL/3MF. Нужен установленный OpenSCAD + uv. Установка: `claude mcp add openscad --transport stdio -- uvx openscad-mcp`. Сам не печатает и не нарезает.
- https://github.com/DMontgomery40/bambu-printer-mcp — ★389, last push 2026-11-27, GPL-2.0, npm 1.1.105 (2026-11-27).
  Только Bambu Lab. Нарезка через внешний CLI: BambuStudio (по умолчанию), OrcaSlicer, FULU OrcaSlicer-bambulab или контейнер orca-slicer-api. Печать: FTPS upload + MQTT project_file (`print_3mf`). Нужны LAN Only Mode + Developer Mode (fw 01.08.05+ иначе HMS 0500-0500-0001-0007), IP, серийник, Access Code, точная BAMBU_MODEL. README: «Print, heating and resume start without a prompt» — подтверждения нет; LAN Only отключает облако/Bambu Handy.
  Конфиг: docs/SETUP.md (PRINTER_HOST, BAMBU_SERIAL, BAMBU_TOKEN, BAMBU_MODEL, SLICER_TYPE, SLICER_PATH).
- https://github.com/DMontgomery40/mcp-3D-printer-server — ★274, last push 2026-11-24, GPL-2.0, npm mcp-3d-printer-server 1.2.81 (2026-11-24).
  OctoPrint, Klipper (Moonraker), PrusaLink/Prusa Connect, Duet, Repetier, Creality, Bambu. Bambu — «most tested»; OctoPrint/Klipper/Prusa — «community-reported»; Duet/Repetier/Creality — «no hardware reports yet». `slice_stl` вызывает PrusaSlicer (по умолчанию не для Bambu), OrcaSlicer, CuraEngine, BambuStudio. Safety gate проверяет G-code и температуры, но «no confirmation prompt and no bed check: your client's own print action is the approval».
- https://github.com/codeofaxel/Kiln — ★262, last push 2026-11-29, AGPL-3.0, PyPI kiln3d 1.6.0 (2026-11-25).
  Всё в одном: дизайн (OpenSCAD локально), проверка, нарезка PrusaSlicer/OrcaSlicer/BambuStudio, печать на OctoPrint, Moonraker/Klipper, PrusaLink, Bambu (LAN Only + Developer Mode), Elegoo, USB. «You approve every print». Требует принять условия (`kiln accept-terms`), есть хостинговый сервис api.kiln3d.com и платные тарифы (Pro $49/мес, Business $199/мес) — потому вторым планом.

## Смотрели, не используем
- https://github.com/jhacksman/OpenSCAD-MCP-Server — ★219, push 2026-11-17, MIT. «Devin's attempt…», ориентирован на генерацию по картинкам/мультивью; менее зрелый.
- https://github.com/pzfreo/build123d-mcp — ★170, push 2026-11-21, Apache-2.0 (build123d CAD).
- https://github.com/jdilla1277/agentcad — ★226, push 2026-11-28, Apache-2.0 (CAD CLI + MCP).
- https://github.com/griches/bambu-mcp — ★64, push 2026-03-08, без лицензии.
- https://github.com/OctoEverywhere/mcp — ★39, push 2025-07-03, Apache-2.0 (статус/камера, не нарезка).
- https://github.com/GLechevalier/OpenGalatea — ★23 (Prusa), мало звёзд.

## Bambu Lab, официальное
- https://wiki.bambulab.com/en/knowledge-sharing/enable-lan-mode
- https://wiki.bambulab.com/en/knowledge-sharing/enable-developer-mode

## Проверка утверждений ролика
- «Claude пишет модель в OpenSCAD и показывает картинку» — да, openscad-mcp `render` возвращает изображения в чат.
- «Через MCP-сервер нарезает и отправляет» — уточнено: MCP-сервер вызывает установленный слайсер (CLI) и затем загружает/запускает печать. Один сервер (bambu-printer-mcp, mcp-3D-printer-server или Kiln) делает и нарезку, и отправку — но слайсер нужно поставить отдельно.
- «Ты только снимаешь деталь» — заменено: серверы не спрашивают подтверждения, разрешение даёт Claude (запрос на вызов инструмента); стол проверяет человек.
- «напечатает» → «отправит на печать» (печатает принтер).
- Не проверено вживую: реальная печать на железе, качество моделей по голосовому описанию.
