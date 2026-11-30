# ep11 — источники (проверено 2026-11-30)
- Reddit r/ClaudeCode 1xf2lur, u/Crunchy-Nut1, «I pointed Claude Code at the cheap Chinese head unit in my Civic…» (6.8K upvotes) — текст поста приведён в статье The Drive (embed):
  https://www.thedrive.com/news/cheap-aftermarket-head-units-are-loaded-with-spyware-by-the-way (Adam Ismail, 2026-10-28)
  - Объявление: 8 ядер и Android 15 → по факту 4 ядра и Android 9, последний патч безопасности октябрь 2021.
  - Подключение по Wi-Fi через adb (USB-порты магнитолы — host, не для ноутбука).
  - Найдено: голосовой ассистент с wake word и скрытым WebView ~30% CPU даже в простое; Baidu location; vendor log collector;
    предустановленный call recorder service; апдейтер на Alibaba IoT cloud; скрипт тихой установки APK; root su backdoor.
  - Правила автора для Claude: бэкап до изменений, показать список и ждать OK, отключать а не удалять, не трогать CarPlay/Android Auto/радио/камеру/кнопки руля, ни во что не входить.
  - Итог: CarPlay, Android Auto, радио, Bluetooth, камера, кнопки руля работают.
- ADB: https://developer.android.com/tools/adb ; Platform-Tools: https://developer.android.com/tools/releases/platform-tools
- Формулировки в ролике: «Claude» (по факту Claude Code), «запись звонков» = предустановленный сервис записи, «треть процессора» = ~30% CPU.
- Не показываем: как обходить защиту чужих устройств, backdoor/su.
