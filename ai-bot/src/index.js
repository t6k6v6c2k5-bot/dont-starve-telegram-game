import { Bot, InlineKeyboard, InputFile, Keyboard } from 'grammy';
import { run } from '@grammyjs/runner';
import Anthropic from '@anthropic-ai/sdk';
import { assertConfig, config } from './config.js';
import { History, Usage, Users } from './db.js';
import { isAdmin, limitsFor, planName, reserve } from './limits.js';
import { RefusalError, buildProject, chat, improveImagePrompt } from './claude.js';
import { generateImage, hasImageApi } from './images.js';
import { makeZip, serializeForMemory } from './projects.js';
import { mdToHtml, splitMarkdown } from './format.js';

assertConfig();
const bot = new Bot(config.telegramToken);
const NAME = config.botName;

// ───────────────────────── Клавиатуры ─────────────────────────
const BTN = {
  chat: '💬 Чат',
  image: '🎨 Картинка',
  project: '💻 Сайт / Код',
  cabinet: '👤 Кабинет',
  help: '❓ Помощь',
};
const mainMenu = new Keyboard()
  .text(BTN.chat).text(BTN.image).row()
  .text(BTN.project).text(BTN.cabinet).row()
  .text(BTN.help)
  .resized()
  .persistent();

const MODE_LABEL = { chat: '💬 Чат', image: '🎨 Генерация картинок', project: '💻 Сайты и код (ZIP)' };

// ───────────────────────── Утилиты ─────────────────────────
async function sendLong(ctx, md, extra = {}) {
  for (const chunk of splitMarkdown(md)) {
    try {
      await ctx.reply(mdToHtml(chunk), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });
    } catch {
      await ctx.reply(chunk, extra);
    }
  }
}

function keepAction(ctx, action) {
  const send = () => ctx.replyWithChatAction(action).catch(() => {});
  send();
  const t = setInterval(send, 4500);
  return () => clearInterval(t);
}

function errorText(err) {
  if (err instanceof RefusalError) return '🙅 Я не могу помочь с этим запросом. Попробуйте что-нибудь другое.';
  if (err instanceof Anthropic.RateLimitError) return '🚦 Сейчас слишком много запросов. Попробуйте через минуту.';
  if (err instanceof Anthropic.AuthenticationError) return '🔑 Ошибка ключа API. Сообщите администратору.';
  if (err instanceof Anthropic.APIError && err.status === 529) return '🔥 Сервис перегружен, попробуйте чуть позже.';
  if (err instanceof Anthropic.APIConnectionError) return '📡 Не удалось связаться с ИИ. Попробуйте ещё раз.';
  if (err instanceof SyntaxError) return '⚠️ ИИ вернул повреждённый ответ. Попробуйте ещё раз — попытка не списана.';
  return `⚠️ Что-то пошло не так: ${String(err?.message ?? err).slice(0, 200)}`;
}

function bar(used, max, len = 10) {
  if (!Number.isFinite(max)) return '∞';
  const f = Math.min(len, Math.round((used / Math.max(max, 1)) * len));
  return '▰'.repeat(f) + '▱'.repeat(len - f);
}
const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString('ru-RU') : '∞');

function untilReset() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  const left = 24 * 60 - (Number(parts.hour) * 60 + Number(parts.minute));
  return `${Math.floor(left / 60)} ч ${left % 60} мин`;
}

function resolveTarget(arg) {
  if (!arg) return null;
  return /^\d+$/.test(arg) ? Users.get(Number(arg)) : Users.findByUsername(arg);
}

// ───────────────────────── Middleware ─────────────────────────
bot.use(async (ctx, next) => {
  if (!ctx.from || ctx.chat?.type !== 'private') return; // работаем только в личке
  ctx.user = Users.upsert(ctx.from);
  if (ctx.user.banned && !isAdmin(ctx.from.id)) {
    if (ctx.message) await ctx.reply('⛔ Доступ к боту для вас закрыт.');
    return;
  }
  await next();
});

