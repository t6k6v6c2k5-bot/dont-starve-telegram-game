# ep17 — Claude строит подводный мир в одном HTML-файле (источники, проверено 01.12.2026)

## Кейс (первоисточник)
- r/ClaudeAI 1xw376f «I built a swimmable underwater world in one 97 KB HTML file with Fable 5.2» — u/Any-Reputation8118, 14.11.2026, ↑15 751, 1010 комм.
  https://www.reddit.com/r/ClaudeAI/comments/1xw376f/ (пост + комментарии через Firecrawl/ScrapeCreators reddit/post-comments; сырой ответ по посту не сохранён в репозитории (src/reddit_raw.json — другие посты из поиска), клон репо — src/abyssal (локально))
  Цитаты поста: «one 97 KB HTML file with no images, 3D models, sound files or libraries»; «The initial build came from one prompt in Claude Code»;
  «a subagent that sees only the renders reports visual defects»; «Claude wrote all the code: the WGSL shaders, the seabed sculpted on the GPU,
  about two million kelp leaves and plants, and the Web Audio sound»; «Later prompts added the start menu, rock collision and Low/Medium/High detail levels»;
  «It works on phones too: a weak one runs at a low frame rate».
  Комментарии автора: «The actual Fable 5.2 work was around 2-3 hours I think? But I'm just on a Pro plan and was hitting limits frequently, so it took me ~3 days.»;
  «I didn't actually use the reference images, I just gave a vague description… consulting the visual critic subagent… looping like that until the subagent was relatively satisfied».
  Модель в заголовке — Fable 5.2 (модель Claude), работа в Claude Code. В ролике модель не называем, только «Claude».
- Репозиторий https://github.com/Noniv/abyssal-garden — MIT, © 2026 Maksymilian Dendura (LICENSE), коммит a596354 (14.11.2026).
  README: «The whole world fits in one 96 KB HTML file» (сам index.html = 99 514 байт ≈ 97,2 КиБ; демо noniv.github.io/abyssal-garden отдаёт тот же размер, 200 OK 01.12);
  «about two million kelp leaves and plants»; «A sunken wooden ship… Manta rays»; нужен WebGPU, Chrome/Edge; «A low-end phone (Samsung Galaxy A16) reaches about 20 fps at 670×372 on Low»;
  «Touch support is experimental»; сборка: Node.js 18+, `cd source && npm install && npm run build` (package.json: build = node build.mjs). Саму сборку в контейнере не запускали (чужой код) — команды взяты из README дословно.
  В репозитории нет упоминаний Claude — авторство Claude только со слов автора в посте.

## Проверка строк ролика
1. «Мечтаешь о своей игре, но не умеешь кодить?» — хук-вопрос.
2. «Claude построил подводный мир, где можно плавать» — пост («swimmable underwater world», Claude Code). Автор задавал описание и правки.
3. «Весь код написал сам и сам проверял картинку» — «Claude wrote all the code»; субагент-критик смотрел рендеры.
4. «Один файл на 97 килобайт — меньше фотографии» — пост (97 KB), файл 99 514 байт; обычное фото с телефона весит мегабайты (в кадре без цифры).
5. «Два миллиона листьев водорослей, затонувший корабль и скаты» — «about two million kelp leaves and plants», «sunken wooden ship», «manta rays».
6. «Из-за лимитов ушло три дня, и нужен свежий Chrome» — комментарий автора (Pro, лимиты, ~3 дня; 2–3 ч чистой работы); README: WebGPU, Chrome/Edge.
7. CTA.

## Картинки
- Скриншоты whale-fluke.jpg, light-rays.jpg из .github/screenshots репозитория (MIT) — в кадре подпись «скриншот: github.com/Noniv/abyssal-garden · MIT», в подписи © автора. Текст лицензии — assets/LICENSE_abyssal-garden.txt.
- Остальное рисованное (иллюстрация, не скриншоты).

## Инструкция для зрителя
- Поплавать: noniv.github.io/abyssal-garden (бесплатно, проверено 200 OK). Управление — по README.
- Своя игра: чат claude.ai, HTML-игра в окне артефакта (простая Canvas-игра, без WebGPU).

## Ограничения процесса
- Agent tool в этом запуске недоступен: отдельного фактчекера и верификатора-субагента не было, проверка и QA сделаны в той же сессии по первоисточникам выше.
- Whisper распознал «и скаты» как «из каты» — на слух слитно, но слово читается; «97» → одно слово, выровнено в mk.py.
