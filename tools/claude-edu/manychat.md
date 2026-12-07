# ManyChat: тексты для Директа (комментарий «КЛОД» → сообщение)

Настройка на каждый ролик: Automation → New → Instagram → «User comments on your Post or Reel» →
Specific post (выбрать ролик) → Keywords: Клод, КЛОД, клод, Claude → «Reply to comment publicly» ВКЛ
(тексты ниже) → «Send DM» → текст из блока ролика → Set Live.
Публичные ответы (ManyChat чередует, чтобы не выглядело как спам):
- Отправил в Директ 👌
- Лови в сообщениях 📩
- Уже в Директе, проверь 🙂

Проверка: написать «Клод» под роликом со второго аккаунта, сообщение должно прийти за ~30 с.
Если сообщение не пришло — проверь «Запросы» в Директе: первое сообщение иногда попадает туда.

## УНИВЕРСАЛЬНАЯ автоматизация (одна на все ролики, проще всего)
Trigger: User comments on your Post or Reel → Any Post or Reel → Keywords: Клод, КЛОД, клод, Claude
Публичный ответ: «Отправил в Директ 👌» / «Лови в сообщениях 📩» / «Уже в Директе, проверь 🙂»
Сообщение в Директ (кнопка «Открыть инструкции» → https://t.me/ya_promptik):
Привет! Это Промптик ✏️
Пошаговые инструкции ко всем роликам лежат в Telegram — там команды, ссылки на проекты и честно, что не работает 👇
https://t.me/ya_promptik
Новые разборы каждый день 🔥

---

## ep02 — лес (Meshtastic)
Держи 👇 Как спрашивать Claude из леса без связи
1) Две LoRa-рации с прошивкой Meshtastic 868 МГц (Heltec, LilyGO, RAK): одна с собой, одна дома.
2) Дома компьютер с интернетом (ПК или Raspberry Pi) и ключ Claude API.
3) Прошей рации: flasher.meshtastic.org. Регион RU, мощность не выше 14 dBm (25 мВт, без регистрации).
4) На домашнем компьютере поставь MESH-API: github.com/mr-tbot/mesh-api, выбери Claude, вставь ключ.
5) Пиши домашней рации в личку: /ai-XX вопрос (суффикс покажет MESH-API).
Важно: одно сообщение около 100 русских символов, в лесу дальность обычно пара км, далеко поможет ретранслятор повыше. Интернет нужен только дома. В вопросах здоровья и безопасности ИИ не верь вслепую.
Все инструкции и новые разборы: t.me/ya_promptik/3

## ep03 — машина (OBD-II)
Держи 👇 Как подключить Claude к машине
1) Нужен ноутбук с Claude Desktop или Claude Code, с телефона не работает.
2) Адаптер OBD-II (ELM327). Дешёвые клоны «v2.1» часто глючат, надёжнее OBDLink или vLinker.
3) MCP-сервер на выбор:
• github.com/petrpatek/obd2-mcp-server (любой ELM327, есть Bluetooth)
• github.com/iamneilroberts/shadetree-ai (только чтение, USB OBDLink EX)
• github.com/october-dev/car-use (Wi-Fi/USB)
4) Машина стоит, зажигание включено. Адаптер в разъём под рулём, подключи к ноутбуку, добавь сервер в Claude по README.
5) Спроси: «Прочитай коды ошибок и объясни простыми словами».
Безопасность: только чтение и только на стоянке, ошибки не стирай, адаптер не оставляй в разъёме (сядет аккумулятор). Мигает «Чек» — не езди. Диагноз ставит механик.
Все инструкции и новые разборы: t.me/ya_promptik/4

## ep04 — самолёты (ADS-B)
Держи 👇 Как Claude узнаёт, какие самолёты над домом
1) USB-приёмник RTL-SDR и антенна на 1090 МГц. На подоконнике видно десятки км, на крыше часто 100+.
2) Компьютер с Claude Desktop.
3) Поставь драйвер RTL-SDR и dump1090, затем MCP-сервер AetherLink-SDR-MCP: github.com/N-Erickson/AetherLink-SDR-MCP (по README), добавь его в Claude Desktop.
4) Запусти приём, подожди 30–60 секунд и спроси: «Какие самолёты сейчас над домом?»
Важно: видно не всё, военные и некоторые старые борты не передают ADS-B, пункта назначения в сигнале нет. Мы только принимаем открытый сигнал. Не публикуй данные о военных бортах и аэродромах и свои координаты.
Все инструкции и новые разборы: t.me/ya_promptik/5

