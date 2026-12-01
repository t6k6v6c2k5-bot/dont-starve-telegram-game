# ep16 — шпаргалка «Ещё платишь за Photoshop? 8 бесплатных программ, в которых Claude работает сам»
Проверено 01.12.2026: метаданные — GitHub Search API (`gh api search/repositories q=repo:…`), README — raw.githubusercontent.com (HEAD).
Все 8 не в архиве, последний push в октябре–декабре 2026, в README явно указана работа с Claude Desktop и/или Claude Code.

| # | платное → бесплатное | репозиторий | лицензия | ★ | push | что делает (по README) |
|---|---|---|---|---|---|---|
| 1 | Photoshop → GIMP 3.2+ | github.com/gimp-mcp/gimp-mcp | GPL-3.0 | 325 | 2026-11-30 | 80 инструментов GIMP; демо «remove the background», коррекция цвета, текст. Установка `uvx gimp-mcp-plugin@latest install-plugin`, `claude mcp add gimp-mcp -- uvx gimp-mcp-plugin@latest`, Tools → MCP → Start MCP Server (порт 9877) |
| 2 | Illustrator → Inkscape 1.4 | github.com/aravindev/inkscape_mcp | MIT | 112 | 2026-11-30 | пути, эффекты, LaTeX, «barcodes and QR codes», конвертация; `claude mcp add inkscape_mcp -s user -- uvx inkscape_mcp` |
| 3 | AutoCAD → FreeCAD | github.com/neka-nat/freecad-mcp | MIT | 3 548 | 2026-11-29 | «Create and edit models, run Python scripts, FEM»; аддон addon/FreeCADMCP в Mod, Start RPC Server; Claude Desktop `uvx freecad-mcp` |
| 4 | Zapier → n8n | github.com/czlonkowski/n8n-mcp | MIT | 23 331 | 2026-11-30 | «Build new workflows», отладка, валидация; `npx n8n-mcp` + `MCP_MODE=stdio`. n8n: `npx n8n` (docs.n8n.io, Node 20.19–24), localhost:5678; n8n под Sustainable Use License — бесплатно при установке у себя |
| 5 | Premiere Pro → Shotcut | github.com/matrodrigs/shotcut-mcp | MIT | 31 | 2026-11-28 | создаёт/правит/рендерит проекты Shotcut (.mlt); Claude Code `/plugin marketplace add matrodrigs/shotcut-mcp`, `/plugin install shotcut-mcp@matrodrigs`; Desktop — .mcpb |
| 6 | MS Office → LibreOffice | github.com/quazardous/nelson-mcp | MPL-2.0 | 49 | 2026-11-25 | 145 инструментов для Writer/Calc/Draw/Impress; расширение .oxt, сервер http://localhost:8766/mcp |
| 7 | Audition → Audacity 3.x | github.com/xDarkzx/Audacity-MCP | Apache-2.0 | 161 | 2026-10-31 | 144 инструмента, «Noise removal», cleanup/mastering; `install.sh`/`install.bat` (настраивает Claude Desktop). Audacity 4 не поддерживается |
| 8 | Sibelius → MuseScore 4.7+ | github.com/ghchen99/mcp-musescore | MIT | 160 | 2026-11-28 | «compose music, add lyrics», партитуры; `uv sync`, `uv run fastmcp install claude-desktop server.py --name musescore --project .`, плагин .qml |

Отброшены: penpot/penpot-mcp (архив), DaVinci Resolve MCP (нужна платная Resolve Studio), darktable-mcp (★17, редактирование только с патченым darktable),
Kdenlive MCP (нет лицензии / мало звёзд), mcp-obsidian (Obsidian — не open source, у Notion есть бесплатный тариф).
Звёзды в кадр не выносили (в ideas_addons.md предупреждение про накрутку у крупных репо).

Аудио: голос ElevenLabs Evgeniy Rybakov (ws3YyKFd5whKb21yaXES), eleven_v4, 1 генерация, ~80 кредитов, flow 6prER7Taj0TIlWyja0VZ,
текст «Ещё платишь за Фотошоп? Вот восемь бесплатных замен — и Клод работает в них сам.» (5,4 с).
Музыка: tools/pro/music.mp3 — та же подложка, что в ep14 и остальных роликах (mux.sh); происхождение в репозитории не записано.
