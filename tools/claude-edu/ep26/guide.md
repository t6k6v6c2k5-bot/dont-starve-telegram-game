# ep26 — Директ-инструкция (кратко)
Привет! Вот как сыграть с Claude в настольные игры 👇
1) Нужен компьютер (Windows, Mac или Linux) с Python 3.10+ и Claude Desktop или Claude Code. Покупать ничего не нужно.
2) Скачай Game Master: git clone https://github.com/theferalcode-pixel/game-master-mcp.git (или Code → Download ZIP и распакуй).
3) pip install mcp
4) Claude Code: claude mcp add game-master -- python3 /путь/к/game-master-mcp/game_master.py
   Claude Desktop: в claude_desktop_config.json блок mcpServers → game-master (command "python3", args [путь к game_master.py]), перезапусти Claude.
5) Скажи: «Новая партия в шахматы, ты играешь чёрными». Игры: крестики-нолики, 4 в ряд, шашки, нарды, шахматы, морской бой.
6) Доска в браузере (по желанию): в папке программы python3 server.py → открой http://127.0.0.1:8777/
Честно: проект маленький (один автор); каждый ход Claude тратит лимит сообщений; в морском бое корабли расставляются случайно.
Пошагово для новичков: {TELEGRAPH_URL}
