# ep10 — источники (проверено 2026-11-29: raw-файлы из main через raw.githubusercontent.com, страница репо через Firecrawl, anthropic.com; код НЕ запускали)

## Репозиторий
- https://github.com/mindcraft-bots/mindcraft — «Minecraft AI with LLMs+Mineflayer». ★6.1k, ~1.0k форков, MIT (LICENSE: © 2024 Kolby Nottingham), последний коммит в main 27 окт 2026, последний релиз v0.1.4 «General Maintenance» (20 мар 2026). Не форк. (GitHub API из сессии был закрыт, цифры со страницы репо, точное число звёзд не проверено.)
- README: https://github.com/mindcraft-bots/mindcraft/blob/main/README.md
  - Caution: «Do not connect this bot to public servers with coding enabled. This project allows an LLM to write/execute code on your computer. The code is sandboxed, but still vulnerable to injection attacks. Code writing is disabled by default … `allow_insecure_coding` … `settings.js`.»
  - Requirements: Minecraft Java Edition «up to v1.21.11, recommend v1.21.6»; Node.js «v18 or v20 LTS recommended. Node v24+ may cause issues with native dependencies»; Windows: отметить «Automatically install the necessary tools»; хотя бы один API-ключ (OpenAI по умолчанию).
  - Install: скачать релиз или clone → `keys.example.json` → `keys.json` → `npm install` → мир Open to LAN на порту `55916` → `node main.js`.
  - `--profiles`: `node main.js --profiles ./profiles/andy.json ./profiles/jill.json`.
  - Поддерживаемые API: `anthropic` / `ANTHROPIC_API_KEY`. Embeddings поддерживают только openai, google, replicate, huggingface, novita; иначе «default to a simple word-overlap method».
  - Online servers: нужен официальный аккаунт Microsoft для бота (`"auth": "microsoft"`). Docker рекомендуют при `allow_insecure_coding`.
- https://github.com/mindcraft-bots/mindcraft/blob/main/settings.js — `minecraft_version: "auto"`, `host 127.0.0.1`, `port 55916` («set to -1 to automatically scan for open ports»), `auth offline`, `mindserver_port 8080`, `auto_open_ui true`, `profiles: ["./andy.json", // "./profiles/claude.json" …]`, `init_message: "Respond with hello world and your name"`, `only_chat_with: []`, `chat_ingame true`, `language "en"` (перевод через google-translate-api-x, src/utils/translator.js), `allow_insecure_coding false`, `blocked_actions` блокирует blueprint-команды.
- https://github.com/mindcraft-bots/mindcraft/blob/main/profiles/claude.json — `{"name":"claude","model":"claude-sonnet-4-6","embedding":"openai"}`.
- https://github.com/mindcraft-bots/mindcraft/blob/main/keys.example.json — поле `ANTHROPIC_API_KEY`.
- https://github.com/mindcraft-bots/mindcraft/blob/main/FAQ.md — ECONNREFUSED (LAN не открыт / неверный порт / версия), C++20 → Node 24+, удалить node_modules и `npm install`, keys.json не переименован, pathfinder «imperfect».

## Проверено по исходникам (не в README)
- src/utils/keys.js: `getKey` бросает `API key "X" not found in keys.json or environment variables!`.
- src/models/gpt.js: конструктор вызывает `getKey('OPENAI_API_KEY')` → с профилем claude.json как есть (embedding: openai) без ключа OpenAI бот не стартует. Вывод гайда: убрать строку embedding.
- src/models/prompter.js: без embedding берётся модель чата (anthropic); src/models/claude.js `embed()` бросает «Embeddings are not supported by Claude.»; src/utils/examples.js и skill_library.js ловят ошибку → word-overlap. То есть claude.json без embedding должен работать (не запускали).
- src/agent/commands/actions.js — команды: !followPlayer, !goToPlayer, !collectBlocks, !craftRecipe, !smeltItem, !consume, !equip, !attack, !putInChest/!takeFromChest, !givePlayer, !goToBed, !placeHere («Do NOT use to build structures, only use for single blocks/torches»), !newAction (пишет код, только при allow_insecure_coding), !stop и др. → «строит дом по фразе» без генерации кода НЕ подтверждено, в ролик не вошло.

## Anthropic
- https://www.anthropic.com/supported-countries (→ /legal/supported-regions) — Россия в списке не значится.
- https://console.anthropic.com — ключи API; https://claude.com/pricing — тарифы. Оценки стоимости в mindcraft нет, в ролике/гайде цифр не даём.

## Проверка утверждений ролика
- L1 «Проект mindcraft пускает Claude в мир игроком» — README + profiles/claude.json.
- L2 «иди за мной» — !followPlayer. L3 «добудь десять брёвен» — !collectBlocks. L4 верстак/еда/зомби — !craftRecipe, !smeltItem (+!consume), !attack. Что модель выберет нужную команду по русской фразе — ожидаемо, но вживую не проверяли.
- L5 только Java — README Requirements; платный ключ — Anthropic API; Россия — supported-regions.