// ───────────────────────── Команды ─────────────────────────
const WELCOME = (name) => `⚡ <b>${NAME}</b> на связи${name ? `, ${name}` : ''}!

Я — ИИ-ассистент на базе Claude. Умею:
💬 <b>Общаться</b> и отвечать на любые вопросы, разбирать фото
🎨 <b>Создавать картинки</b> по описанию
💻 <b>Писать сайты и код</b> — и сразу отдавать <b>ZIP-архив</b> с готовым проектом
👤 В <b>Кабинете</b> — ваши лимиты и статистика

Просто напишите, что нужно. Например:
• <i>нарисуй кота-самурая в стиле аниме</i>
• <i>сделай лендинг для кофейни с меню и контактами</i>`;

bot.command('start', async (ctx) => {
  Users.set(ctx.user.id, 'mode', 'chat');
  await ctx.reply(WELCOME(ctx.from.first_name), { parse_mode: 'HTML', reply_markup: mainMenu });
});

const HELP = () => `<b>❓ Как пользоваться ${NAME}</b>

<b>💬 Чат</b> — обычный режим. Я сам пойму, когда нужно нарисовать картинку или собрать проект архивом. Можно прислать фото с вопросом.
<b>🎨 Картинка</b> — каждое сообщение превращается в изображение.
<b>💻 Сайт / Код</b> — опишите проект, получите ZIP. Следующие сообщения в этом режиме <b>дорабатывают</b> последний проект («добавь тёмную тему»). Кнопка «🆕 Новый проект» начинает с нуля.
<b>👤 Кабинет</b> — тариф, лимиты на сегодня, статистика.

Команды: /start /cabinet /new — очистить диалог /help
Лимиты обновляются каждый день в полночь (${config.timezone}).`;

bot.command('help', (ctx) => ctx.reply(HELP(), { parse_mode: 'HTML', reply_markup: mainMenu }));
bot.hears(BTN.help, (ctx) => ctx.reply(HELP(), { parse_mode: 'HTML', reply_markup: mainMenu }));

bot.command('new', async (ctx) => {
  History.clear(ctx.user.id);
  await ctx.reply('🧹 Диалог очищен — начинаем с чистого листа.');
});

// ───────────────────────── Кабинет ─────────────────────────
function cabinetText(user) {
  const lim = limitsFor(user);
  const u = Usage.get(user.id);
  const t = Usage.totals(user.id);
  const hasProject = Boolean(user.last_project);
  return `👤 <b>Личный кабинет</b>

🆔 ID: <code>${user.id}</code>
🙂 Имя: ${(user.first_name ?? '—').replace(/[<>&]/g, '')}${user.username ? ` (@${user.username})` : ''}
🏷 Тариф: <b>${planName(user)}</b>
🎛 Режим: ${MODE_LABEL[user.mode] ?? user.mode}

📅 <b>Сегодня</b> (сброс через ${untilReset()}):
💬 Сообщения: ${fmt(u.chat)} / ${fmt(lim.chat)}  ${bar(u.chat, lim.chat)}
🎨 Картинки: ${fmt(u.image)} / ${fmt(lim.image)}  ${bar(u.image, lim.image)}
💻 Проекты: ${fmt(u.project)} / ${fmt(lim.project)}  ${bar(u.project, lim.project)}
🔢 Токены: ${fmt(u.tokens)} / ${fmt(lim.tokens)}  ${bar(u.tokens, lim.tokens)}

📊 <b>За всё время</b>:
💬 ${fmt(t.chat)} · 🎨 ${fmt(t.image)} · 💻 ${fmt(t.project)} · 🔢 ${fmt(t.tokens)} токенов
📦 Последний проект: ${hasProject ? JSON.parse(user.last_project).project_name : 'нет'}`;
}

function cabinetKb(user) {
  const kb = new InlineKeyboard().text('🧹 Очистить диалог', 'clear_history');
  if (user.last_project) kb.row().text('🗑 Забыть последний проект', 'reset_project');
  return kb.row().text('🔄 Обновить', 'cabinet');
}

async function showCabinet(ctx) {
  const user = Users.get(ctx.user.id);
  await ctx.reply(cabinetText(user), { parse_mode: 'HTML', reply_markup: cabinetKb(user) });
}
bot.command('cabinet', showCabinet);
bot.hears(BTN.cabinet, showCabinet);

