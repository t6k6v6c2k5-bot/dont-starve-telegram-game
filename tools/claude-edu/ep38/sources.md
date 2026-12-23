# ep38 — «Хватит платить за подписки: 5 бесплатных замен с открытым кодом»

Проверка 07.12.2026: цены через Firecrawl (официальные страницы, локация US), репозитории через `gh api -X GET search/repositories -f q='repo:…'`, README через raw.githubusercontent.com (REST `repos/…/readme` в этой сессии закрыт, 403).

## Цены платных подписок (USD, официальные страницы, тариф для США)
| Подписка | Цена | Источник |
|---|---|---|
| Adobe Photoshop (single app) | US$22.99/мес (annual, billed monthly) или **US$263.88/год** предоплатой | adobe.com/products/photoshop/plans.html (FAQ «How much does Photoshop cost?») |
| CapCut Pro | US$19.99/мес помесячно, **US$179.99/год** | capcut.com/pricing |
| Canva Pro | **US$144/год** «for one person» (вкладка Yearly; помесячную цену страница без клика не показала — не используем) | canva.com/pricing |
| Notion Plus | $10/мес при оплате за год → **$120/год** ($12 помесячно) | notion.com/pricing + notion.com/releases/2024-06-26 (таблица «New annual plan price $10 / monthly $12») |
| Microsoft 365 Personal | **$99.99/год** ($9.99/мес помесячно; акция $69.99 первый год не учитываем) | microsoft.com/en-us/microsoft-365/buy/compare-all-microsoft-365-products |

Сумма по годовым ценам: 263.88 + 179.99 + 144 + 120 + 99.99 = **$807.86/год** → в голосе «больше восьмисот долларов в год» (верно, берём самые дешёвые годовые варианты, без акций).
Курс: НБУ, bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD — **45,1116 ₴ за $1 на 07.12.2026** → 807.86 × 45.1116 = 36 443,9 ≈ **36 444 ₴**.
Оговорка: цены для Украины на сайтах вендоров могут отличаться (валюта/налоги) — в подписи и гайде сказано «тарифы для США, твой счёт может отличаться».

## Замены (все бесплатные, открытый код)
| Замена | GitHub (stars · лицензия · pushed · archived) | Официально |
|---|---|---|
| GIMP | GNOME/gimp (зеркало GitLab) · 6 646★ · GitHub «NOASSERTION», на gimp.org GPL-3.0 · 2026-12-07 · false | gimp.org: «Free & Open Source Image Editor», Linux/macOS/Windows, свежий релиз 3.2.8 |
| Kdenlive | KDE/kdenlive (зеркало) · 6 272★ · GPL-3.0 · 2026-12-07 · false | kdenlive.org: «free and open-source video editor», Linux/Windows/macOS/BSD, релиз 26.08.3 |
| Penpot | penpot/penpot · 63 260★ · MPL-2.0 · 2026-12-07 · false | README «the open-source design platform», self-host; penpot.app/pricing: план Professional бесплатный «with no limits on features», работает в браузере |
| AppFlowy | AppFlowy-IO/AppFlowy · 80 103★ · AGPL-3.0 · 2026-12-07 · false | README «The Open Source Alternative To Notion»; appflowy.com/pricing: бесплатный Personal (1 владелец, до 100 МБ), cross-platform; импорт Notion .zip (Markdown & CSV) — appflowy.com/guide/import-from-notion, docs.appflowy.io (обрабатывает сервер, нужен аккаунт) |
| LibreOffice | LibreOffice/core (зеркало) · 4 745★ · GitHub GPL-3.0 (сам проект MPL-2.0) · 2026-12-07 · false | libreoffice.org: «Free and private office suite», Writer/Calc/Impress/Draw/Base/Math |
Звёзды в кадре только у Penpot (63k) и AppFlowy (80k): у остальных GitHub — зеркала, звёзды не отражают популярность.

