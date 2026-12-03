# Phone Check Bot 🇺🇦

Telegram-бот, который проверяет украинский номер (+380) по открытым источникам.

## Что умеет
- Принимает номер в любом формате (`+380671234567`, `067 123 45 67`, `(067) 123-45-67`)
- Показывает оператора (Kyivstar / Vodafone / lifecell / …), тип номера
- Ссылки на Telegram, WhatsApp, Viber по номеру
- Поиск упоминаний номера (во всех популярных форматах записи) в Google / Bing / DuckDuckGo
  и отдельно по Facebook, Instagram, TikTok, LinkedIn, X, Telegram, OLX, Prom, Rozetka,
  Work.ua, Robota.ua, Auto.ria, Dom.ria, YouTube, VK
- Ссылки на базы отзывов о звонках (CallFilter, Should I Answer, Tellows)
- **Опционально**: автопоиск упоминаний прямо в чате через Google Programmable Search API

## Запуск
```bash
cd phone-check-bot
pip install -r requirements.txt
export BOT_TOKEN="токен от @BotFather"
# опционально — автопоиск упоминаний:
export GOOGLE_API_KEY="..."   # https://console.cloud.google.com → Custom Search API
export GOOGLE_CSE_ID="..."    # https://programmablesearchengine.google.com (поиск по всему интернету)
python bot.py
```

Бот использует только общедоступные данные и не обходит настройки приватности.
