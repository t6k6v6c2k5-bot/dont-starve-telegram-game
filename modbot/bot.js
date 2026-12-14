'use strict';
// Запуск бота как обычного процесса Node.js 18+ (свой сервер, Railway, VPS): опрос Telegram и файл на диске.
// Запуск: BOT_TOKEN=123:ABC node modbot/bot.js
// Версия для Cloudflare Workers — worker.mjs.

const fs = require('fs');
const path = require('path');
const core = require('./core.js');

core.configure(process.env);
const dataFile = path.join(process.env.DATA_DIR || __dirname, 'modbot-state.json');
const port = +process.env.PORT || 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadState() {
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  } catch {
    // файла ещё нет — начинаем с пустого состояния
  }
  core.importState(saved);
}

function saveState() {
  if (!core.isDirty()) return;
  try {
    fs.writeFileSync(dataFile + '.tmp', JSON.stringify(core.exportState()));
    fs.renameSync(dataFile + '.tmp', dataFile);
    core.markClean();
  } catch (e) {
    console.error('Не удалось сохранить состояние:', e.message);
  }
}

async function main() {
  const { cfg } = core;
  if (!cfg.token) {
    console.error('Не задан BOT_TOKEN. Получите токен у @BotFather и запустите: BOT_TOKEN=... node modbot/bot.js');
    process.exit(1);
  }
  loadState();
  core.hooks.save = saveState;
  core.setMe(await core.api('getMe'));
  console.log(`Бот @${core.getMe().username} запущен`);

  if (cfg.adminPassword.length >= 8) {
    require('./admin.js').startAdmin(core.panel, cfg.adminPassword, port);
  } else {
    console.log(cfg.adminPassword ? 'Веб-админка выключена: ADMIN_PASSWORD короче 8 символов.' : 'Веб-админка выключена: задайте ADMIN_PASSWORD, чтобы включить.');
  }

  setInterval(saveState, 30e3).unref();
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => (saveState(), process.exit(0)));

  let offset = 0;
  for (;;) {
    let updates;
    try {
      updates = await core.api('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'edited_message'] });
    } catch (e) {
      console.error('getUpdates:', e.message);
      if (e.code === 401) process.exit(1); // неверный токен
      // 409: у бота включён вебхук (он работает на Cloudflare) или запущена вторая копия — ждём и не мешаем
      await sleep(e.code === 409 ? 60e3 : 3000);
      continue;
    }
    for (const u of updates) {
      offset = u.update_id + 1;
      try {
        if (u.message) await core.handleMessage(u.message, false);
        else if (u.edited_message) await core.handleMessage(u.edited_message, true);
      } catch (e) {
        console.error('Ошибка обработки сообщения:', e);
      }
    }
  }
}

if (require.main === module) main().catch((e) => (console.error(e.message), process.exit(1)));

module.exports = core;
