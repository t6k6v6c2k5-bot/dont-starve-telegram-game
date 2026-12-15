# car-dealer — автосалон в телефоне: покупка машины за монеты

## Цель
Экран «Автосалон» в телефоне (`city/public/kr/phone.js`, сейчас заглушка `s === 'cars'`) продаёт машины за монеты из кошелька
(`wallets` в `city/worker/flat.js`). Купленная машина встаёт у подъезда игрока, дальше работает как машины из `cars`
(`city/worker/presence.js`, клиент `kr/control.js` и `kr/drive.js` уже умеют на ней ездить).

## Что сделать
1. Сервер (новый маршрут в `worker/flat.js` или `worker/presence.js`, по образцу существующих):
   - `POST /api/car/shop { initData }` → `{ coins, car: {model,col}|null, models: [{ model, name, price, cols:[...] }] }`.
   - `POST /api/car/buy { initData, model, col, x, y, dx, dy }` → `{ ok, coins }`. Цены задаёт сервер (таблица в коде; модели — `CAR_MODELS`
     из presence.js; названия по-русски: «Daewoo Lanos», «ЗАЗ Таврия», «ВАЗ-2107», «Chevrolet Aveo», «Renault Logan», «Нива», «Toyota Prius»,
     «Škoda Octavia», «VW Passat», «Hyundai Tucson»; цены в диапазоне 1200–4900, дешёвые — старые). Цвета — 6–8 вариантов, сервер проверяет.
   - Место: x,y должны быть в пределах 80 м от входа в дом игрока (`players.home` JSON: ex, ey), иначе 400.
   - Уже есть машина → trade-in: возвращается 40 % цены старой модели. Списание атомарно (как в flat.js), при нехватке `{ error:'coins', need }`.
   - Не чаще раза в 10 с; не больше 3 покупок в сутки.
2. Клиент: экран в phone.js — список моделей карточками (иконка 🚗, название, цена, выбор цвета кружками), баланс 🪙 сверху,
   кнопка «Купить». Место стоянки — через колбэк `o.parkSpot()` (подключу в app.js сам; он вернёт `{x,y,dx,dy}` у подъезда или null).
   После покупки — тост «🚗 Машина ждёт у подъезда» и `o.carBought && o.carBought()`. Дешевле/дороже — понятные подписи, «твоя» у текущей модели.
   Стиль — как остальные экраны телефона.
3. `city/tools/check-car.mjs` — проверки цены, trade-in, проверки места и атомарности (как `check-flat.mjs`, node:sqlite).

## Приёмка
`node city/tools/check-syntax.mjs`, `node city/tools/check-car.mjs`, `node city/tools/check-flat.mjs` проходят. В handoff — контракт и что подключить в app.js.