## ep05 — телевизор (smartest-tv)
Держи 👇 Как управлять телевизором через Claude
1) ТВ LG, Samsung, Roku, Android TV или Fire TV + компьютер на macOS/Linux с Python 3.11+ в той же сети.
2) В терминале: pip install "stv[all]"
3) stv setup — найдёт ТВ. На LG/Samsung нажми «Разрешить», на Android/Fire TV введи PIN.
4) Проверка: stv play youtube "lofi" (если что-то не так — stv doctor).
5) Claude Code: claude mcp add tv -- python3 -m smartest_tv
Claude Desktop: Настройки → Developer → Edit Config:
{"mcpServers":{"tv":{"command":"python3","args":["-m","smartest_tv"]}}}
6) Пиши Claude: «Включи на Ютубе музыку для учёбы», «Сделай потише», «Выключи ТВ».
Работают только зарубежные сервисы, Кинопоиска/ivi/Okko нет. Проект: github.com/Hybirdss/smartest-tv (бесплатно).
Все инструкции и новые разборы: t.me/ya_promptik/6

## ep06 — 3D-принтер (OpenSCAD)
Все инструкции: t.me/ya_promptik/9

## ep07 — подборка 5 вещей
Все инструкции: t.me/ya_promptik/10

## ep12 — лимит Claude (3 приёма)
Держи 👇 Как растянуть лимит Claude (по официальной справке Anthropic)
1) Новая тема — новый чат: длинная переписка тратит лимит быстрее. Если нужен контекст — попроси у Claude краткое резюме и вставь его в новый чат.
2) Документы, к которым возвращаешься, загрузи в Проект («Знания проекта»). Повторно они считаются меньше (кэш). После долгого перерыва первое сообщение снова учтёт их полностью.
3) Задавай вопросы пачкой — одним сообщением, сразу с контекстом.
Сколько осталось: Настройки → Использование (платные планы): окно на 5 часов и недельный лимит.
Честно: лимит не отменить, приёмы только растягивают его.
Пошаговая инструкция: https://telegra.ph/Kak-rastyanut-limit-Claude-3-oficialnyh-priyoma-11-30
Все инструкции: t.me/ya_promptik

## ep11 — магнитола (Claude + ADB)
Держи 👇 Как проверить, что на самом деле внутри твоей Android-магнитолы
1) На магнитоле: Настройки → О системе → 7 раз «Номер сборки» → включи отладку по USB и по сети.
2) Ноутбук в той же Wi-Fi + Android Platform-Tools (adb).
3) adb connect IP:5555 → «Разрешить» на экране.
4) Claude Code: «сначала бэкап, покажи список и жди ок, только отключай, не трогай CarPlay/радио/камеру».
Только своё устройство, после работы выключи отладку по сети.
Пошагово: https://telegra.ph/CHto-na-samom-dele-vnutri-tvoej-magnitoly-Claude--ADB-11-30
Все инструкции: t.me/ya_promptik

## ep14 — шпаргалка «8 проектов» (Директ, ≤1000 симв.)
Привет! Держи все 8 проектов, которые подключают Claude к реальным вещам 👇
1. Рации без интернета — MESH-API
2. Ошибки машины — shadetree-ai
3. Самолёты над домом — AetherLink SDR
4. Телевизор — smartest-tv
5. 3D-печать — openscad-mcp
6. Умный дом — ha-mcp
7. Сон и пульс с Garmin — garmin_mcp
8. Minecraft — mindcraft
Пошаговые инструкции для новичков к каждому — в закрепе канала: t.me/ya_promptik/7

## ep13 — печатная плата (Claude + KiCad)
Держи 👇 Как Claude проектирует печатную плату для твоего устройства
1) Поставь KiCad 10 (kicad.org) и включи: Настройки → Plugins → Enable KiCad API.
2) Поставь uv и подключи сервер: claude mcp add kicad -- uvx kicad-mcp-pro (по умолчанию только чтение).
3) Отдельная папка проекта под git, опиши Claude устройство: питание, датчики, размер.
4) Проверь схему сам по даташитам, выгрузи Gerber и закажи на заводе.
Пошагово: https://telegra.ph/Claude-proektiruet-pechatnuyu-platu-KiCad--MCP-11-30
Все инструкции: t.me/ya_promptik

