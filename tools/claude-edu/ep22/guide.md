# ep22 — Директ-инструкция (кратко)
Привет! Вот как сделать брелок, на котором Claude спрашивает разрешения 👇
1) Купи M5StickC Plus2 (~$20–25 на AliExpress, ~1000–1500 ₴ на Prom) и кабель USB-C с передачей данных.
2) Нужен компьютер с приложением Claude для Mac или Windows (Linux не подходит) и Python для PlatformIO: pip install platformio.
3) git clone https://github.com/Martin78b/claude-desktop-buddy-plus2, в папке: pio run -e m5stickc-plus2 -t upload (для старого M5StickC Plus — оригинал github.com/anthropics/claude-desktop-buddy и pio run -t upload).
4) В приложении Claude: Help → Troubleshooting → Enable Developer Mode, затем Developer → Open Hardware Buddy… → Connect → выбери брелок.
5) Работай в Claude Code или Cowork в приложении: когда Claude хочет выполнить команду, брелок мигает. A — разрешить, B — запретить.
Честно: функция для мейкеров, без официальной поддержки; в терминальном Claude Code без приложения не работает.
Пошагово для новичков: t.me/ya_promptik