bot.callbackQuery('cabinet', async (ctx) => {
  const user = Users.get(ctx.user.id);
  await ctx.editMessageText(cabinetText(user), { parse_mode: 'HTML', reply_markup: cabinetKb(user) }).catch(() => {});
  await ctx.answerCallbackQuery('Обновлено');
});
bot.callbackQuery('clear_history', async (ctx) => {
  History.clear(ctx.user.id);
  await ctx.answerCallbackQuery('🧹 Диалог очищен');
});
bot.callbackQuery(['reset_project', 'new_project'], async (ctx) => {
  Users.set(ctx.user.id, 'last_project', null);
  await ctx.answerCallbackQuery('Готово');
  if (ctx.callbackQuery.data === 'new_project') {
    Users.set(ctx.user.id, 'mode', 'project');
    await ctx.reply('🆕 Опишите новый проект — что нужно сделать?');
  } else {
    const user = Users.get(ctx.user.id);
    await ctx.editMessageText(cabinetText(user), { parse_mode: 'HTML', reply_markup: cabinetKb(user) }).catch(() => {});
  }
});

// ───────────────────────── Режимы ─────────────────────────
bot.hears(BTN.chat, async (ctx) => {
  Users.set(ctx.user.id, 'mode', 'chat');
  await ctx.reply('💬 Режим <b>чата</b>. Спрашивайте что угодно — можно с фото.', { parse_mode: 'HTML' });
});
bot.hears(BTN.image, async (ctx) => {
  Users.set(ctx.user.id, 'mode', 'image');
  const u = Usage.get(ctx.user.id);
  const lim = limitsFor(ctx.user);
  await ctx.reply(
    `🎨 Режим <b>картинок</b>. Опишите, что нарисовать — на любом языке.\nОсталось сегодня: <b>${fmt(lim.image - u.image)}</b>`,
    { parse_mode: 'HTML' },
  );
});
bot.hears(BTN.project, async (ctx) => {
  Users.set(ctx.user.id, 'mode', 'project');
  const u = Usage.get(ctx.user.id);
  const lim = limitsFor(ctx.user);
  const kb = ctx.user.last_project ? new InlineKeyboard().text('🆕 Новый проект', 'new_project') : undefined;
  await ctx.reply(
    `💻 Режим <b>сайтов и кода</b>. Опишите проект — получите готовый ZIP-архив.\n` +
      (ctx.user.last_project ? `Сейчас открыт проект <b>${JSON.parse(ctx.user.last_project).project_name}</b> — следующие сообщения будут его дорабатывать.\n` : '') +
      `Осталось сегодня: <b>${fmt(lim.project - u.project)}</b>`,
    { parse_mode: 'HTML', reply_markup: kb },
  );
});

// ───────────────────────── Сценарии ─────────────────────────
async function runChat(ctx, content, historyText) {
  const r = reserve(ctx.user, 'chat');
  if (!r.ok) return ctx.reply(r.reason);
  const stop = keepAction(ctx, 'typing');
  let ok = false;
  try {
    const history = History.recent(ctx.user.id, config.historyMessages);
    const res = await chat(ctx.user.id, history, content);
    ok = true;
    stop();
    r.release(true);
    History.add(ctx.user.id, 'user', historyText);

    if (res.type === 'text') {
      History.add(ctx.user.id, 'assistant', res.text);
      return sendLong(ctx, res.text);
    }
    if (res.text) await sendLong(ctx, res.text);
    if (res.type === 'image') {
      History.add(ctx.user.id, 'assistant', `${res.text}\n[Сгенерировал картинку: ${res.caption || res.prompt}]`.trim());
      return runImage(ctx, null, { prompt: res.prompt, caption: res.caption }, true);
    }
    if (res.type === 'project') {
      History.add(ctx.user.id, 'assistant', `${res.text}\n[Собираю проект по ТЗ: ${res.task.slice(0, 500)}]`.trim());
      return runProject(ctx, res.task, true, false);
    }
  } catch (err) {
    console.error('chat error', err);
    await ctx.reply(errorText(err));
  } finally {
    stop();
    r.release(ok);
  }
}

