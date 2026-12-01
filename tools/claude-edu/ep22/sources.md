# ep22 — «Брелок за $20 — и Claude спрашивает через него разрешения» (Claude Hardware Buddy, M5StickC)

Проверка 01.12.2026 через `gh api -X GET search/repositories -f q='repo:…'` + README/REFERENCE/LICENSE/platformio.ini с raw.githubusercontent.com.

- anthropics/claude-desktop-buddy: https://github.com/anthropics/claude-desktop-buddy
  ★2735, создан 09.04.2026, push 16.04.2026. LICENSE: MIT, «Copyright 2026 Anthropic, PBC» (GIF-ы bufo — не под MIT, в ролике не используем).
  README: «Claude for macOS and Windows can connect Claude Cowork and Claude Code to maker devices over BLE … displays permission prompts»;
  пример — «desk pet on ESP32 … lets you approve or deny right from the device»; железо — M5StickC Plus (библиотека M5StickCPlus).
  Прошивка: PlatformIO, `pio run -t upload`; сброс `pio run -t erase && pio run -t upload`.
  Сопряжение: Help → Troubleshooting → Enable Developer Mode; Developer → Open Hardware Buddy… → Connect.
  Управление: A (front) — approve, B (right) — deny в режиме Approval; Hold A — меню. Состояние attention: «approval pending … LED blinks».
  «The BLE API is only available when the desktop apps are in developer mode … isn't an officially supported product feature.»
  REFERENCE.md: Nordic UART Service, JSON-heartbeat с `prompt {id, tool, hint}`, ответ `{"cmd":"permission","id":…,"decision":"once"|"deny"}`;
  предупреждение о сниффинге BLE без шифрования.
- Martin78b/claude-desktop-buddy-plus2: https://github.com/Martin78b/claude-desktop-buddy-plus2
  ★0, создан 03.11.2026, push 06.11.2026, не fork по API (самостоятельный порт), LICENSE MIT (Anthropic). Порт на M5StickC Plus2 (M5Unified),
  `pio run -e m5stickc-plus2 -t upload`, `--upload-port /dev/cu.usbserial-XXXX`, 19-й питомец Clawd. Альтернативы: webpatser/…-plus2, brohsha/…-plus2.
- Цена (поиск 01.12.2026; правило: только $ и ₴):
  M5Stack shop M5StickC PLUS2 — $19.95, помечен EOL (shop.m5stack.com/products/m5stickc-plus2-esp32-mini-iot-development-kit);
  ems-usa.com — $16.25; mtoolstec — $25.99 («Claude Desktop Buddy», нет в наличии); AliExpress — разброс ~$25–44 у продавцов, часть с наценкой/доп. модулями;
  Prom.ua — 1018–1535 ₴ (prom.ua/ua/M5stickc-plus2-esp32-modul.html); Rozetka — только Watch Kit 3284 ₴, нет в наличии (в подписи Rozetka не упоминаем).
  → в ролике «брелок за $20» (официальная цена $19.95), в подписи «~$20–25 на AliExpress, ~1000–1500 ₴ на Prom».
- Формулировки ролика: «Claude спрашивает через него разрешения» — permission prompts на устройстве (README/REFERENCE);
  «открытая прошивка от самой Anthropic» — репозиторий anthropics, MIT; «брелок мигает, жмёшь кнопку: да или нет» — attention/LED blinks, A approve / B deny;
  ограничение — только десктоп-приложение Claude (macOS/Windows) в режиме разработчика (README «Availability»).
- Не в журнале NOTES.md и не в списках ep14/ep18/ep20 (там Desk Hub, Stack-chan, ESP32 iPhone Agent, tearoff и др.).
Картинка ролика — рисованная (рисунки кодом), чужих видео/фото нет.
