# ep20 — Директ-инструкция (кратко)
Привет! Вот как Claude печатает план на день на чековом принтере 👇
1) Купи чековый термопринтер 58 мм с USB (ESC/POS, напр. Xprinter XP-58IIH, ~$30 на AliExpress, ~1600 ₴ на Rozetka/Prom) и рулоны бумаги 57/58 мм.
2) Нужен компьютер с Claude Code и Python 3.10+ (проще всего Linux или macOS; на Windows — только сетевой принтер).
3) git clone https://github.com/bennybuoy/tearoff, затем в папке: pip install -e . и ./install.sh claude (скилл ляжет в ~/.claude/skills/tearoff).
4) Укажи принтер: bin/tearoff setup --printer usb:///dev/usb/lp0 --width 384 (macOS: cups://ИмяПринтера), затем bin/tearoff test.
5) Скажи Claude Code: «распечатай план на день» или «список покупок: молоко, хлеб».
Нет принтера? bin/tearoff studio --open — виртуальная лента в браузере.
Пошагово для новичков: t.me/ya_promptik
