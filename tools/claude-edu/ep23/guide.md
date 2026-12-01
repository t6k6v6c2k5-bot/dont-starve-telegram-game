# ep23 — Директ-инструкция (кратко)
Привет! Вот как пустить Claude в твой мир Minecraft строителем 👇
1) Нужны: Minecraft Java Edition версии 1.21.11 (в лаунчере: Установки → Новая установка → 1.21.11), Claude Desktop (бесплатный план подходит, но лимит маленький), Node.js 20.10+ и Git.
2) Claude Desktop → Settings → Developer → Edit Config → в claude_desktop_config.json добавь сервер minecraft:
   command "npx", args ["-y", "github:yuniko-software/minecraft-mcp-server", "--host", "localhost", "--port", "25565", "--username", "ClaudeBot"].
   Полностью закрой Claude Desktop (и в трее).
3) В игре: творческий мир, читы включены → ESC → «Открыть для сети», порт 25565. Потом запусти Claude Desktop — в чат игры зайдёт ClaudeBot.
4) Дай ему блоки: /gamemode creative ClaudeBot и /give ClaudeBot minecraft:oak_planks 64.
5) В Claude Desktop напиши, упоминая Minecraft: «В Minecraft построй рядом со мной домик 5×5 из досок». Разреши инструменты.
Честно: каждый блок — отдельная команда (небыстро, бесплатный лимит уходит быстро), сложные постройки часто с ошибками — проси по шагам.
Репозиторий: github.com/yuniko-software/minecraft-mcp-server
Пошагово для новичков: t.me/ya_promptik