async function runImage(ctx, request, ready = null, chained = false) {
  const user = Users.get(ctx.user.id);
  const r = reserve(user, 'image', { skipCooldown: chained });
  if (!r.ok) return ctx.reply(r.reason);
  const status = await ctx.reply(`🎨 Рисую${hasImageApi() ? '' : ' (векторный стиль)'}… это займёт немного времени.`);
  const stop = keepAction(ctx, 'upload_photo');
  let ok = false;
  try {
    const p = ready ?? (await improveImagePrompt(user.id, request));
    const img = await generateImage(user.id, p.prompt);
    stop();
    await ctx.replyWithPhoto(new InputFile(img.buffer, img.filename), {
      caption: `🖼 ${p.caption || 'Готово!'}\n\n⚙️ ${img.engine} · ${NAME}`.slice(0, 1000),
    });
    if (img.svg) await ctx.replyWithDocument(new InputFile(Buffer.from(img.svg), 'image.svg'), { caption: 'Исходник в SVG' });
    ok = true;
    ctx.api.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});
  } catch (err) {
    console.error('image error', err);
    await ctx.api.editMessageText(ctx.chat.id, status.message_id, errorText(err)).catch(() => ctx.reply(errorText(err)));
  } finally {
    stop();
    r.release(ok);
  }
}

