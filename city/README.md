# Pixel City

Пиксельный город, где каждый подписчик Instagram — житель со своим домом.

**Сайт:** https://pixel-city.vladgol2284.workers.dev
**Найти жителя:** `https://pixel-city.vladgol2284.workers.dev/?u=ник`

## Как устроено
| Часть | Где | Что делает |
|---|---|---|
| `public/` | Cloudflare Worker | Игра: карта 200×200 клеток, город на ~1200 домов, 5 сёл, трассы, река, лес |
| `worker/index.js` | Cloudflare Worker | API (`/api/state`, `/api/sync`, ...) и экономика раз в час |
| база `pixel-city` | Cloudflare D1 | Жители, монеты, уровни домов, новости города |
| `bot/ig_city.py` | твой компьютер или Railway | Сверяет подписчиков Instagram с городом, публикует Reels |
| `tools/record-video.cjs` | где угодно с Node + ffmpeg | Записывает вертикальный таймлапс 1080×1920 |

## Экономика
- Каждый час жители получают зарплату (9–18 монет), 10% уходит в казну города.
- Дом растёт сам: уровни 2–6 стоят 60, 200, 500, 1200, 3000 монет. Вид дома зависит от уровня и района (центр, город, село).
- Новые здания открываются с ростом населения: магазин (1), кафе (5), банк (15), заправка (25), завод (40), вокзал (60).
- Каждый 6-й житель поселяется в селе и работает фермером или на рынке.
- Отписался — дом пустует (полупрозрачный). Подписался снова — вернулся домой.

## Бот Instagram
```bash
cd city/bot
pip install -r requirements.txt
python ig_city.py login                 # один раз: логин, пароль, код 2FA; пароль не сохраняется
export SYNC_TOKEN=...                   # секретный ключ города
python ig_city.py sync                  # подписчики -> жители
python ig_city.py loop --hours 4        # работать постоянно
python ig_city.py post reel.mp4 --caption "Текст"         # предпросмотр
python ig_city.py post reel.mp4 --caption "Текст" --yes   # публикация
```
⚠️ instagrapi — неофициальный API. Не синхронизируй чаще раза в 3–4 часа и не публикуй больше 1–2 роликов в день.
`session.json` — это доступ к аккаунту, никому его не отправляй.

Убрать человека из города навсегда (по его просьбе):
```bash
curl -X POST $CITY/api/admin/remove -H "Authorization: Bearer $SYNC_TOKEN" -d '{"username":"ник"}'
```

## Видео
```bash
cd city
node tools/record-video.cjs reel.mp4 "timelapse&seconds=12"     # реальные жители
node tools/record-video.cjs promo.mp4 "timelapse&demo=400&seconds=12&title=PIXEL CITY&subtitle=Подпишись — получи свой дом"
```
Параметры страницы: `video` (без интерфейса), `timelapse`, `seconds=N`, `demo=N` (тестовые жители), `time=day|night`, `title=`, `subtitle=`.

## Деплой
```bash
cd city
python3 tools/process_assets.py   # если поменялись картинки в assets/raw
node tools/build-static.mjs       # упаковать public/ внутрь Worker
npx wrangler deploy
```
Картинки встроены в Worker (`worker/static.gen.js`), а не загружены как Static Assets — так деплой работает без отдельного токена загрузки.
