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
- Сам заходит в базы отзывов о звонках (КтоЗвонил, Телефонний довідник) и показывает сводку:
  сколько отзывов, оценка опасности, на кого номер записан в справочнике
- **Автопоиск упоминаний** (нужен ключ поискового API): 10 запросов на номер — 16 вариантов записи,
  отдельно соцсети, доски объявлений, реестры компаний, PDF-документы. Результаты приходят в чат,
  страницы, где номер виден прямо в описании, идут первыми

## Запуск
```bash
cd phone-check-bot
pip install -r requirements.txt
export BOT_TOKEN="токен от @BotFather"
# автопоиск упоминаний — любой из двух (можно оба):
export SERPER_API_KEY="..."   # https://serper.dev — выдача Google
export BRAVE_API_KEY="..."    # https://brave.com/search/api — выдача Brave
python bot.py
```

Бот использует только общедоступные данные и не обходит настройки приватности.