## ep15 — телескопы (Claude + Stellarium MCP)
Держи 👇 Как дать Claude «телескоп» бесплатно
1) Поставь Stellarium (stellarium.org) и Node.js LTS.
2) В Stellarium: F2 → Plugins → Remote Control → Load at startup, перезапусти → configure → Server enabled (порт 8090).
3) Подключи: claude mcp add stellarium -- npx -y stellarium-mcp (или в конфиг Claude Desktop: "command": "npx", "args": ["-y", "stellarium-mcp"]).
4) Спроси: «Я в [город]. Что красивого видно сегодня ночью? Наведи Stellarium».
Настоящие телескопы-роботы (StellarDock) — платно: Claude составит план, бронируешь сам.
Пошагово: https://telegra.ph/Claude-i-teleskop-plan-nochi-nablyudenij-Stellarium--MCP-11-30
Все инструкции: t.me/ya_promptik

## ep16 — шпаргалка «8 бесплатных программ вместо платных» (Директ, ≤1000 симв.)
Привет! Держи 8 бесплатных программ, в которых Claude работает сам 👇
1. Photoshop → GIMP: github.com/gimp-mcp/gimp-mcp
2. Illustrator → Inkscape: github.com/aravindev/inkscape_mcp
3. AutoCAD → FreeCAD: github.com/neka-nat/freecad-mcp
4. Zapier → n8n: github.com/czlonkowski/n8n-mcp
5. Premiere Pro → Shotcut: github.com/matrodrigs/shotcut-mcp
6. MS Office → LibreOffice: github.com/quazardous/nelson-mcp
7. Audition → Audacity: github.com/xDarkzx/Audacity-MCP
8. Sibelius → MuseScore: github.com/ghchen99/mcp-musescore
Нужен компьютер и Claude Desktop или Claude Code. Каждая ставится за 5–15 минут.
Пошагово для новичков: https://telegra.ph/8-besplatnyh-programm-vmesto-platnyh--i-Claude-rabotaet-v-nih-sam-12-01
Все инструкции: t.me/ya_promptik

## ep17 — подводный мир в одном HTML-файле (Claude Code, Abyssal Garden)
Держи 👇 Подводный мир от Claude и как сделать свою игру
1) Поплавай: в Chrome/Edge открой noniv.github.io/abyssal-garden → Dive in (WASD — плыть, мышь — смотреть).
2) Своя игра: в чате claude.ai попроси «игру в одном HTML-файле: рыбка собирает жемчуг и уворачивается от медуз, управление стрелками, всё рисуй кодом».
3) Улучшай по одной просьбе и скачай файл — работает без интернета.
Код мира открыт (MIT): github.com/Noniv/abyssal-garden
Пошагово: https://telegra.ph/Claude-i-podvodnyj-mir-igra-v-odnom-HTML-fajle-12-01
Все инструкции: t.me/ya_promptik

## ep18 — шпаргалка «Подключи Claude к реальным вещам, часть 2» (Директ, ≤1000 симв.)
Привет! Держи 8 проектов, где Claude управляет настоящими вещами 👇
1. iPhone через плату ESP32: github.com/onehumanbeing/esp32-iphone-agent
2. Робопёс Unitree Go2: github.com/lpigeon/unitree-go2-mcp-server
3. Робот Stack-chan: github.com/migratorywhale/stackchan-mcp
4. Роботы на ROS: github.com/robotmcp/ros-mcp-server
5. Прошивка Arduino/ESP32: github.com/jl-codes/platformio-mcp
6. Осциллограф Rigol: github.com/erebusnz/rigol-mcp
7. LED-лента WLED: github.com/timrogers/wld
8. Экран лимитов Claude: github.com/zacharyinserra/deskhub
Нужно своё железо и компьютер с Claude Desktop или Claude Code. Установка 15–60 минут.
Пошагово для новичков: https://telegra.ph/Podklyuchi-Claude-k-realnym-veshcham-chast-2-8-open-source-proektov-12-01
Все инструкции: t.me/ya_promptik

