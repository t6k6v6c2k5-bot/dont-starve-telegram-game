## ep25 — панель за $30, Claude рисует пиксель-арт (Директ)
Привет! Вот как подключить Claude к светодиодной панели, чтобы он рисовал на ней 🎨
1. Купи панель iDotMatrix 32×32 (~$20–35 на AliExpress, в Украине ~1500 ₴ на Rozetka/Prom). Паять не нужно, связь по Bluetooth.
2. Нужен компьютер с Bluetooth (проверено на Windows), Claude Code или Claude Desktop, uv и Node.js.
3. Скачай бесплатную программу DeskDot: github.com/shivpatel2468/idotmatrix и запусти по Quick Start (uv run deskdot serve).
4. Подключи её к Claude: claude mcp add deskdot -- uv run --project <папка> deskdot-mcp
5. Попроси: «Нарисуй на панели ракету и проверь снимок». Claude рисует, смотрит снимок и правит.
Честно: проект любительский, на Mac пока не проверен.
Пошагово для новичков: https://telegra.ph/Panel-za-30-Claude-risuet-na-nej-piksel-art-12-02
Все инструкции: t.me/ya_promptik
