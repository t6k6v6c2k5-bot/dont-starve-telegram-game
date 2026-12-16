# Общие заметки Claude ↔ Codex

- Деплой: `city/tools/deploy.sh` хранит прошлый бандл в `.prev-bundles/`, чтобы не было 404 во время переключения.
- Пешеходный граф: `routine.js` (класс `Graph`). Дорожный граф и автопилот: `kr/drive.js` (`RoadGraph`, `pilot`).
- Онлайн-присутствие: `worker/presence.js`, режимы walk/wait/ride/car/away/meet; трейл `tr` проигрывается с задержкой 11 с (`control.js`).
- Офлайн-путь домой: `kr/away.js`. Совместные прогулки и встречи: `kr/hangout.js`.
- Перед деплоем `node city/tools/check-syntax.mjs` проверяет синтаксис ES-модулей в `public/` и `worker/` без выполнения кода.

## Critics round (Dec 15)
- Transit: a line vehicle can be "lost" (>25 m off its polyline) for 20+ s at a red light; never treat `tl.lost` alone as the terminus. With a rider, `pickFor` steers back to the line (`transit.js`).
- Graph anchors are named: `G.anchor(name, x, y)` reuses an existing anchor of that name. Use a unique name per spot (`routine.js strollLoop`).
- Player intents in `control.js`: `homePlan` (bus plan, has `S` = the stop), `pendingAuto`, `afterAlight`, `nav`, `ways`. Any manual order must clear the stale ones; auto boarding only at `homePlan.S`.
- `park()` never leaves the car in a lane of a through street (`parkSpot(x, y, R, offMain)`); leaving while driving sends one `off` request with `parked` (no race).
- Открытки: `kr/cards.js`, localStorage `kr_cards_v1`; a new card posts `/api/me/outing` (fun +7, once in 20 min, table `outings`).
- Telegram Back: one handler in app.js closes one layer; editor and chat handle their own.
- Deploy: if `wrangler deploy` fails with 500 on /deployments (code 10013), the version is already uploaded: `npx wrangler versions list`, then `npx wrangler versions deploy <id>@100% -y`.

## Scenes and economy (Dec 15)
- Scenes over the city: `kr/home.js` (flat, guests), `kr/shop.js` (ATB). While one is open `frame()` in app.js does not draw the city. Telegram Back closes one layer (order in app.js).
- Wallet: `worker/flat.js` (300 at start, +12/h, cap 5000); `/api/flat/get` returns the body itself (`{patch, month, coins}`), not `{d: …}`. Mock it that way in Playwright.
- Car dealers: `kr/dealers.js` (real OSM shop=car buildings → `b.dealer`, forecourt cars `kind:'car', clean:1, real:true`); menu "🚗 Выбрать машину" → `phone.open('cars')`; `/api/car/shop|buy`.
- ATB: `/api/shop/buy` (`worker/shop.js`, catalogue `kr/groceries.js`, server prices); food purchase → needs event in chat.js loadEvents.
- `tools/deploy.sh` retries `wrangler deploy` 4 times (the API answers 500 now and then).
- Аватары v2 (look.av.v=2): MakeHuman-тело (м/ж) + одежда из сообщества MakeHuman, рендер в Blender+MPFB (`tools/build_avatar_mh.py`,
  каталог `tools/avatar_cat.py`, упаковка `tools/pack_avatar.py` → `public/assets/avatar/<p|m|h>/<part>@<sex>.webp` + `_d.png` 16-бит глубина).
  p — редактор, m — карта, h — квартира (ходьба/сидит/лежит). Blender, MPFB (GPL) и сырые ассеты НЕ коммитим; авторы CC-BY — в `assets/avatar/CREDITS.txt`.
  Новые вещи: дописать в CAT, отрендерить только их (`blender -b --python tools/build_avatar_mh.py -- m top_x`), затем pack.