async function runProject(ctx, task, chained = false, continuePrevious = true) {
  const user = Users.get(ctx.user.id);
  const r = reserve(user, 'project', { skipCooldown: chained });
  if (!r.ok) return ctx.reply(r.reason);

  const previous = continuePrevious && user.last_project ? JSON.parse(user.last_project) : null;
  const status = await ctx.reply(
    previous ? `🛠 Дорабатываю проект «${previous.project_name}»…` : '🛠 Проектирую и пишу код… Обычно это 1–5 минут.',
  );
  const stop = keepAction(ctx, 'upload_document');
  let lastEdit = 0;
  const started = Date.now();
  const onProgress = (chars) => {
    if (Date.now() - lastEdit < 6000) return;
    lastEdit = Date.now();
    const sec = Math.round((Date.now() - started) / 1000);
    ctx.api
      .editMessageText(ctx.chat.id, status.message_id, `🛠 Пишу код… ${fmt(Math.round(chars / 1024))} КБ · ${sec} сек`)
      .catch(() => {});
  };

  let ok = false;
  try {
    const project = await buildProject(user.id, task, previous, onProgress);
    const zip = await makeZip(project);
    stop();
    const more = zip.files.length > 25 ? `\n…и ещё ${zip.files.length - 25}` : '';
    await ctx.replyWithDocument(new InputFile(zip.buffer, zip.filename), {
      caption: `📦 <b>${zip.filename}</b> — ${zip.files.length} файл(ов)`,
      parse_mode: 'HTML',
    });
    await sendLong(
      ctx,
      `✅ **Готово!** ${project.summary}\n\n**Файлы:**\n${zip.files.slice(0, 25).map((f) => `• \`${f}\``).join('\n')}${more}\n\n**Как запустить:** ${project.run_instructions}\n\n_Напишите, что поправить — я доработаю этот проект._`,
      { reply_markup: new InlineKeyboard().text('🆕 Новый проект', 'new_project') },
    );
    Users.set(user.id, 'last_project', serializeForMemory(project));
    if (user.mode !== 'project') Users.set(user.id, 'mode', 'project');
    ok = true;
    ctx.api.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});
  } catch (err) {
    console.error('project error', err);
    await ctx.api.editMessageText(ctx.chat.id, status.message_id, errorText(err)).catch(() => ctx.reply(errorText(err)));
  } finally {
    stop();
    r.release(ok);
  }
}

// ───────────────────────── Админка ─────────────────────────
bot.command(['admin', 'stats'], async (ctx) => {
  if (!isAdmin(ctx.from.id)) return;
  const g = Usage.globalDay();
  const top = Usage.topToday(10)
    .map((r, i) => `${i + 1}. ${r.username ? '@' + r.username : r.first_name ?? r.user_id} (<code>${r.user_id}</code>) — $${r.cost.toFixed(3)}, ${fmt(r.tokens)} ток.`)
    .join('\n');
  await ctx.reply(
    `👑 <b>Админ-панель ${NAME}</b>

👥 Всего пользователей: ${fmt(Users.count())}
📅 Сегодня активных: ${fmt(g.users)}
💬 ${fmt(g.chat)} · 🎨 ${fmt(g.image)} · 💻 ${fmt(g.project)}
🔢 Токены: ${fmt(g.tokens)} / ${fmt(config.globalTokensPerDay)}
💵 Расход: ~$${g.cost.toFixed(2)} / $${config.globalCostPerDayUsd}
🤖 Модель: <code>${config.model}</code> · картинки: ${hasImageApi() ? 'FLUX (Cloudflare)' : 'Claude SVG'}

<b>Топ за сегодня:</b>
${top || '—'}

Команды: /vip /unvip /ban /unban /user &lt;id или @username&gt;`,
    { parse_mode: 'HTML' },
  );
});

function adminSetter(cmd, field, value, done) {
  bot.command(cmd, async (ctx) => {
    if (!isAdmin(ctx.from.id)) return;
    const target = resolveTarget(ctx.match?.trim());
    if (!target) return ctx.reply(`Использование: /${cmd} <id или @username> (пользователь должен хоть раз написать боту)`);
    Users.set(target.id, field, value);
    await ctx.reply(`${done} ${target.username ? '@' + target.username : target.id}`);
  });
}
adminSetter('vip', 'plan', 'vip', '💎 VIP выдан:');
adminSetter('unvip', 'plan', 'free', '🆓 Тариф Free:');
adminSetter('ban', 'banned', 1, '⛔ Забанен:');
adminSetter('unban', 'banned', 0, '✅ Разбанен:');

bot.command('user', async (ctx) => {
  if (!isAdmin(ctx.from.id)) return;
  const target = resolveTarget(ctx.match?.trim());
  if (!target) return ctx.reply('Использование: /user <id или @username>');
  await ctx.reply(cabinetText(target) + `\n⛔ Бан: ${target.banned ? 'да' : 'нет'}`, { parse_mode: 'HTML' });
});

// ───────────────────────── Сообщения ─────────────────────────
bot.on('message:text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return ctx.reply('Неизвестная команда. /help');
  if (text.length > config.maxInputChars) {
    return ctx.reply(`✂️ Слишком длинное сообщение (${text.length} симв.). Максимум — ${config.maxInputChars}.`);
  }
  const mode = ctx.user.mode;
  if (mode === 'image') return runImage(ctx, text);
  if (mode === 'project') return runProject(ctx, text);
  return runChat(ctx, text, text);
});

bot.on('message:photo', async (ctx) => {
  const caption = (ctx.message.caption ?? '').slice(0, config.maxInputChars) || 'Что на этом изображении?';
  try {
    const photo = ctx.message.photo.at(-1);
    const file = await ctx.api.getFile(photo.file_id);
    const res = await fetch(`https://api.telegram.org/file/bot${config.telegramToken}/${file.file_path}`);
    const data = Buffer.from(await res.arrayBuffer()).toString('base64');
    const content = [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
      { type: 'text', text: caption },
    ];
    await runChat(ctx, content, `[Прислал фото] ${caption}`);
  } catch (err) {
    console.error('photo error', err);
    await ctx.reply('⚠️ Не получилось загрузить фото. Попробуйте ещё раз.');
  }
});

bot.on('message', (ctx) => ctx.reply('Я понимаю текст и фото 🙂 Напишите, что нужно.'));

bot.catch((err) => console.error('bot error', err.error ?? err));

// ───────────────────────── Запуск ─────────────────────────
await bot.api.setMyCommands([
  { command: 'start', description: '🚀 Главное меню' },
  { command: 'cabinet', description: '👤 Личный кабинет' },
  { command: 'new', description: '🧹 Очистить диалог' },
  { command: 'help', description: '❓ Помощь' },
]);
const me = await bot.api.getMe();
console.log(`⚡ ${NAME} запущен как @${me.username} · модель ${config.model} · картинки: ${hasImageApi() ? 'FLUX' : 'Claude SVG'}`);
const runner = run(bot); // параллельная обработка — долгая генерация одного не тормозит остальных
const stopRunner = () => runner.isRunning() && runner.stop();
process.once('SIGINT', stopRunner);
process.once('SIGTERM', stopRunner);
