# ep34 — «Свой ИИ-агент в Telegram за вечер — на Claude, бесплатный открытый код» (nanocoai/nanoclaw)

Проверка 04.12.2026: `gh api -X GET search/repositories -f q='repo:nanocoai/nanoclaw'` + README с raw.githubusercontent.com + `git clone --depth 1` (HEAD 7189cc58, 03.12.2026, package.json version 2026.11.0):
README.md, LICENSE, nanoclaw.sh, .claude/skills/add-telegram/SKILL.md, setup/pair-telegram.ts, setup/providers/claude.ts, docs/scheduled-tasks.md.

## Выбран: nanocoai/nanoclaw — https://github.com/nanocoai/nanoclaw
★31 214, 12 591 форков, LICENSE MIT («Copyright (c) 2026 Gavriel»), создан 31.01.2026, push 04.12.2026, не fork, не archived.
- Что это (README): «An AI assistant that runs agents securely in their own containers». Каждый агент по умолчанию работает на Claude через официальный Claude Agent SDK («By default each agent runs Claude through Anthropic's official Claude Agent SDK»).
- Каналы: Telegram в списке (вместе с WhatsApp, Slack, Discord и др.), ставится мастером или скиллом /add-telegram.
- Функции в ролике (README «What It Supports»): Web access («search and fetch content from the web») → «Ищет в интернете»;
  Per-agent workspace («its own instructions file (CLAUDE.md…), its own memory») → «Помнит тебя»;
  Scheduled tasks («one-off or recurring jobs executed by the agent») → «Работает по расписанию». Пример README Usage: «every Monday at 8am, compile news… and message me a briefing» → сцена-хук «каждое утро в 9:00 3 новости про ИИ» (иллюстрация; строки новостей нарисованы серыми плашками, без выдуманных заголовков). Имя бота «Nano» = имя ассистента по умолчанию (README: «default: Nano»).
  Container isolation (Docker) — в подписи.
- Установка (дословно README Quick Start): `git clone https://github.com/nanocoai/nanoclaw.git` / `cd nanoclaw` / `bash nanoclaw.sh`. Мастер ставит Node/pnpm и Docker, если их нет, спрашивает runtime (Claude по умолчанию), креды, канал.
- Telegram (add-telegram/SKILL.md): @BotFather → /newbot → имя и username на «bot» → токен «123456:ABC-DEF…»; мастер просит «Paste the bot token from BotFather»; затем pairing: 6-значный код в терминале, отправить боту; неверный код → выдаётся новый; после привязки бот шлёт приветствие.
  Строка «Use this token to access the HTTP API:» в кадре — стандартный ответ @BotFather. «✓ бот на связи» в терминале — русская подпись-иллюстрация, не вывод программы.
- Цена/требования: setup/providers/claude.ts — «Anthropic subscription or API key»; Claude Pro $20/мес. Requirements: macOS/Linux (Windows через WSL2), ~4 ГБ RAM, git, Docker, Node/pnpm. Агент работает, пока включён компьютер (self-hosted).
- Честные минусы в инструкции: диагностика установки уходит в PostHog (не переписка), отключается `NANOCLAW_NO_DIAGNOSTICS=1`; мастер предлагает бесплатный аккаунт NanoClaw/«Echo hardened image» — можно ответить no.
- Всё в кадре нарисовано кодом (HTML/CSS/SVG, ep34/demo.html): телефон с чатом, окно репозитория, иконка-самолётик, без скриншотов и без генерации картинок. Числа ★31 214 / ⑂12 591 / MIT — реальные на 04.12.2026.

## Отклонённые кандидаты
- overwirehq/claude-code-telegram (★2 838, push 12.2026): GitHub не видит лицензию (license null, в README бейдж MIT); про удалённое управление Claude Code для кода, не личный агент.
- chenhg5/cc-connect (★16 573): лицензия не определена GitHub; мост coding-агентов в мессенджеры (в основном Feishu и др.), не про личного агента.
- op7418/Claude-to-IM-skill (★2 902, MIT): последний push 23.03.2026, coding-агент в чатах.
- langbot-app/LangBot (★19 368), wangrongding/wechat-bot (★11 580), zhayujie/bot-on-anything: мультимодельные IM-платформы, Claude лишь один из провайдеров, не Claude-агент.
- father-bot/chatgpt_telegram_bot (★5 560): на OpenAI API.
- linuz90/claude-telegram-bot (★452, MIT), godagoo/claude-telegram-relay (★334): меньше 1000 звёзд.
- JessyTsui/Claude-Code-Remote (★1 292): push 12.2025, уведомления/управление Claude Code, не агент.
- ciuzaak/Claude-Telegram-Bot: archived.

## Хук (virality + viral-hook-writer)
1. «Свой ИИ-агент в Телеграме: сам пишет тебе по утрам.» ← ВЫБРАН: результат в кадре 0 (чат Telegram, бот присылает утреннюю сводку, падает пуш-уведомление), про зрителя («тебе»), узнаваемый Telegram.
2. «Твой бот в Телеграме теперь думает как Клод.»
3. «Тридцать одна тысяча звёзд: личный агент в Телеграме за вечер.»
4. «Хватит открывать ИИ в браузере: пусть он сам пишет тебе в Телеграм.»
5. «Этот бот сам присылает мне новости каждое утро. Код бесплатный.» (отброшен: «мне» — не про зрителя)
6. «Делаешь бота в БотФазер — и внутри у него Клод.»
7. «Личный ассистент в Телеграме без программиста.» (отброшен: настройка всё же через терминал)
8. «Бесплатный ИИ-агент в Телеграме.» (отброшен: Claude платный)
9. «Клод теперь живёт в твоём Телеграме.»
10. «Вечер — и у тебя свой ИИ-агент в Телеграме.»

## Озвучка
Gemini TTS, голос Puck. Модель gemini-3.8-flash-tts упёрлась в дневной лимит free tier (10 запросов/день, 429 RESOURCE_EXHAUSTED),
поэтому один вызов на gemini-3.1-flash-tts-preview (тот же Puck, отдельная квота) → out/voice_a.mp3 (26,6 с);
паузы ужаты и темп ×1,16 ffmpeg: `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.15,atempo=1.16` → out/voice.mp3 (21,0 с).
«Клод» везде в именительном/винительном («Внутри Клод», «подписка на Клод», «Напиши «Клод»») — whisper слышит «клот», без «к лоду». Всего 1 вызов TTS.
Тайминги: python3 ../../cartoons/words.py out/voice.mp3 ru > out/words.json; финал: ./finish.sh (words → render.js → ../mux.sh ep34).
