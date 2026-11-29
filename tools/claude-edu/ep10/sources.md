# ep10 — источники (проверено 2026-11-29: GitHub search API, README и исходники из `git clone --depth 1`; код НЕ запускали)

## Используем в ролике/гайде
- https://github.com/bennybuoy/tearoff — ★1, 0 форков, создан 2026-11-16, last push 2026-11-29, MIT (pyproject + LICENSE), версия 0.3.0, один автор.
  - Python 3.10+, зависимость только Pillow (`pyproject.toml`); шрифты Noto: `fonts-noto` (Debian/Ubuntu), `brew install font-noto-sans font-noto-serif font-noto-serif-display font-noto-sans-mono` (Mac, из SKILL.md). Если Noto нет — fallback на DejaVu/Liberation/системные шрифты (transports.py `find_font_file`), иначе ошибка «No font found for …».
  - Всё печатается как 1-бит картинка (`GS v 0`) → кириллица должна печататься (рендер Pillow), но русский текст автор не тестировал; даты через `strftime` (%A, %B) — по-английски.
  - Принтер: `--printer` URI: IP / `tcp://ip:9100`, `usb:///dev/usb/lp0`, `cups://Имя`, `serial:///dev/rfcomm0`, `file://`. Ширина: 576 (80 мм), 384 (58 мм), иногда 512.
  - Команды (README, SKILL.md, argparse в tearoff.py): `bin/tearoff setup --printer … --width … --lat … --lon … --place …`, `bin/tearoff status` → `printer status: online, no error, paper ok`, `bin/tearoff test` (полоска «TEAROFF TEST» + линейка 50 мм), `bin/tearoff quick todo "Заголовок" "пункт" --out todo.png`.
  - `./install.sh claude` → копирует навык в `~/.claude/skills/tearoff`, печатает «installed tearoff skill to …».
  - MCP-сервер (stdio, `skills/tearoff/scripts/mcp_server.py`, импортирует PIL): инструменты `tearoff_status`, `tearoff_widgets`, `tearoff_facts` (Open-Meteo погода, луна, факты дня), `tearoff_render_strip` (превью/печать, по умолчанию print=false), `tearoff_quick` (todo, shop, note, countdown, calendar, qr, wifi, …), `tearoff_receipt`. Конфиг в репо `mcp_config.json`: command `python3`, args путь к mcp_server.py.
  - Календарь и почта — НЕ из tearoff, а из других инструментов агента (SKILL: «The agent gathers the facts (calendar, inbox, weather)»; automation/morning.sh использует `mcp__claude_ai_Google_Calendar__list_events`). Погода — из tearoff (Open-Meteo, без ключа).
  - Автопечать по утрам: `automation/morning.sh` (headless Claude Code, по умолчанию модель haiku) + `automation/install.sh on 06:30` → systemd user timers (только Linux; `date -d` — GNU).
  - Ошибки из исходников: «PRINTER UNREACHABLE: …», «No location set. Pass --lat and --lon…», «No font found…»; PrintGuard блокирует повтор одного и того же чека 5 минут и лимит 3000 мм/час.
  - Термобумага выцветает (README: «This is for today's paper, not the archive»).
- https://open-meteo.com/ — бесплатная погода без ключа (источник погоды tearoff).

## Смотрели, не взяли
- https://github.com/matmar10/thermal — ★0, создан 2026-11-02, push 2026-11-04, лицензия на GitHub NOASSERTION (в README MIT). Самая простая установка (`/plugin marketplace add matmar10/thermal`, `/plugin install thermal-printer@thermal`), шаблон `day`, Epson TM/Xprinter/Rongta/Munbyn, tcp/CUPS/win32. НО `text.py fold()` сводит текст к ASCII и выбрасывает всё вне 0x20–0x7E → кириллица не печатается текстом (только картинкой/«big»). Для русской аудитории не подходит. Картинки в README нарисованные, реальных фото нет (их Marketing TODO).
- https://github.com/EthanPany/thermal-mcp — ★0, один пуш 2026-07-22, MIT. Markdown/HTML → Chromium → ESC/POS, 58 мм, USB/Bluetooth/CUPS, проверено на Sunydog 58mm на macOS. Node + puppeteer, абсолютные пути в конфиге — сложнее для новичка; заброшен с июля.
- https://github.com/stevemcquaid/receipt-printer — ★1, Go + Docker, сетевой Epson TM-T20, `print_receipt` через /mcp, нужны токены/OIDC; Windows-1252 → кириллица не печатается.
- https://github.com/dtun/receipt-printer-mcp (★0, только Rongta RP820, без лицензии), https://github.com/tyrm/receipt-mcp (★0), https://github.com/ckerbaj23/morning-receipt (★0, без лицензии), https://github.com/s04/phomemo (★2, Phomemo M02 Pro), https://github.com/1124823599331l-boop/pd01-printer-mcp (★10, PD01 BLE, Windows), https://github.com/prasanthsasikumar/dailytimes (★2, «газета дня» на любом принтере).
- Вывод поиска (GitHub search «receipt printer mcp», «thermal printer mcp», «escpos mcp», «thermal printer claude»): ни у одного проекта нет больше 10 звёзд; всё появилось в 2026.

## Проверка утверждений ролика
- «бесплатный навык tearoff» — MIT, есть skill для Claude Code (`install.sh claude`) ✔
- «встречи из календаря» — через коннектор Google Календаря в Claude, не из tearoff ✔ (с оговоркой в гайде)
- «прогноз погоды» — `tearoff_facts`/`tearoff facts`, Open-Meteo ✔
- «дела с квадратиками, график дождя» — виджеты `checklist`, `weather_chart` («weather curve over rain bars») ✔
- «чернила не нужны» — термопечать ✔
- «проект совсем новый, ставить через терминал» — создан 2026-11-16, установка git/pip ✔
- Цены на принтеры не проверяли.
