# ep37 — «Сайт для своего дела за вечер: Claude пишет, хостинг бесплатный» (Claude + GitHub Pages)

Проверка 04.12.2026 через Firecrawl (официальные страницы):

## Claude (support.claude.com)
- «What are artifacts and how do I use them?» (support.claude.com/en/articles/17153992): «Artifacts are available on Free, Pro, Max, Ultra, Team, and Enterprise plans»;
  таблица: «Create artifacts in a chat» ✅ Free; Claude делает артефакты из «single-page websites». Требуется включённый
  **Code execution and file creation** (в новом меню **Create and edit files**) в Settings > Capabilities.
- «Create and edit files with Claude» (articles/12111783): «available to all Claude users (Free, Pro, …)», на Free включено по умолчанию;
  «Claude will generate the file, which you can then download directly from the conversation»; Claude может делать текстовые файлы (.csv, .md, .html).
  → «Получаешь готовый сайт даже на бесплатном плане» + «скачай файл index.html».
- «Share artifacts» (articles/9547008): ссылка «Anyone with the link» — только Pro и выше (на Free нет; Publish только для legacy-артефактов до 16.09.2026).
  → Поэтому на бесплатном плане сайт выкладываем сами (GitHub Pages), а не ссылкой из Claude.
- Лимиты бесплатного плана упомянуты общо («есть лимиты сообщений»), цифры не называем.
- Кнопки внутри claude.ai в ролике не показаны: окно чата нарисовано обобщённо (заголовок «Claude», поле «Ответить…» — иллюстрация).

## GitHub Pages (docs.github.com)
- creating-a-github-pages-site: «available in public repositories with GitHub Free»; имя репозитория `<user>.github.io` строчными;
  «+» → **New repository** → **Add README** → **Create repository**; Settings → **Pages** → **Visit site**; публикация «up to 10 minutes»;
  входной файл `index.html`.
- configuring-a-publishing-source: Settings → Pages → «Build and deployment» → Source **Deploy from a branch** → ветка → папка **/(root)** → **Save**.
- adding-a-file-to-a-repository: **Add file** → **Upload files**, файл до 25 MiB. Кнопка **Commit changes** — стандартная зелёная кнопка GitHub
  при коммите в текущую ветку (в статье описан вариант с новой веткой «Propose changes»); в гайде так и подписано.
- github-pages-limits: «not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site,
  or any other website that is primarily directed at either facilitating commercial transactions…»; сайт до 1 ГБ, мягкий лимит трафика 100 ГБ/мес.
  → Честная строка «для магазина с оплатой этого мало» и в гайде прямой пересказ запрета. Сайт-визитка с ценами и записью через мессенджер
  не проводит транзакций, но риск трактовки остаётся (см. «Сомнения»).

## Cloudflare Pages (альтернатива в гайде)
- developers.cloudflare.com/pages/get-started/direct-upload: Workers & Pages → **Create application** → **Get started** → **Drag and drop your files** →
  имя проекта → **Deploy site**; адрес `<PROJECT_NAME>.pages.dev`. Limits: Free план, 500 сборок/мес, до 20 000 файлов, 100 проектов.

## Домен
- pricing.registrar.cloudflare.com: .com $11.17 регистрация и продление (с 01.11.2026; at-cost). → «.com около $11 в год», по желанию.

## Что нарисовано (всё кодом, HTML/CSS, demo.html)
Выдуманный «Барбер Макс · Львів» (не реальный бизнес), телефон +380 00 000 00 00 (заведомо фиктивный), адрес barbermax.github.io — иллюстрация.
Окно GitHub: только проверенные надписи (Add file → Upload files, Settings → Pages, Deploy from a branch, main · /(root) · Save, Public).
Код в окне claude.ai — иллюстрация, не вывод Claude.

## Хук (virality + viral-hook-writer), кадр 0 = готовый сайт на телефоне
1. «Сайт для твоего дела за вечер и ноль гривен.» ← ВЫБРАН: результат в кадре 0 (сайт барбера на телефоне, адрес .github.io, штамп «0 ₴ хостинг» на 1,25 с), про зрителя, цифра.
2. «Барберу нужен сайт? Клод соберёт его за вечер.» (сужает аудиторию до одной профессии)
3. «Сайт за ноль гривен: Клод пишет, Гитхаб хостит.»
4. «Хватит платить за сайт-визитку.» (контрариан; цены веб-студий не проверены — отброшен)
5. «Опиши своё дело словами — получишь сайт.»
6. «Мастеру маникюра сайт за вечер, бесплатно.»
7. «Твой салон без сайта теряет клиентов.» (непроверяемое утверждение — отброшен)
8. «Свой адрес в интернете за один вечер.»
9. «Сайт-визитка без программиста и без хостинга.»
10. «Клиенты ищут тебя в Гугле? Вот сайт за ноль гривен.»

## Озвучка
Gemini TTS, голос Puck, модель gemini-3.1-flash-tts-preview, 1 вызов (из лимита 2) → out/voice_a.mp3 (25,4 с).
Паузы ужаты и темп ×1,15: `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.15,atempo=1.15` → out/voice.mp3 (20,95 с).
Текст 319 знаков, 50 токенов; «Клод» не склоняется («Открываешь Клод», «Напиши «Клод»»), «ноль гривен» словами, GitHub Pages написано «Гитхаб Пейджес».
Whisper (faster-whisper small, ffmpeg → numpy) слышит все 50 слов 1:1, «github pages» на финальном миксе.
Финал: ./finish.sh (words → render.js → ../mux.sh ep37). ElevenLabs не использовался.
