# ep09 — источники (проверено 2026-11-29: GitHub search API, raw README/исходники, PyPI, npm, iTunes lookup, support.claude.com)

## Используем в ролике/гайде
- https://github.com/Taxuspt/garmin_mcp — ★1564, last push 2026-10-24, MIT (LICENSE © 2025 Alexandre Domingues), не архивирован.
  - Зависимость: `garminconnect==0.3.2` (python-garminconnect). Версия 0.3.x больше НЕ зависит от garth (requires_dist: curl_cffi, requests, ua-generator) — «через garth» в описании темы устарело. Последняя garminconnect на PyPI: 0.3.21; сервер прибит к 0.3.2.
  - Вход: `uvx --python 3.12 --from git+https://github.com/Taxuspt/garmin_mcp garmin-mcp-auth` — спрашивает Email, Password (getpass), MFA-код («Garmin Connect MFA required. Please check your email/phone for the code.»). Печатает «✓ OAuth tokens saved to: …» и «SUCCESS: You can now use the Garmin MCP server!». Токены в `~/.garminconnect` (`garmin_tokens.json`, права только владельца), переопределяется `GARMINTOKENS`/`--token-path`. Токены ~6 месяцев.
  - Флаги auth_cli (исходник auth_cli.py): `--verify` («✓ Tokens are valid!»), `--diagnose`, `--force-reauth`, `--token-path`, `--is-cn`.
  - Конфиг Claude Desktop без пароля: command `uvx`, args `["--python","3.12","--from","git+https://github.com/Taxuspt/garmin_mcp","garmin-mcp"]`.
  - Есть .dxt-расширение на Releases (Settings → Extensions → Install Extension), аутентификация всё равно через garmin-mcp-auth.
  - 110+ инструментов, в т.ч. запись (редактирование активностей, вес, гидратация, тренировки). Профили `GARMIN_TOOL_PROFILE` (minimal/health/…).
  - Данные (health_wellness.py/training.py): get_sleep_summary (sleep_score, deep/rem/light seconds и %, resting_heart_rate_bpm, avg_overnight_hrv), get_sleep_summary_range (до 90 ночей, по одному запросу на ночь), get_hrv_data, get_hrv_trend, get_body_battery, get_rhr_day, get_stress_summary, get_steps_data/get_daily_steps, get_weekly_steps/stress, get_training_readiness, get_lifestyle_logging_data, get_activities_by_date.
  - Troubleshooting README: «Failed to spawn process» → полный путь к uvx; Smart App Control на Windows; «MFA required…»; logs `~/Library/Logs/Claude/mcp-server-garmin.log`.
- https://github.com/neiltron/apple-health-mcp — ★579, last push 2026-11-24, MIT; npm @neiltron/apple-health-mcp 1.4.5 (2026-09-20), engines node >=22.
  - Нужен CSV из приложения Simple Health Export CSV (iOS, бесплатно, есть в RU App Store, id1535380115). «The native Apple Health export.xml format is not currently supported.»
  - Конфиг: `npx -y @neiltron/apple-health-mcp`, env `HEALTH_DATA_DIR`. Инструменты health_schema, health_query (DuckDB SQL), health_report. Локально, без сети, но результаты уходят провайдеру модели. «Health reports … are not medical advice.»
- https://support.claude.com/en/articles/11869619-use-claude-with-ios-apps — встроенная интеграция Claude iOS с Apple Health: бета, только США, тарифы Pro/Max/Ultra; сон (стадии, время в кровати, эффективность), пульс, пульс в покое, HRV и др.
- https://support.claude.com/en/articles/11869629-use-claude-with-android-apps — Health Connect на Android, бета, Pro/Max/Ultra.
- https://github.com/cyberjunky/python-garminconnect — неофициальная библиотека Garmin Connect.

## Альтернативы (смотрели, в гайд не вошли; установку не проверял)
- https://github.com/the-momentum/apple-health-mcp-server — ★290, push 2026-07-09, MIT; работает с XML-экспортом Apple Health, проект «evolved into» open-wearables.
- https://github.com/HealthyApps/health-auto-export-mcp-server — ★70, MIT, через платное(?) приложение Health Auto Export.
- https://github.com/shashankswe2020-ux/whoop-mcp — ★184, push 2026-11-27, MIT, read-only WHOOP.
- https://github.com/YuzeHao2023/MCP-oura — ★116, push 2026-05-04, MIT (Oura API).
- https://github.com/davidmosiah/google-health-mcp — ★86, push 2026-11-05, MIT (Fitbit/Pixel Watch, Google Health API).
- https://github.com/Nicolasvegam/garmin-connect-mcp — ★193, без лицензии.
- https://github.com/soma-intelligence/open-health-sync — ★77, AGPL-3.0, агрегатор (Apple Health, Garmin, Oura, WHOOP, Fitbit) с read-only MCP.
- https://github.com/thetahealth/mirobody — ★1872, Apache-2.0 (поиск «garmin mcp», шире чем Garmin).

## Проверка утверждений ролика
- «Бесплатный MCP-сервер даёт Claude данные Garmin» — да (MIT, бесплатно; через неофициальный доступ к Garmin Connect).
- «Фазы сна, пульс в покое, вариабельность пульса, шаги» — да, поля deep/rem/light, resting HR, avg_overnight_hrv, шаги.
- «Claude сравнивает ночи/недели» — да: get_sleep_summary_range до 90 ночей; сравнение делает модель.
- «после поздних тренировок глубокий сон короче на двадцать минут» — ПРИМЕР, не измеренный факт («Например»). Время тренировок берётся из get_activities_by_date.
- «это не диагноз; данные уходят в Claude» — да.
- Не проверено вживую: реальный вход с MFA, работа на Windows, что uv сам скачает Python 3.12 и что Git обязателен для `--from git+…` (так ведёт себя uv, но на чистой машине не пробовал), наличие Body Battery/HRV на конкретных моделях.
