# ep33 — «55 ИИ-помощников для твоего блога, бесплатно» (Ootto-AI/claude-content-skills)

Проверка 04.12.2026: `gh api -X GET search/repositories -f q='repo:Ootto-AI/claude-content-skills'` + локальный клон (HEAD 691875ac, 07.11.2026): README.md, LICENSE, install.sh, .claude-plugin/marketplace.json, skills/*/SKILL.md.

- Ootto-AI/claude-content-skills: https://github.com/Ootto-AI/claude-content-skills
  ★641, 107 форков, LICENSE MIT («Copyright (c) 2026 Ootto»), создан 14.06.2026, последний push 07.11.2026, не fork, не archived, 6 open issues.
- СЧЁТ скиллов (сам): `ls skills | wc -l` = 55 папок, `find . -name SKILL.md | wc -l` = 55. Список в кадре = ep33/skill_names.txt (55 строк, по алфавиту, как в репозитории).
  README называет «30 Instagram skills» в одном разделе и «13 free skills» в marketplace.json — это устаревшие подборки; в ролике везде 55 = реальное число папок.
- Роли в кадре и подписи — по описаниям (frontmatter description) в SKILL.md:
  reel-analyzer (разбор чужого ролика: хук, структура, темп, визуал), viral-hook-writer («Write 10 hooks for the first 1-3 seconds… Mark the 3 you'd test first»),
  reel-scripter («full 30-45 second reel script… with on-screen text»), on-screen-text-writer (оверлеи для смотрящих без звука), caption-and-hashtags (подпись, хэштеги, первый комментарий),
  comment-responder (публичный ответ без ссылки + DM; сам рассчитан на их «Ootto comment monitor» / свой планировщик — в инструкции сказано честно, что без автоматизации Claude только пишет тексты),
  content-calendar («2-week reel posting calendar»), content-factory («runs the other skills in order»).
- Установка (дословно из README, в кадре терминала и в инструкции):
  `git clone --depth 1 https://github.com/Ootto-AI/claude-content-skills.git` + `bash claude-content-skills/install.sh`;
  `/plugin marketplace add Ootto-AI/claude-content-skills` + `/plugin install claude-content-skills@ootto-content-skills`.
  Вывод установщика в кадре — дословные echo-строки install.sh («Installing Ootto Content Skills...», «  installed <имя>», «Done. Restart Claude Code, then run a skill — e.g. /viral-hook-writer»);
  последнюю рекламную строку «Want this on autopilot instead? https://www.ootto.ai» не показываем. «Cloning into 'claude-content-skills'...» — стандартный вывод git.
- «Без Claude Code просто скопируй SKILL.md в claude.ai» — README, раздел Installation («No Claude Code? Just paste them»).
- Реклама: слово Ootto встречается в 39 из 55 SKILL.md (`grep -lic ootto skills/*/SKILL.md`) + бейджи/блоки в README. В ролике (сцена «Честно»), подписи и инструкции: «реклама их платного сервиса, он не нужен».
- Claude Code только на платных тарифах (Pro/Max/Team или API); Pro — $20 в месяц (помесячно). В ролике «Pro от $20 в месяц».
- Аватары-лица, окно браузера, страница репозитория, терминал, чат комментариев — отрисовка кодом (HTML/CSS/SVG, ep33/demo.html), без скриншотов, без логотипов GitHub/Instagram/Anthropic и без генерации картинок.
  Числа на странице репозитория (★641, ⑂107, MIT, 55) — реальные на 04.12.2026. Карточка «чужой вирусный ролик» и пункты разбора «Хук 0–3 с / Темп и кадры / Почему зашло» — иллюстрация того, что выдаёт reel-analyzer.
- Ориентир формата: вирусный ролик @vlad.proai на эту же тему (9 070 просмотров, 546 сохранений) — светлый фон, лаймовый акцент, сетка лиц, список папок. Свой макет и свои слова, не копия.

## Хук (скиллы virality + viral-hook-writer)
Варианты (≤12 слов):
1. «Пятьдесят пять ИИ-помощников для твоего блога, бесплатно.» ← ВЫБРАН: число + польза для зрителя («твоего блога») + «бесплатно», в первом кадре уже видно 55 лиц и число.
2. «Ведёшь блог один? Вот тебе команда из пятидесяти пяти.»
3. «Целая контент-команда внутри Клода. Бесплатно и с открытым кодом.»
4. «Кидаешь Клоду чужой вирусный ролик — он разбирает его по кадрам.»
5. «Шестьсот сорок звёзд на Гитхабе: контент-команда для Клода.»
6. «Хватит писать хуки вручную: Клод выдаст десять штук.»
7. «Сценарий этого ролика писали вот эти скиллы.» (правда: virality / viral-hook-writer / reel-scripter / humanizer из этого набора использовались при подготовке, но для новичка слабее)
8. «Пятьдесят пять ролей в одной папке. Бесплатно.»
9. «Не нанимай SMM-щика, пока не посмотришь это.» (отброшен: преувеличение)
10. «Блогер, держи пятьдесят пять помощников.»

## Озвучка (НЕ сгенерирована — делает владелец)
ep33/voice_text.txt — 320 символов с пробелами, 46 слов, оценка ~18–19 с. Затем `./finish.sh` (words.py → render.js → ../mux.sh ep33 DUR CTA).
Превью без голоса: `python3 make_est.py > out/est_words.json && node render.js out/est_words.json --tag=preview && bash mux_preview.sh` → out/ep33_preview_novoice.mp4.
