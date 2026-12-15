# audit-scenes — поиск и исправление багов в клиентских сценах

Проверь и исправь (минимальными правками) клиентский код новых сцен:
- `city/public/kr/home.js` (HomeScene), `city/public/kr/flatedit.js`, `city/public/kr/flatbase.js`, `city/public/kr/visit.js`,
  `city/public/kr/phone.js` (экраны, особенно `cars`), обвязка в `city/public/app.js` (goInside, changed(), syncBack, Back-порядок, focusMe → goInside).
- Серверная часть для сверки контрактов: `city/worker/flat.js`, `city/worker/visit.js`, роуты car в `city/worker/index.js`.

Ищи:
- слушатели (resize, pointer, keydown, visibilitychange) и таймеры/rAF, которые остаются после закрытия сцены или копятся при повторном open;
- двойные запросы при быстром двойном тапе (покупка машины, покупка мебели, «Впустить», «На улицу»);
- состояние после ошибки сети (кнопка навсегда disabled, busy-флаг не снимается, сцена открыта без UI);
- несоответствие полей между клиентом и воркером (patch/month/coins, car shop/buy, visit pos/end);
- редактор: сохранение после закрытия сцены, предмет за стенами/вне сетки, поворот у стены, удаление «дверей»;
- текст интерфейса: опечатки, падежи, единые формулировки (русский).
- производительность: аллокации в frame() на каждый кадр, перерисовка статического фона каждый кадр.

В handoff: для каждого пункта файл:строка, сценарий, что исправил или почему оставил.
`node city/tools/check-syntax.mjs`, `node city/tools/check-flat.mjs`, `node city/tools/check-car.mjs`, `node city/tools/check-interior.mjs` должны проходить.
