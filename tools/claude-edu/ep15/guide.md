# ep15 — Директ-инструкция (кратко)
Привет! Вот как дать Claude «телескоп» бесплатно 👇
1) Поставь Stellarium (бесплатно, stellarium.org) и Node.js LTS (nodejs.org).
2) В Stellarium: F2 → Plugins → Remote Control → «Load at startup», перезапусти → configure → отметь «Server enabled» и «Enable automatically on startup» (порт 8090).
3) Подключи плагин к Claude: Claude Code — claude mcp add stellarium -- npx -y stellarium-mcp; Claude Desktop — в конфиг "command": "npx", "args": ["-y", "stellarium-mcp"].
4) Спроси Claude: «Я в [город]. Что красивого видно сегодня ночью и во сколько? Наведи на это Stellarium».
5) Захочешь настоящие снимки — аренда телескопов-роботов (StellarDock и др.) платная: Claude поможет с планом, бронируешь сам.
Пошагово для новичков: t.me/ya_promptik
