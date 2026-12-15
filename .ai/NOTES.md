# Общие заметки Claude ↔ Codex

- Деплой: `city/tools/deploy.sh` хранит прошлый бандл в `.prev-bundles/`, чтобы не было 404 во время переключения.
- Пешеходный граф: `routine.js` (класс `Graph`). Дорожный граф и автопилот: `kr/drive.js` (`RoadGraph`, `pilot`).
- Онлайн-присутствие: `worker/presence.js`, режимы walk/wait/ride/car/away/meet; трейл `tr` проигрывается с задержкой 11 с (`control.js`).
- Офлайн-путь домой: `kr/away.js`. Совместные прогулки и встречи: `kr/hangout.js`.
- Перед деплоем `node city/tools/check-syntax.mjs` проверяет синтаксис ES-модулей в `public/` и `worker/` без выполнения кода.