## ep19 — карусель «Сайт от Claude без вида „сделано ИИ“: 5 скиллов» (Директ, ≤1000 симв.)
Привет! Держи 5 скиллов для Claude Code, ставь по порядку 👇
1. UI UX Pro Max (дизайн-система): github.com/nextlevelbuilder/ui-ux-pro-max-skill
/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill
2. Frontend Design от Anthropic:
/plugin install frontend-design@claude-plugins-official
3. Taste Skill (сборка страницы):
/plugin marketplace add Leonxlnx/taste-skill
/plugin install taste-skill@taste-skill
4. Emil Kowalski (анимации):
/plugin marketplace add emilkowalski/skills
/plugin install emil@emilkowalski
5. Impeccable (проверка), в терминале: npx impeccable install
Нужен Claude Code. Пошагово для новичков: https://telegra.ph/Sajt-ot-Claude-bez-vida-sdelano-II-5-skillov-i-poryadok-ustanovki-12-01
Все инструкции: t.me/ya_promptik

## ep20 — чековый принтер (Директ)
Привет! Вот как Claude печатает тебе план на день 🧾
1. Купи чековый термопринтер 58 мм с USB (напр. Xprinter XP-58IIH, ~$30, в Украине ~1600 ₴) и термобумагу. Краска не нужна.
2. Нужен компьютер с Claude Code (проще Linux/macOS; на Windows — только сетевой принтер).
3. Поставь бесплатный скилл tearoff: github.com/bennybuoy/tearoff
4. Скажи Claude: «распечатай план на день» — лента с погодой и делами. Ещё списки покупок, рецепты, судоку.
Нет принтера? Попробуй виртуальную ленту в браузере.
Пошагово для новичков: https://telegra.ph/Claude-pechataet-plan-na-den-na-chekovom-printere-12-01
Все инструкции: t.me/ya_promptik

## ep22 — брелок за $20, Claude спрашивает разрешения (Директ)
Привет! Вот как сделать брелок, на котором Claude спрашивает разрешения, а ты отвечаешь кнопкой 🔘
1. Купи M5StickC Plus2 (~$20–25 на AliExpress, в Украине ~1000–1500 ₴ на Prom) и кабель USB-C.
2. Нужно приложение Claude для Mac или Windows (Linux не подходит).
3. Залей открытую прошивку Anthropic через PlatformIO: github.com/Martin78b/claude-desktop-buddy-plus2 (порт для Plus2; оригинал github.com/anthropics/claude-desktop-buddy).
4. В Claude: Help → Troubleshooting → Enable Developer Mode → Developer → Open Hardware Buddy → Connect.
5. Claude хочет запустить команду — брелок мигает: A — да, B — нет.
Честно: это функция для мейкеров, без официальной поддержки.
Пошагово для новичков: https://telegra.ph/Brelok-za-20-Claude-sprashivaet-razresheniya-ty-zhmyosh-knopku-12-01
Все инструкции: t.me/ya_promptik

## ep21 — шпаргалка «Подключи Claude к дому и мастерской, часть 3» (Директ, ≤1000 симв.)
Привет! Держи 8 проектов, где Claude работает с техникой дома и в мастерской 👇
1. Вышивка ZigZag: github.com/simpsoka/zigzag
2. Розетки и лампы Tapo: github.com/mihai-dinculescu/tapo
3. E-ink экран TRMNL: github.com/usetrmnl/trmnl-agent-skills
4. Солнце и батареи Victron: github.com/lubosstrejcek/victron-tcp
5. Zigbee-датчики: github.com/alexpfau/zigbee2mqtt-mcp
6. Bluetooth-датчики: github.com/es617/ble-mcp-server
7. Логический анализатор: github.com/KenosInc/sigrok-mcp-server
8. Домашний принтер: github.com/steveclarke/mcp-printer
Нужно своё железо и компьютер с Claude Desktop или Claude Code. Установка 10–40 минут.
Пошагово для новичков: https://telegra.ph/Podklyuchi-Claude-k-domu-i-masterskoj-chast-3-8-open-source-proektov-12-01
Все инструкции: t.me/ya_promptik

## ep23 — Claude строит в Minecraft (Директ)
Привет! Вот как пустить Claude в Minecraft строителем 🧱
1. Нужна Minecraft Java версии 1.21.11, Claude Desktop (бесплатный), Node.js и Git.
2. Claude Desktop → Settings → Developer → Edit Config: подключи бесплатный minecraft-mcp-server (github.com/yuniko-software/minecraft-mcp-server), полностью перезапусти Claude.
3. Творческий мир с читами → ESC → «Открыть для сети», порт 25565 → заходит ClaudeBot.
4. Дай ему блоки: /give ClaudeBot minecraft:oak_planks 64
5. Напиши Claude: «В Minecraft построй домик 5×5». Начинай с простого: каждый блок — отдельная команда.
Пошагово для новичков: https://telegra.ph/Claude-stroit-dom-v-Minecraft-za-tebya-12-01
Все инструкции: t.me/ya_promptik

