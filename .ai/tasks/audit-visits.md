# audit-visits — аудит новых модулей (баги и безопасность)

Проверь свежий код и исправь найденное в этих файлах (по возможности минимальными правками):
- `city/worker/visit.js`, `city/worker/presence.js` (arrivals, goal, `arrivalsCron`), хуки в `city/worker/index.js` и `city/worker/chat.js` (`pendingRing`).
- `city/public/kr/visit.js`, `city/public/kr/home.js`, `city/public/kr/away.js` (goal), `goalOf()` в `city/public/kr/control.js`.

Ищи: обход авторизации (чужой visit id, ответ не хозяином), утечку tg_id или номера дома, спам ботом,
гонки (двойной ответ, звонок во время визита), бесконечные таймеры/поллинг после закрытия сцены, утечки памяти (Map figs, asked),
ошибки состояния (выход хозяина при гостях, Back в Telegram, повторный open), неверные SQL (несуществующие таблицы при первом запросе),
крон каждую минуту — лишняя нагрузка на D1 (оцени и при необходимости добавь ранний выход без запросов).

Для каждого пункта в handoff: файл:строка, сценарий, что исправил или почему оставил. `node city/tools/check-syntax.mjs` должен проходить.
