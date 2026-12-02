# ep25 — Директ-инструкция (кратко)
Привет! Вот как подключить Claude к пиксельной панели, чтобы он рисовал на ней 👇
1) Купи панель iDotMatrix 32×32 (~$20–35 на AliExpress, ~1500 ₴ на Rozetka/Prom). Закрой приложение iDotMatrix на телефоне: панель держит одно подключение.
2) Нужен компьютер с Bluetooth LE (автор проверял на Windows 10/11), git, uv (docs.astral.sh/uv) и Node.js 20+, плюс Claude Code или Claude Desktop.
3) git clone https://github.com/shivpatel2468/idotmatrix.git deskdot → cd deskdot → uv sync --extra mcp → (cd web && npm ci && npm run build).
4) uv run deskdot scan (найдёт IDM-xxxxxx) → uv run deskdot doctor (тестовый узор на панели) → uv run deskdot serve (окно не закрывай).
5) Во втором окне: claude mcp add deskdot -- uv run --project <путь к deskdot> deskdot-mcp. Для Claude Desktop — блок mcpServers из docs/MCP.md.
6) Попроси: «Нарисуй на панели пиксельную ракету, потом посмотри снимок и исправь, что не так».
Честно: проект любительский, не от производителя панели; на Mac и Raspberry Pi автор пока не проверял.
Пошагово для новичков: t.me/ya_promptik