## ep24 — шпаргалка «Старое железо в ящике? Claude вернёт его к жизни» (Директ, ≤1000 симв.)
Привет! Держи 8 способов оживить старый Raspberry Pi, телефон или ноутбук с Claude 👇
1. Pi режет рекламу: github.com/hexamatic/pihole-mcp
2. Android → панель на столе: github.com/ersinkoc/phonebox
3. Ноутбук → кинотеатр: github.com/jaredtrent/jellyfin-mcp
4. Своё фото-облако: github.com/drolosoft/immich-photo-manager
5. Планшет → календарь семьи: github.com/caspii/dinkydash
6. Старый ПК → сервер: github.com/im-xiangda-li/ProxmoxMCP-Plus
7. Архив бумаг: github.com/barryw/PaperlessMCP
8. Википедия на диске: github.com/cameronrye/openzim-mcp
Сначала ставится сама программа (Pi-hole, Jellyfin, Immich и т. д.), 30–90 минут. Proxmox стирает диск ПК.
Пошагово для новичков: https://telegra.ph/Staroe-zhelezo-v-yashchike-8-sposobov-ozhivit-Raspberry-Pi-telefon-i-noutbuk-s-Claude-12-02
Все инструкции: t.me/ya_promptik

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

## ep26 — 6 настольных игр против Claude (Директ)
Привет! Вот как сыграть с Claude в настольные игры ♟
1. Нужен компьютер с Python 3.10+ и Claude Desktop или Claude Code.
2. Скачай бесплатную программу Game Master: github.com/theferalcode-pixel/game-master-mcp (Code → Download ZIP).
3. Поставь библиотеку: pip install mcp
4. Подключи к Claude: claude mcp add game-master -- python3 <папка>/game_master.py.
5. Скажи Claude: «Новая партия в шахматы, ты играешь чёрными». Доска в браузере: python3 server.py → http://127.0.0.1:8777/
Честно: проект маленький, а каждый ход Claude тратит лимит сообщений.
Пошагово для новичков: https://telegra.ph/6-nastolnyh-igr-protiv-Claude--besplatno-12-02
Все инструкции: t.me/ya_promptik

## ep29 — шпаргалка «Свет отключили? Claude поможет пережить блэкаут» (Директ, ≤1000 симв.)
Привет! Держи 8 проектов на блэкаут с Claude 👇
1. График отключений в Claude Code: github.com/kirilpolishchukdev-art/svitlo-guard
2. Кубик с графиком света: github.com/defydef1/claude-cube-smalltv-ultra
3. Инвертор Deye: github.com/DeyeCloudDevelopers/deyecloud-skills
4. Инвертор Growatt: github.com/ratoshniuk/growatt-mcp-server
5. Солнце на завтра: github.com/weather-mcp/weather-mcp
6. Тарелка Starlink: github.com/piersdd/starlink-blade-mcp
7. Радио без вышек: github.com/dpup/meshcore-mcp
8. Без интернета: github.com/nicedreamzapp/claude-code-local
Сам Claude работает через интернет (мобильный или Starlink); №8 — локальная модель, ставь её заранее.
Пошагово для новичков: https://telegra.ph/Svet-otklyuchili-8-proektov-s-kotorymi-Claude-pomogaet-perezhit-blehkaut-12-03
Все инструкции: t.me/ya_promptik

## ep30 — шпаргалка «Делаешь контент? Claude станет твоей студией» (Директ, ≤1000 симв.)
Привет! Держи 8 бесплатных инструментов для контента с Claude 👇
1. Монтаж видео: github.com/browser-use/video-use
2. Ролики с титрами: github.com/heygen-com/hyperframes
3. Мультик-шортсы: github.com/mromidev/claude-animated-shorts
4. Озвучка и песни: github.com/leemysw/yovoice
5. Музыка в браузере: github.com/williamzujkowski/live-coding-music-mcp
6. Игры в Godot: github.com/Coding-Solo/godot-mcp
7. Дизайн макетов: github.com/ZSeven-W/openpencil
8. Схемы «от руки»: github.com/yctimlin/mcp_excalidraw
Нужен компьютер и Claude Code; для монтажа — ключ ElevenLabs.
Пошагово для новичков: https://telegra.ph/Delaesh-kontent-8-besplatnyh-instrumentov-s-kotorymi-Claude-stanovitsya-tvoej-studiej-12-03
Все инструкции: t.me/ya_promptik

