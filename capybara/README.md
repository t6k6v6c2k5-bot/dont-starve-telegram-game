# Capyblade

Стелс-игра, мини-приложение Telegram. 50 уровней в пяти главах: порт, горячие источники, музей, казино, база в горах.

- `public/` сама игра. `maps.js` строит карты, `game.js` ведёт уровень, `world.js` и `props.js` рисуют мир, `main.js` меню и Telegram.
- `studio/` лепка персонажей. После правок: `npm run bake` (нужен Playwright), затем поднять `V` в `chars.js` и в `index.html`.
- `npm test` проверяет, что все 50 карт проходимы. `node tools/check-maps.mjs 8` рисует карту уровня 8.
- `npm run deploy` собирает воркер и выкладывает на Cloudflare.

Движения людей взяты из записей Mixamo.

## Бот

`tools/bot.mjs` отвечает на `/start` в @Capybladebot. Telegram шлёт сообщения на адрес `/tg`, в секретах воркера лежит `WEBHOOK_SECRET` (не токен). После смены токена бота вебхук нужно поставить заново.
