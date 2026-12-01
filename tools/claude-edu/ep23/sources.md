# ep23 — Claude строит дом в Minecraft (minecraft-mcp-server)

Проверено 01.12.2026.
- Репозиторий: yuniko-software/minecraft-mcp-server — https://github.com/yuniko-software/minecraft-mcp-server
  `gh api -X GET search/repositories -f q='repo:yuniko-software/minecraft-mcp-server'` → ★842, Apache-2.0, создан 20.03.2025, push 04.04.2026, не архивирован, ветка main.
  package.json: version 2.0.4, mineflayer ^4.35.0, @modelcontextprotocol/sdk ^1.27.1.
- README (raw.githubusercontent.com/.../main/README.md):
  «A Minecraft bot powered by large language models and Mineflayer API… enable Claude and other supported models to control a Minecraft character»;
  «Currently supports Minecraft version 1.21.11»; prerequisites Git, Node.js >= 20.10.0, Minecraft Java, MCP-клиент (Claude Desktop);
  «Create a singleplayer world and open it to LAN… port 25565 and hostname localhost»; конфиг npx -y github:yuniko-software/minecraft-mcp-server --host --port --username;
  «completely reboot the Claude Desktop application»; «You can also upload images of buildings and ask bot to build them»;
  «mention that bot should do something in Minecraft in your prompt»; список команд: Movement 5, Flight 1, Inventory 3, Block 4, Furnace 1, Entity 1, Communication 2, Game State 1 = 18 команд в README; но src/main.ts безусловно вызывает registerCraftingTools, а src/tools/crafting-tools.ts добавляет list-recipes, craft-item, get-recipe, can-craft → в коде **22 команды** (цифра в ролике, исправлено после проверки верификатором).
- Код: src/tools/flight-tools.ts — полёт через bot.creative (нужен творческий режим); src/tools/block-tools.ts — place-block ставит ОДИН блок за вызов, из того, что в руке (→ «1 блок = 1 команда», нужно выдать блоки /give).
- Issues (через search/issues): #232 «Bot fails to build complex structures reliably» (open), #211 «Is the demo on the readme real?» (сомнения в качестве сложных построек), #45 «Empty Inventory» (у бота пустой инвентарь) → честные оговорки в ролике/подписи/гайде.
- Claude Desktop: support.claude.com «Install Claude Desktop» (Free: Chat ✅) и «Getting Started with Local MCP Servers on Claude Desktop» — локальные MCP-серверы через claude_desktop_config.json, ограничений по плану в статьях не указано
  (сам на бесплатном плане не проверял; в подписи/гайде — «бесплатный план подходит, но лимит маленький»).
- Minecraft Java Edition — платная игра, разовая покупка (~$30, в гайде без рублей); Bedrock не подходит (mineflayer — только Java).
Формулировки ролика: «бесплатная открытая программа» — Apache-2.0; «скинь картинку дома — соберёт похожий» — README (upload images of buildings); «22 команды: ходит, летает, ставит и ломает блоки» — инструменты в коде (README перечисляет 18);
ограничение «нужна Minecraft Java, строит он по блоку, а сложное — с ошибками» (place-block = 1 блок за вызов; issue #232).
Картинка ролика — рисованная кодом (свои рисунки), чужих видео/скриншотов нет. Ничего серого: официальная игра, свой мир, открытый код.
Озвучка: ElevenLabs eleven_v4, голос ws3YyKFd5whKb21yaXES, flow 6prER7Taj0TIlWyja0VZ, v1 generation UIq1fux71ZUahSFyHMMM (21,68 с, 328 кредитов); v2 после правок верификатора keQFz4BpOTXZVu5NKk97 (22,08 с, 340 кредитов), по одному вызову.