## ep31 — шпаргалка «Паяешь или собираешь электронику? Claude на рабочем столе» (Директ, ≤1000 симв.)
Привет! Держи 8 open-source проектов для электроники с Claude 👇
1. ESP32 на стенде: github.com/SensorsIot/Embedded-AI-Harness
2. Прошивка STM32: github.com/zhinkgit/embeddedskills
3. Отладка зависаний: github.com/Adancurusul/embedded-debugger-mcp
4. Общий UART-терминал: github.com/akira-init1/ChannelTerm
5. Симулятор платы: github.com/w1ne/labwired-core
6. Схема кодом → KiCad: github.com/circuit-synth/circuit-synth
7. Проверка платы: github.com/aklofas/kicad-happy
8. Настройка 3D-печати: github.com/MaxEllis/orcaslicer-mcp
Нужен компьютер и Claude Code; для №1 — Raspberry Pi.
Пошагово для новичков: https://telegra.ph/Payaesh-ili-sobiraesh-ehlektroniku-8-open-source-proektov-gde-Claude-pomogaet-na-rabochem-stole-12-03
Все инструкции: t.me/ya_promptik

## ep28 — Claude ведёт стрим в OBS (Директ)
Привет! Вот как подключить Claude к OBS 🎬
1. Нужен компьютер, бесплатная OBS Studio 31+, Node.js (nodejs.org) и Claude Desktop.
2. В OBS: Сервис → Настройки сервера WebSocket → «Включить», скопируй пароль.
3. Claude Desktop: Настройки → Developer → Edit Config, добавь сервер obs: команда npx, аргументы -y obs-mcp@latest, пароль в OBS_WEBSOCKET_PASSWORD (готовый блок — в инструкции).
4. Перезапусти Claude и напиши: «Переключи на камеру и начни запись».
Честно: проект любительский (обновлялся в августе 2025), каждая команда тратит лимит сообщений.
Пошагово для новичков: https://telegra.ph/Claude-vedyot-tvoj-strim-v-OBS-obs-mcp-12-04
Все инструкции: t.me/ya_promptik

## ep32 — Claude проверяет плату до заказа (Директ)
Привет! Вот как научить Claude проверять плату KiCad 🔍
1. Нужны: компьютер, KiCad с твоим проектом, Python 3.10+ и Claude Code (платная подписка Claude или API-ключ).
2. В Claude Code введи по очереди:
/plugin marketplace add aklofas/kicad-happy
/plugin install kicad-happy@kicad-happy
3. Открой Claude Code в папке проекта и попроси проверить плату перед заказом.
4. Исправь найденное в KiCad и попроси проверить ещё раз.
Честно: это подсказки, не гарантия — DRC и Gerber всё равно проверь сам.
Пошагово для новичков: https://telegra.ph/Claude-proveryaet-tvoyu-platu-do-zakaza-kicad-happy-12-04
Все инструкции: t.me/ya_promptik

## ep33 — 55 скиллов «контент-команда» для Claude (Директ)
Привет! Вот набор Claude Content Skills 🎬
github.com/Ootto-AI/claude-content-skills (MIT, бесплатно)
1. Нужен Claude Code (платный тариф Claude, Pro от $20/мес).
2. Mac/Linux, в терминале:
git clone --depth 1 https://github.com/Ootto-AI/claude-content-skills.git
bash claude-content-skills/install.sh
3. Перезапусти Claude Code и попробуй: /viral-hook-writer, /reel-analyzer, /reel-scripter, /caption-and-hashtags, /content-calendar.
Честно: в файлах есть реклама их сервиса Ootto, он не нужен.
Пошагово для новичков (и для Windows): https://telegra.ph/55-II-pomoshchnikov-dlya-bloga-v-Claude-Claude-Content-Skills-12-04
Все инструкции: t.me/ya_promptik

