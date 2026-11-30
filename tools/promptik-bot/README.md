# promptik-bot — свой «ManyChat» для @ya.promptik

Комментарий со словом «КЛОД» → публичный ответ + сообщение в Директ со ссылкой на инструкцию к этому ролику
(`links.json`: media_id → ссылка Telegraph). «КЛОД» в Директе → ссылка на канал. Повторов нет (sqlite).

## Что делает пользователь (один раз, ~30 мин + ожидание проверки Meta)
1. developers.facebook.com → My Apps → Create App → сценарий «Manage messaging & content on Instagram»
   (Instagram API with Instagram Login). Тип — Business.
2. В приложении: Instagram → API setup with Instagram login → «Add account» → войти в @ya.promptik
   (аккаунт должен быть профессиональным) → «Generate token». Токен НЕ присылать в чат — сохранить в Railway
   как переменную IG_TOKEN (Claude подскажет, где).
3. App settings → Basic → скопировать App Secret → переменная APP_SECRET в Railway.
4. Webhooks: Callback URL = `https://<адрес-railway>/webhook`, Verify token = значение VERIFY_TOKEN,
   подписаться на поля `comments` и `messages`.
5. App Review: запросить Advanced Access для `instagram_business_manage_comments` и
   `instagram_business_manage_messages` (нужны ссылка на политику конфиденциальности и короткое видео работы бота;
   Meta может попросить проверку бизнеса). До одобрения бот отвечает только аккаунтам с ролью в приложении (тестерам).
6. После одобрения — выключить автоматизацию в ManyChat, чтобы не было двойных ответов.

## Деплой (делает Claude через Railway)
- Переменные: IG_USER_ID=17841480895589730, IG_TOKEN, APP_SECRET, VERIFY_TOKEN, (GRAPH_VER, DEFAULT_LINK).
- Volume на /data для bot.db. Старт: Procfile (`gunicorn app:app`).
- Токен Instagram живёт 60 дней: продлевать запросом
  `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=…` раз в месяц.

## Новый ролик
Добавить строку в `links.json`: `"<media_id>": {"guide": "<имя>", "url": "<ссылка Telegraph>"}` и задеплоить.

## Тесты
`python -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python test_app.py`
