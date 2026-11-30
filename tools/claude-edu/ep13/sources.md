# ep13 — Claude проектирует печатную плату (KiCad + MCP)

- Кейс: r/ClaudeAI «My first ever PCB, entirely designed by Claude» — https://www.reddit.com/r/ClaudeAI/comments/1wdgzue/ (↑2340).
  Из выдачи: автор поставил правило «никаких ручных правок и проверок платы, все проблемы до производства решает Claude (Fable)»; плата заказана.
  Ещё: r/ClaudeAI 1xtjtsp «Claude Fable 5.2 designed three devices from short prompts» — «All three boards were manufactured from Claude's files… circuitry needed no fixes».
- Как это повторить: JLCPCB, «KiCad MCP: How to Design a PCB with Claude Code [Step-by-Step]» (14.10.2026, обновл. 24.11.2026) —
  https://jlcpcb.com/blog/kicad-mcp-how-to-design-a-pcb-with-claude-code
  Claude через KiCad MCP строит схему, расставляет детали, прокладывает дорожки, запускает проверки (ERC/DRC).
  Пример: плата понижающего преобразователя XL4015, 63×33 мм, 2 слоя, 0 ошибок DRC. ВАЖНО: ERC пропустил замыкание двух цепей,
  его нашло ручное сравнение netlist — «human verification is still essential».
- Инструмент для зрителя: oaslananka/kicad-mcp-pro (PyPI kicad-mcp-pro, запуск `uvx kicad-mcp-pro`), по умолчанию только чтение
  (25 инструментов обзора), запись — отдельный профиль build; телеметрия выключена. Совместим с KiCad 10. Лицензия: AGPL-3.0 (по репозиторию).
  Альтернативы: mixelpixx/KiCAD-MCP-Server (полный доступ на запись с самого начала), Seeed-Studio/kicad-mcp-server (анализ).
- KiCad API: Preferences → Plugins → Enable KiCad API (KiCad 10).
- Производство: Gerber + drill из KiCad, загрузка на JLCPCB (или другой завод), плата приходит почтой.
Формулировки ролика: «нарисует её за тебя» = спроектирует; «человек заказал плату, которую целиком сделал Claude» — по посту 1wdgzue;
честное ограничение — проверять схему самому (по статье JLCPCB).