## ep34 — свой ИИ-агент в Telegram на Claude (NanoClaw) (Директ)
Привет! Вот NanoClaw 🤖
github.com/nanocoai/nanoclaw (MIT, бесплатно)
1. В Telegram открой @BotFather → /newbot → скопируй токен.
2. Mac/Linux (Windows через WSL2), в терминале:
git clone https://github.com/nanocoai/nanoclaw.git
cd nanoclaw
bash nanoclaw.sh
3. В мастере выбери Claude и Telegram, вставь токен, отправь боту код из 6 цифр.
Нужно: подписка Claude (Pro от $20/мес) или API-ключ и компьютер, который не выключается.
Пошагово для новичков: https://telegra.ph/Svoj-II-agent-v-Telegram-na-Claude-NanoClaw-12-04
Все инструкции: t.me/ya_promptik

## ep36 — бесплатная озвучка для роликов без ElevenLabs (Директ)
Привет! Вот бесплатная озвучка 🎙
1. Gemini TTS от Google: открой aistudio.google.com/generate-speech, вставь текст, выбери голос (у нас Puck) и запусти генерацию (нужен вход в Google-аккаунт). Ключ для программ: aistudio.google.com/api-keys → Create API key, бесплатно.
2. edge-tts (голоса Microsoft Edge, неофициально):
pip install edge-tts
edge-tts --voice ru-RU-SvetlanaNeural --text "Привет" --write-media voice.mp3
3. Без интернета: Vosk TTS (github.com/alphacep/vosk-tts) или Piper (github.com/OHF-Voice/piper1-gpl).
Честно: у Gemini лимит в день, а тексты на бесплатном тарифе Google может использовать для улучшения продуктов.
Пошагово для новичков: https://telegra.ph/Besplatnaya-ozvuchka-dlya-rolikov-bez-ElevenLabs-12-04
Все инструкции: t.me/ya_promptik

## ep35 — канал на YouTube Shorts без съёмок (MoneyPrinterTurbo) (Директ)
Привет! Вот MoneyPrinterTurbo 🎬
github.com/harry0703/MoneyPrinterTurbo (MIT, бесплатно)
1. Возьми бесплатный ключ: pexels.com/api
2. Скачай приложение для Mac/Windows из Releases или в терминале:
python3 -m venv .venv
source .venv/bin/activate
python -m pip install mpt
mpt webui
3. В «Основных настройках» вставь ключ Pexels, выбери провайдера LLM (Anthropic Claude или Claude Code), язык сценария русский. Впиши тему → «Создать видео».
Озвучка Edge TTS бесплатная. Claude: API-ключ или подписка Pro от $20/мес.
Пошагово для новичков: https://telegra.ph/Kanal-na-YouTube-Shorts-bez-syomok-MoneyPrinterTurbo-12-04
Все инструкции: t.me/ya_promptik

## ep37 — сайт для своего дела: Claude + GitHub Pages (Директ)
Привет! Вот как сделать сайт-визитку бесплатно 🌐
1. В claude.ai опиши дело словами: услуги, цены, график, телефон, где записаться. Попроси сайт одним файлом index.html и скачай его.
2. На github.com: + → New repository → имя твой-логин.github.io, Public → Create repository.
3. Add file → Upload files → index.html → Commit changes.
4. Settings → Pages → Deploy from a branch → main, /(root) → Save. Через 1–10 минут сайт откроется: твой-логин.github.io
Цена: 0 ₴. Свой домен по желанию, около $11 в год.
Пошагово для новичков: https://telegra.ph/Sajt-dlya-svoego-dela-za-vecher-Claude-pishet-GitHub-Pages-hostit-besplatno-12-04
Все инструкции: t.me/ya_promptik

## ep38 — 5 бесплатных замен платных подписок (Директ)
Привет! Вот замены подпискам, всё бесплатно и с открытым кодом 💸
1. Photoshop → GIMP: gimp.org/downloads
2. CapCut Pro → Kdenlive: kdenlive.org/download
3. Canva Pro → Penpot (в браузере): penpot.app
4. Notion → AppFlowy: appflowy.com/download (есть импорт из Notion)
5. Microsoft 365 → LibreOffice: libreoffice.org/download
Вместе это $807.86 в год по официальным ценам, около 36 444 ₴.
Сначала скачай свои файлы, потом отменяй подписку. Застрял — спроси Claude, где нужная кнопка.
Пошагово с советами: https://telegra.ph/Hvatit-platit-za-podpiski-5-besplatnyh-zamen-s-otkrytym-kodom-12-07
Все инструкции: t.me/ya_promptik
