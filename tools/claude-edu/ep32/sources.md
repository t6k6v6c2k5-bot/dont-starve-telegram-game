# ep32 — «Claude проверяет твою плату до заказа» (aklofas/kicad-happy)

Угол по данным: ep13 «Не умеешь рисовать платы? Claude + KiCad» — №2 ролик (945 просмотров / 22 сохранения). kicad-happy раньше был только одной карточкой в ep31 (шпаргалка), полный разбор — впервые.

## Проверка 04.12.2026
- `gh api -X GET search/repositories -f q='repo:aklofas/kicad-happy'`: ★1856, 165 форков, LICENSE MIT, создан 2026-03-09, pushed_at 2026-11-24, не fork, не archived, 4 open issues. (В ep31 было ★1846.)
- `gh api repos/...` в сессии закрыт → README с raw.githubusercontent.com (main) + `git clone --depth 1` (HEAD 6b9767e, 2026-11-15; README идентичен raw). Версия плагина: plugin.json / .claude-plugin/plugin.json = 3.0.2 («Current release: v3.0.2» в README).

## Что говорит README (используется в ролике/подписи/инструкции)
- «AI-powered design review for KiCad. Analyzes schematics, PCB layouts, and Gerbers. Catches real bugs before you order boards.» Работает с Claude Code (также Codex, Copilot CLI, Antigravity, opencode, GitHub Action).
- Установка Claude Code (дословно в кадре и инструкции):
  `/plugin marketplace add aklofas/kicad-happy`
  `/plugin install kicad-happy@kicad-happy`
  Блок про `/plugin update` + `rm -rf ~/.claude/plugins/cache/kicad-happy ~/.claude/plugins/marketplaces/kicad-happy` — дословно в «Если не работает».
- «The analysis scripts are pure Python 3.10+ with zero required dependencies. No pip install, no Docker, no KiCad installation needed.» install-guidance.md: KiCad «Not required at runtime», Python 3.10+, macOS 3.9.6 → `brew install python@3.12`.
  ⚠ Поэтому честная строка в ролике — «нужны Claude Code и KiCad» в смысле «нужен проект KiCad» (плату рисуешь/правишь в KiCad); в подписи и инструкции сказано точно: «KiCad с твоим проектом», «Python 3.10+».
- Пример запроса из README: «Analyze my KiCad project at `hardware/rev2/`», «Is this board ready to order?» → в кадре «Проверь плату в hardware/ перед заказом» (перевод/пересказ, иллюстрация).
- Workflow п.3–4: отчёт «with findings ranked by severity», «Iterate — fix issues, re-run the review» → сцены «исправляешь и проверяешь снова».
- Поддержка KiCad 5–10 (таблица версий). Симуляция SPICE — нужен ngspice/LTspice/Xyce; ключи дистрибьюторов — необязательно («falls back to web search»).
- Корпус 5 800+ проектов: README прямо пишет «It does not prove the output is correct» — основа честной строки «свою проверку не заменяет».

## Что взято из кода (skills/kicad/scripts, HEAD 6b9767e) — формат вывода в кадре
- Скрипты в окне терминала: `analyze_schematic.py <file.kicad_sch>`, `analyze_pcb.py <file.kicad_pcb>`, `cross_analysis.py --schematic … --pcb …` — команды из SKILL.md (в кадре аргументы сокращены: без `<skill-path>/scripts/`, `--analysis-dir analysis/`). «Bash(…)» / «⎿» — нейтральная стилизация терминала агента, без логотипов.
- Уровни серьёзности `error` / `warning` / `info` (summarize_findings.py `_norm`, README-примечание в example-report-1.md).
- Находки (строки summary — дословный формат f-строк, значения — учебные):
  • PR-001, severity error — validation_detectors.py `validate_i2c_bus`: `I2C bus {sda}/{scl}: SDA missing pull-up` → «I2C bus SDA/SCL: SDA missing pull-up»; рекомендация в коде «Add a 4.7k pull-up resistor from SDA to VDD» → в сцене исправления R1 4.7k.
  • DA-001, severity warning при 0 конденсаторов — cross_analysis.py `check_decoupling_adequacy`: `Rail {rail_name}: {cap_count} caps for {ic_count} ICs` → «Rail +3V3: 0 caps for 2 ICs»; recommendation `Add {n} more 100nF caps on {rail}.` → «Add 2 more 100nF caps on +3V3.»
  • XV-003, severity warning — cross_analysis.py: `{ref}: footprint mismatch — "{sch_fp}" vs "{board_fp}"` → «U2: footprint mismatch — "Package_TO_SOT_SMD:SOT-23-5" vs "Package_TO_SOT_SMD:SOT-23"» (пример SOT-23 vs SOT-23-5 — из SKILL.md). На кадре 0 строка XV-003 укорочена до «U2: footprint mismatch».
- Сцена «прошла проверку»: fab_release_gate.py `--text` → заголовок `FABRICATION RELEASE GATE — PASS — Ready for fabrication` и строки `[PASS] All components have footprints assigned`, `[PASS] Design within standard fab capability`, `[PASS] Revision marking found`, `[PASS] Board name found on silkscreen` — дословные сообщения из кода. Строку счёта (`N pass N warn…`) не показывали, чтобы не выдумывать числа.
- Метки confidence `heuristic` (DA-001) / `deterministic` (XV-003, PR-001) — так в коде; «Every finding carries a confidence label» — SKILL.md.

## Что иллюстрация (не реальный прогон)
- Плата «SENSOR-01 rev A» (J1 USB-C, U2 LDO, U1 MCU QFN, U3 датчик, R2, J2) нарисована в SVG в стиле редактора плат KiCad (цвета слоёв F.Cu/B.Cu/шелкография/Edge.Cuts) — это не скриншот и не реальный проект. «3 ошибки» в шапке — число находок именно этой учебной платы (подписано «пример» в кадре и в подписи), не статистика.
- Прогон скриптов на этой плате не выполнялся; вывод собран по форматам из кода.
- Окно «Терминал — claude» — нейтральное, без логотипа Anthropic.

## Формат
Без голоса (ElevenLabs и другие платные генерации не вызывались). Фреймворк ep28: demo.html → `node ep32/render.js --novoice` (шкала фраз зашита в render.js, пишется в out/timeline_novoice.json) → out/silent_novoice.mp4 → `bash ep32/mux_novoice.sh` (музыка ../pro/music.mp3, loudnorm I=−15, затухание 21.4–22.8 с). Итог out/ep32_final.mp4: 22.8 с, 1080×1920, 30 fps, H.264 + AAC 48 кГц, −15.1 LUFS, пик −2.0 dBFS. QA 360×640 — out/qa/ + out/qa/contact_sheet.jpg.
