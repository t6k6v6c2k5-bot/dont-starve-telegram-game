# ep08 — Claude управляет умным домом (Home Assistant): источники (проверено 29.11.2026)

- https://www.home-assistant.io/integrations/mcp_server/ — официальная интеграция Model Context Protocol (версия доков 2026.11.3): Settings → System → AI → Enable → Copy URL; Main URL /api/mcp, Individual URL /api/mcp/assist = только Device control (открытые для Assist объекты), не требует админа; набор «Home Assistant» = всё, только админ; опция Read-only. Пример Claude: «Claude connects to your MCP server from the cloud, also when you use Claude Desktop. Your Home Assistant instance must be accessible from the internet.» Claude Desktop: Settings → Connectors → Add → Add custom connector → Name/MCP Server URL → Add → Sign in now / Use Claude's published identity → Add → Connect → вход в HA. OAuth 2.0 + PKCE, токен вручную не нужен. Claude спрашивает разрешение перед инструментом. Траблшутинг: External URL должен совпадать, ip_bans.yaml.
- https://www.home-assistant.io/voice_control/voice_remote_expose_devices/ — Settings → Voice assistants → карточка Assist → «N entities exposed» → Expose entities / Unexpose. Автоматически открываются свет, розетки (switches), климат, сцены, а также covers (ворота, гаражные двери — убрать вручную). Замки, сигнализация, скрипты по умолчанию НЕ открыты.
- https://www.home-assistant.io/integrations/llm/ — наборы AI-инструментов (Device control / Home Assistant).
- https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp — custom connectors на Free/Pro/Max/Ultra/Team/Enterprise; на Free — один custom connector; подключение идёт из облака Anthropic, не с устройства.
- https://github.com/homeassistant-ai/ha-mcp — 8.2k ★, 483 forks (страница GitHub на 29.11.2026); 87 инструментов (бейдж README); рекомендуемая установка — интеграция HA-MCP через Settings → Marketplace (HA ≥ 2026.11.0), нужен long-lived token администратора или отдельный админ-аккаунт; удалённо — webhook-URL через Nabu Casa/reverse proxy. Альтернативы: app (add-on), Docker, uvx. Умеет автоматизации, дашборды — шире официальной интеграции.
- https://homeassistant-ai.github.io/ha-mcp/setup/ — Setup Wizard ha-mcp.
- https://www.nabucasa.com/pricing/ (→ /link/) — Home Assistant Cloud переименовывается в Home Assistant Link с 2 декабря; $6.50/мес или $65/год, пробный период 31 день без карты.
- https://www.home-assistant.io/docs/configuration/remote/ — удалённый доступ (Cloud или свой).
- https://www.home-assistant.io/green/ — Home Assistant Green, $199 / 179 €.
- https://www.home-assistant.io/installation/raspberrypi — установка на Raspberry Pi.
- https://www.home-assistant.io/integrations/zha/ — Zigbee (ZHA), нужен Zigbee-адаптер.
- https://github.com/XiaoMi/ha_xiaomi_home — официальная интеграция Xiaomi Home (от Xiaomi), установка через HACS или git clone.

## Поправки к брифу
- mcp-proxy и long-lived token для официальной интеграции больше не нужны: Claude Desktop добавляет HA как custom connector с OAuth-входом.
- Claude Desktop НЕ ходит к HA локально: соединение идёт из облака Anthropic, поэтому HA обязан быть доступен из интернета даже при работе из дома.
- Long-lived token нужен только для ha-mcp (и даёт полный админ-доступ).

## Не проверено
- Точные русские названия пунктов меню HA (в инструкции даны с английскими в скобках).
- Пройдёт ли оплата Nabu Casa российской картой (в гайде сказано «может не пройти»).
- URL вида https://….ui.nabu.casa — формат взят из доков HA/ha-mcp, свой адрес не проверял.
- Расположение пункта Connectors в Claude Desktop может отличаться в текущей версии (в доках HA: Settings → Connectors; в некоторых гайдах — Customize → Connectors).
