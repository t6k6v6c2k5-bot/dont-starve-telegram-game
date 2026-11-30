# Ответка — сервис автоответов Instagram + Telegram (MVP)

Лендинг, регистрация, кабинет, подключение Instagram (официальный Instagram Login) и Telegram-ботов,
автоматизации «ключевое слово → ответ в Директ/боте + публичный ответ», статистика, тарифы (оплата — позже).
Владелец (OWNER_EMAIL) получает тариф «Владелец»: бесплатно и без лимитов.

## Запуск локально
python -m venv .venv && .venv/bin/pip install -r requirements.txt
SECRET_KEY=dev OWNER_EMAIL=you@mail.ru .venv/bin/python app.py   # http://localhost:8080
.venv/bin/python test_app.py                                       # тесты

## Переменные окружения (Railway)
SECRET_KEY (случайная строка), BASE_URL (https://адрес), OWNER_EMAIL, DB_PATH=/data/otvetka.db (+ volume /data),
IG_APP_ID, IG_APP_SECRET, IG_VERIFY_TOKEN (для Instagram), GRAPH_VER (по умолчанию v21.0).

## Instagram (один раз, владелец сервиса)
1. developers.facebook.com → Create App → «Manage messaging & content on Instagram» (Instagram API with Instagram Login).
2. Instagram → Business login settings: Redirect URL = BASE_URL/oauth/instagram; App ID/Secret → IG_APP_ID/IG_APP_SECRET.
3. Webhooks: Callback = BASE_URL/webhook/instagram, Verify token = IG_VERIFY_TOKEN, поля comments, messages.
4. App Review → Advanced Access: instagram_business_basic, instagram_business_manage_comments,
   instagram_business_manage_messages (нужны: политика конфиденциальности BASE_URL/privacy, видео работы,
   возможно — проверка бизнеса). До одобрения сервис работает только для аккаунтов-тестеров приложения.

## Telegram
Клиент создаёт бота у @BotFather и вставляет токен в кабинете — вебхук ставится автоматически.

## Дальше (не в MVP)
Оплата (ЮKassa/Prodamus), шифрование токенов, сброс пароля, продление токенов Instagram (60 дней), кнопки в сообщениях.
