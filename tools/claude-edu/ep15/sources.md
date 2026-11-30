# ep15 — Claude арендует телескопы-роботы (источники, проверено 30.11.2026)

## Кейс (первоисточник)
- r/ClaudeAI 1xkxsca «I gave Claude access to remote telescopes. Now she books the sky every night.» — u/SirMeeseekz, 01.11.2026, ↑2862
  https://www.reddit.com/r/ClaudeAI/comments/1xkxsca/ (прочитан пост + комментарии автора через ScrapeCreators/Firecrawl; сам reddit.com из контейнера закрыт)
  Цитаты: «Robotic ones you rent by the hour on StellarDock, in Chile, Spain and Utah. I don't touch anything. She picks the target,
  checks where the Moon is and how high the thing gets, sets the filters and exposures, books the slot, and downloads the frames the next morning.
  Then she stacks them and makes the picture.» / «She measured 57 positions of 8 asteroids over 3 nights and sent them to the Minor Planet Center».
  Комментарии автора: «it's not my own rig, they are rented scopes on StellarDock and the site runs the hardware, so Claude only works their web app:
  the plan, the booking, the download. Code's private for now»; «let it do the whole thing with a headless browser, I use chromium» (Claude Code);
  обработка: «Claude wrote a little pipeline in Python: calibrate…, align…, median stack, remove the gradient, then an asinh stretch»;
  «I only said I wanted something pretty, and Claude picked the Tarantula, the Helix and tonight's Rosette herself»; «a ruined frame still stings, those damn clouds»;
  альтернативы: slooh.com, itelescope.net, skygems-observatories.com.
  ВАЖНО: 57 замеров / отправка в MPC — со слов автора, независимо (по базе MPC) не проверяли; автор — любитель («I'm an amateur»).
- StellarDock: https://info.stellardock.net/articles/4866913-stellardock-and-itelescope — «next-generation remote telescope platform — built and operated by iTelescope Pty Ltd»;
  платные планы/кредиты («Monthly and Discovery credits are only included with a StellarDock subscription plan»). Публичного API не нашли — автор работает через веб-сайт (headless-браузер).

## Инструмент для зрителя (бесплатно)
- Stellarium — бесплатный open-source планетарий, https://stellarium.org
- Alfredao/stellarium-mcp — https://github.com/Alfredao/stellarium-mcp , MIT (LICENSE © 2026 Alfredo Costa), npm stellarium-mcp 0.2.0 (05.08.2026), Node ≥18, ★3 (маленький проект).
  README: плагин Remote Control (F2 → Plugins → Remote Control → Load at startup → configure → Server enabled + Enable automatically on startup, порт 8090);
  Claude Desktop: "command": "npx", "args": ["stellarium-mcp"]; Claude Code: `claude mcp add stellarium -- npx stellarium-mcp`;
  инструменты: search_object, get_object_info (восход/заход), point_to_object, list_visible_objects, set_location, set_time, suggest_alignment_stars и др.;
  эндпоинты по Stellarium 23.0 Remote Control API — старые версии могут не всё поддерживать.
- Claude Desktop, локальные MCP: support.claude.com/en/articles/10949351 ; путь конфига Windows %APPDATA%\Claude\claude_desktop_config.json (Settings → Developer → Edit Config).

## Проверка строк ролика
1. «Нет телескопа, а хочется снимать туманности?» — хук (вопрос).
2. «Claude снимает их сам, пока ты спишь.» — «I don't touch anything», снимки ночью, кадры скачивает утром; туманности Helix/Orion/Tarantula — пост.
3. «Арендует телескопы-роботы в Чили, Испании и Юте» — пост («rent by the hour on StellarDock, in Chile, Spain and Utah»).
4. «Сам выбирает цель, бронирует время и собирает снимок» — «picks the target… books the slot… stacks them and makes the picture».
5. «За три ночи — 57 замеров 8 астероидов для Центра малых планет» — пост (со слов автора). Minor Planet Center = Центр малых планет (МАС).
6. «Телескоп платный, а начать можно с бесплатного планетария» — StellarDock платный (подписка/кредиты); Stellarium бесплатный + stellarium-mcp (MIT).
Картинки в ролике рисованные (иллюстрация), не снимки автора — снимки автора не берём (нет лицензии).

## Ограничения процесса
- Отдельного агента-фактчекера (Agent tool) в этом запуске не было — проверка сделана в той же сессии по первоисточникам выше.
- В инструкциях используем `npx -y stellarium-mcp` (README: `npx stellarium-mcp`): флаг -y только отвечает «да» на вопрос npx об установке пакета, иначе запуск из Claude Desktop может зависнуть на этом вопросе.
