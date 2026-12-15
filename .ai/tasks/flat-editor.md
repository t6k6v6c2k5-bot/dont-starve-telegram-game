# flat-editor — обустройство квартиры и кошелёк игрока

## Цель
Игрок в своей квартире (сцена `city/public/kr/home.js`, генератор `city/public/kr/interior.js`) может обустроить её:
переставить, повернуть, убрать мебель, купить новую из `CATALOG` (цена — поле `price`) и сменить обои и пол в комнатах.
Изменения хранятся на сервере, их видят и гости (`kr/visit.js` открывает квартиру хозяина с `owner`).

## Что сделать
1. **Сервер `city/worker/flat.js`** (новый файл; подключение в `worker/index.js` — одна строка маршрута, по образцу `/api/visit/`):
   - D1: `wallets (tg_id PK, coins INTEGER NOT NULL, ts INTEGER NOT NULL)`, `flats (tg_id PK, patch TEXT NOT NULL, month INTEGER NOT NULL, ts INTEGER NOT NULL)`; `ensure*` как в `worker/visit.js`.
   - `POST /api/flat/get { initData, name? }` → `{ patch, month, coins? }`: без `name` — своя квартира и свой баланс; с `name` — квартира другого игрока, только patch/month.
   - `POST /api/flat/save { initData, patch, base: { seed, opts } }` — сервер сам строит базовый план `flatPlan(seed, opts)` (импорт из `../public/kr/interior.js`) по данным игрока (функцию построения seed/opts вынести в `interior.js` или новый общий модуль, чтобы клиент и сервер считали одинаково — см. `HomeScene.open` в `home.js`: seed = `id + '#' + f + '#' + hash(id + ':' + f + ':' + owner)`, rooms = 1 + h % 3, серия по этажности, month).
     Проверяет `applyPatch(base, patch)`; считает стоимость: сумма `price` новых предметов в `add`, которых не было в прошлом сохранённом patch (повторное сохранение того же не списывает); смена обоев/пола — 15 монет за комнату; удаление возвращает 50 % цены только для купленных предметов. Списывает монеты атомарно (UPDATE ... WHERE coins >= ?), при нехватке — `{ error: 'coins', need }`.
   - Декабрьская ёлка: month фиксируется при первом сохранении (см. handoff interior-gen), patch хранится вместе с month.
   - Зарплата: в часовом кроне (`scheduled` в `index.js`) +12 монет каждому активному игроку (`players.active = 1 AND home IS NOT NULL`), потолок 5000; новый кошелёк стартует с 300.
   - Лимиты: patch ≤ 8 KB, сохранение не чаще раза в 3 с.
2. **Клиент `city/public/kr/flatedit.js`** (новый): режим редактора поверх `HomeScene` — без DOM-зависимостей от app.js, только через объект `o`.
   - Панель снизу: «🛋 Мебель», «🎨 Стены/пол», «✔ Готово», баланс «🪙 N».
   - Тап по предмету — выделение (рамка), кнопки «↻ Повернуть», «✋ Переставить» (следующий тап по клетке), «🗑 Убрать».
   - «Купить»: список из `CATALOG` (без `mail`, `radiator`), с ценой; выбор → тап по клетке ставит предмет; если `applyPatch` вернул null — тост «Сюда не встанет».
   - Каждое действие пересчитывает итоговый patch от базового плана и вызывает `applyPatch`; результат сохраняется на сервер (debounce 1 с).
   - Экспорт: `class FlatEditor { constructor(o) ; open(scene) ; close() ; isOpen() }`, где `scene` — экземпляр `HomeScene`; для перерисовки достаточно `scene.setPlan(newPlan)` (метод уже есть) и `scene.fit()`.
3. В `home.js` — минимальные хуки: `open()` должен принимать готовый patch (`opt.patch`) и применять его к базовому плану; кнопка «🛠» в нижней панели только для своей квартиры (`!opt.owner`), вызывает `o.edit && o.edit()`. Больше home.js не трогать.
4. `city/tools/check-flat.mjs`: проверки расчёта стоимости и валидации patch (без сети), по образцу `check-interior.mjs`.

## Приёмка
- `node city/tools/check-syntax.mjs`, `node city/tools/check-flat.mjs`, `node city/tools/check-interior.mjs` проходят.
- Сервер не доверяет клиенту ни цену, ни базовый план; нельзя получить монеты удалением некупленного.
- В handoff — точный контракт API и что подключить в `app.js` (я подключу сам и проверю в браузере).