## Отброшено
- AFFiNE (toeverything/AFFiNE, 82 572★) — тоже замена Notion, но лицензия на GitHub NOASSERTION (смешанная); взяли AppFlowy (чистая AGPL-3.0, есть официальный импорт из Notion).
- Krita (KDE/krita 10 893★, GPL-3.0) — сильнее для рисования, чем для фото; для «вместо Photoshop» взяли GIMP (уже был в ep16, но там угол «Claude + MCP», здесь — экономия).
- darktable (13 578★) вместо Lightroom — Lightroom не в списке, тариф Photography $19.99/мес вместе с Photoshop усложняет счёт.
- Shotcut (mltframework/shotcut 15 887★) — равноценная замена CapCut; в ролике Kdenlive, Shotcut можно упомянуть в Директе при вопросах.
- ONLYOFFICE DesktopEditors (5 877★, AGPL-3.0) — ближе к MS Office по виду, но LibreOffice узнаваемее.
- Bitwarden (замена 1Password), Nextcloud (замена облаку) — Nextcloud требует свой сервер (не 0 ₴), менеджеры паролей — менее массовая подписка.
- Цена Canva Pro помесячно — не проверена (страница отдаёт годовую вкладку), не показываем.

## Честные строки
- Не копии один в один: в Penpot нет библиотеки шаблонов Canva (Penpot — инструмент дизайна/макетов); в Kdenlive нет шаблонов и генерации видео нейросетью CapCut.
- GIMP, Kdenlive, LibreOffice — только компьютер. AppFlowy есть на телефоне, Penpot — в браузере.
- Claude: «Застрянешь, Клод подскажет» — Claude отвечает на вопросы «где в меню…» (бесплатный план). Пример в кадре и в гайде: GIMP → Слой → Прозрачность → Добавить альфа-канал; «Выделение смежных областей», клик по фону; Delete. Окно чата нарисовано обобщённо, ответ — иллюстрация, а не вывод Claude.

## Хук (virality + viral-hook-writer), кадр 0 = чек подписок с вычеркнутыми строками
1. «Пять подписок стоят больше восьмисот долларов в год, а замены бесплатные.» ← ВЫБРАН: результат-чек в кадре 0 (5 строк, итог $807.86, вычёркивание идёт с кадра 0, штамп «$0 · бесплатные замены» на 1,7 с), цифра, про зрителя.
2. «Хватит платить за подписки.» (стал заголовком в кадре)
3. «Ты платишь за то, что есть бесплатно.»
4. «Отмени эти пять подписок — замены бесплатные.» (звучит как совет отменить всё — отброшен)
5. «Фотошоп, Канва, Ноушн: у каждого есть бесплатная замена.»
6. «Восемьсот долларов в год на подписки? Можно ноль.»
7. «Тридцать шесть тысяч гривен в год уходит на подписки.» (не у всех все пять — отброшен)
8. «Пять программ, которые экономят тебе зарплату.» (преувеличение — отброшен)
9. «Платишь за Фотошоп? Есть бесплатный.»
10. «Сохрани: пять бесплатных замен платным программам.»

## Озвучка
Gemini TTS, голос Puck, модель **gemini-3.8-flash-tts** (по умолчанию), **1 вызов** → out/voice_a.mp3 (20,8 с).
Паузы ужаты и темп ×1,06: `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.2:stop_threshold=-40dB:stop_silence=0.15,atempo=1.06` → out/voice.mp3 (19,0 с).
Текст 327 знаков, 49 токенов; «Клод» только в именительном; числа словами; бренды кириллицей (Фотошоп, Кап Кат, Кейденлайв, Канву, Пенпот, Ноушн, Эпфлоуи, Либре Офис), в субтитрах — латиницей.
Whisper (faster-whisper small, ffmpeg → numpy) на финальном миксе: все 49 слов на месте, бренды слышатся близко («гимб», «Кейден Лайф», «Пенпот», «Эпфлоуэй», «Либро офис»; «Канву» → «канвел»).
Финал: ./finish.sh (words → render.js → ../mux.sh ep38), затем −1,2 дБ (mux дал −13,6 LUFS) → −14,9 LUFS. ElevenLabs не использовался.

## Что нарисовано (всё кодом, demo.html)
Иконки — обобщённые (фото, хлопушка, палитра, блокнот, документ), без логотипов; названия — текстом.
