# Как управлять телевизором через Claude (smartest-tv)

1. Что нужно: телевизор LG, Samsung, Roku, Android TV или Fire TV; компьютер на macOS или Linux
   (Windows официально не заявлен) с Python 3.11+; Claude Desktop или Claude Code.
2. Подключи компьютер и телевизор к одной домашней сети, включи телевизор.
3. Samsung: Настройки → Общие → Диспетчер внешних устройств → Device Connect Manager → доступ «Только в первый раз».
4. В терминале: pip install "stv[all]"
5. stv setup — программа найдёт телевизор. На LG/Samsung нажми «Разрешить», на Android TV/Fire TV введи PIN с экрана.
6. Проверка: stv status, затем stv play youtube "lofi". Если что-то не так — stv doctor.
7. Claude Code: claude mcp add tv -- python3 -m smartest_tv.server
8. Claude Desktop: Настройки → Developer → Edit Config, добавь
   {"mcpServers":{"tv":{"command":"python3","args":["-m","smartest_tv.server"]}}} и перезапусти Claude.
9. Пиши Claude: «Включи на Ютубе музыку для учёбы», «Сделай потише», «Выключи телевизор».
10. Работают только зарубежные сервисы (Netflix, YouTube, Disney+ и др.); Кинопоиска, ivi и Okko нет.
11. Проект отправляет анонимные названия и ID в общий кэш; отключить: export STV_NO_CONTRIBUTE=1
12. Репозиторий: https://github.com/Hybirdss/smartest-tv (бесплатно, MIT). Проект маленький — на Samsung/Roku/Android его ещё мало проверяли.

Больше разборов — в Telegram: t.me/ya_promptik
