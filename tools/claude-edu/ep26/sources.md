# ep26 — «Шесть настольных игр, где твой соперник — Claude» (Game Master MCP)

Проверка 02.12.2026 через `gh api -X GET search/repositories -f q='repo:theferalcode-pixel/game-master-mcp'` + README.md, LICENSE, game_master.py, server.py, ctl.sh с raw.githubusercontent.com (web/index.html и tests/test_game_master.py — HTTP 200).

- theferalcode-pixel/game-master-mcp: https://github.com/theferalcode-pixel/game-master-mcp
  ★4, 1 форк, создан 19.07.2026, push 16.10.2026, не fork, LICENSE MIT («Copyright (c) 2026 Red Sabine Wolfe»), topics: chess, claude, mcp, mcp-server.
  ⚠ push в октябре 2026, не в декабре; проект маленький — сказано в ролике и подписи.
  README: «Really play board games with your AI … a tiny local game server keeps the actual state, enforces the actual rules»;
  «Six games, complete rules, no honor system»: Tic-tac-toe, Connect Four, Checkers, Backgammon, Chess (рокировка, взятие на проходе, превращение, мат, пат, 50 ходов, троекратное повторение), Battleship.
  СЧЁТ: в коде game_master.py 6 движков; 25 декораторов @mcp.tool (game_*/tictactoe, backgammon_*, connect4_*, checkers_*, chess_*, battleship_*, gameroom_ledger, gameroom_annotate_match). В ролике число «6 игр».
  Морской бой: BATTLESHIP_FLEET = Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2, поле 10×10 (A–J, 1–10); `_battleship_view` — «One player's honest, redacted view: own fleet + own shot results only»;
  README: «Battleship never leaks. Fleets exist only in the server's state files … return a redacted view». Флот расставляется случайно (`_battleship_random_fleet`, можно перетасовать до первого выстрела).
  Нюанс: файл состояния на диске (~/.game-master/games/) хранит оба флота; через MCP-инструменты Claude их не видит, но Claude Code с доступом к файлам теоретически мог бы прочитать файл → в гайде совет: играть в Claude Desktop или не давать Claude Code читать эту папку. В ролике формулировка «программа прячет от Claude твои корабли» (а не «никак не сможет подсмотреть»).
  Установка (README Quick start): Python 3.10+, `pip install mcp`; `claude mcp add game-master -- python3 /path/to/game-master-mcp/game_master.py`; Claude Desktop — JSON mcpServers.game-master {command: python3, args: [путь]}.
  Игровая комната: `python3 server.py` (или `./ctl.sh start`) → http://127.0.0.1:8777/ (порт по умолчанию 8777 в server.py/ctl.sh), без зависимостей (stdlib), темы hearth/tide/grove, журнал партий.
  Зависимости game_master.py: только stdlib + mcp (импорты проверены), внешних сетевых вызовов в движке нет; server.py использует urllib только для необязательного чат-окна (chat_url).
  «Каждый ход тратит лимит Claude» — каждый ход агента = ответ модели Claude (вызов инструмента), он идёт в лимит сообщений плана; это общее свойство, не из README.
- Альтернативы (не выбраны): karayaman/lichess-mcp (★20, MIT) — ходы на твоём аккаунте Lichess, риск нарушить правила честной игры Lichess; hi-godot/godot-ai (★3848, MIT) — «игра в Godot», но результат за вечер у новичка непредсказуем (ср. слабый ep17); ghchen99/mcp-musescore (★160, MIT).
- Не в журнале NOTES.md и не в списках ep14/ep18/ep21/ep24 и ep20/ep22/ep23/ep25 (там Minecraft mindcraft/minecraft-mcp-server, но настольных игр не было).
Озвучка: ElevenLabs eleven_v4, Evgeniy Rybakov, 1 генерация (292 кредита), flow 6prER7Taj0TIlWyja0VZ, 18.6 с; в голосе «Клод», «Гейм Мастер». Тайминги — выравнивание ElevenLabs, сверено с whisper_starts.py (45 слов).
Картинка ролика — рисованная кодом, чужих видео/скриншотов нет.
