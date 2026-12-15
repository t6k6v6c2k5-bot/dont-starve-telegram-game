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
