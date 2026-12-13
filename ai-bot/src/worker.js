import { DurableObject } from 'cloudflare:workers';
import { makeConfig } from './config.js';
import { History, Requests, Sites, Usage, Users } from './db.js';
import { broadcastStep, draftBroadcast, handleAdminCallback, openAdmin } from './admin.js';
import { isAdmin, limitsFor, planName, refund, reserve } from './limits.js';
import { BTN, inline, mainMenu, makeTg } from './telegram.js';
import { IDEA_UI, runJob, testImagePipeline } from './jobs.js';
import { genRaster } from './images.js';
import { bannerHtml, sendBanner } from './design.js';
import { EXAMPLES, clearExamples, getExample, readyCount, replayExample } from './examples.js';
import { hostingGuideHtml, renderArt, screenshots, serveSite } from './sites.js';
import { PAYSUPPORT, adminRefund, handlePreCheckout, handleSuccessfulPayment, offerKb, sendInvoice, shopKb, shopText } from './payments.js';

const MODE_HINT = {
  chat: '💬 <b>Режим чата</b>\n<blockquote>Спрашивайте что угодно — текстом, голосом или с фото.</blockquote>',
  image: '🎨 <b>Режим картинок</b>\n<blockquote>Опишите идею — я подскажу стиль и детали, соберу карточку идеи, и по кнопке «🎨 Рисуем» начну.\n📷 Своё фото с подписью, что изменить, — сразу в работу.</blockquote>',
  project: '💻 <b>Режим сайтов и кода</b>\n<blockquote>Расскажите, какой сайт нужен, — обсудим идею: разделы, стиль, контакты. Когда всё устроит, жмите «🚀 Делаем сайт» — соберу сайт, пришлю скриншоты, ZIP и ссылку-превью.</blockquote>',
  doc: '📄 <b>Режим документов</b>\n<blockquote>Расскажите, какой документ нужен, — обсудим структуру и содержание, а по кнопке «📄 Делаем документ» пришлю готовый файл.</blockquote>',
};
const MODE_LABEL = { chat: '💬 Чат', image: '🎨 Картинки', project: '💻 Сайты и код (ZIP)', doc: '📄 Документы' };
const TEXT_EXT = /\.(txt|md|csv|json|js|mjs|ts|tsx|jsx|py|html|css|scss|java|kt|go|rs|c|cpp|h|cs|php|rb|sql|xml|yaml|yml|ini|log|sh|bat)$/i;
const KIND_BY_MODE = { chat: 'chat', image: 'image', project: 'project', doc: 'doc' };
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = (n) => (Number.isFinite(n) ? Number(n).toLocaleString('ru-RU') : '∞');
function bar(used, max, len = 10) {
  if (!Number.isFinite(max)) return '∞';
  const f = Math.min(len, Math.round((used / Math.max(max, 1)) * len));
  return '▰'.repeat(f) + '▱'.repeat(len - f);
}
function untilReset(cfg) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  const left = 24 * 60 - (Number(p.hour) * 60 + Number(p.minute));
  return `${Math.floor(left / 60)} ч ${left % 60} мин`;
}
async function hashKey(prefix, token) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prefix + token));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
const webhookSecret = (token) => hashKey('nexus:', token);
// Отдельный ключ для служебных адресов (/setup, /shot, /avatar) — не совпадает с секретом вебхука
const adminKey = (cfg) => (cfg.adminKey ? Promise.resolve(cfg.adminKey) : hashKey('nexus-admin:', cfg.telegramToken));
async function keyOk(cfg, url) {
  return Boolean(cfg.telegramToken) && url.searchParams.get('key') === (await adminKey(cfg));
}

// ───────────────────────── Тексты ─────────────────────────
const welcome = (cfg, name) => `👋 Привет${name ? `, <b>${escHtml(name)}</b>` : ''}! Я — <b>${escHtml(cfg.botName)}</b>, твой ИИ-помощник.

<blockquote>💬 <b>Отвечу</b> на любой вопрос — с поиском в интернете
🎨 <b>Нарисую</b> фото, арт, логотип или открытку
💻 <b>Сделаю сайт</b> — со скриншотами и ссылкой-превью
📄 <b>Соберу</b> презентацию, Excel, Word или PDF
🎤 <b>Пойму</b> голосовое, фото, PDF и файлы с кодом</blockquote>

🧐 Перед отправкой работу проверяет ИИ-критик.

<b>Просто напиши или надиктуй, что нужно</b> 👇`;

const welcomeKb = inline([
  [['🎨 Нарисовать', 'mode_image'], ['💻 Сделать сайт', 'mode_project']],
  [['📄 Документ', 'mode_doc'], ['💡 Примеры', 'examples']],
  [['👤 Кабинет', 'cabinet_new'], ['⭐ VIP', 'shop']],
]);


const help = (cfg) => `<b>❓ Как пользоваться</b>

<b>💬 Чат</b>
<blockquote>Спрашивайте что угодно — текстом или голосом. Ищу свежую информацию в интернете, читаю ссылки, разбираю фото, PDF и код. Сам пойму, когда нужна картинка, сайт или документ.</blockquote>
<b>🎨 Картинка</b>
<blockquote>Фото, арт, логотипы, постеры. Пришлите своё фото с подписью, что изменить, или напишите правку к прошлой картинке («сделай фон синим»).</blockquote>
<b>💻 Сайт / Код</b>
<blockquote>Опишите проект — задам пару вопросов, соберу сайт и пришлю скриншоты, ZIP и ссылку-превью. Следующие сообщения <b>дорабатывают</b> проект.</blockquote>
<b>📄 Документ</b>
<blockquote>Презентации PowerPoint, таблицы Excel, Word и PDF.</blockquote>
<b>⌨️ Команды</b>
/cabinet — кабинет и лимиты
/shop — VIP и пакеты
/new — начать диалог заново
${cfg.support ? `\n🙋 Помощь с сайтом, ботом или оплатой — @${cfg.support}\n` : ''}
<i>Лимиты обновляются в полночь по Киеву. Диалоги хранятся для работы бота.</i>`;

async function cabinetText(env, cfg, user) {
  const lim = limitsFor(cfg, user);
  const [u, t] = await Promise.all([Usage.get(env, cfg, user.id), Usage.totals(env, user.id)]);
  const proj = user.last_project ? JSON.parse(user.last_project).project_name : null;
  const row = (icon, name, used, max) => `${icon} ${name} <b>${fmt(Math.max(0, max - used))}</b> из ${fmt(max)}\n<code>${bar(used, max, 12)}</code>`;
  const credits = [['💬', user.credits_chat], ['🎨', user.credits_image], ['💻', user.credits_project], ['📄', user.credits_doc]]
    .filter(([, n]) => n > 0)
    .map(([i, n]) => `${i} ${fmt(n)}`)
    .join('  ');
  return `👤 <b>${escHtml(user.first_name ?? 'Кабинет')}</b>${user.username ? ` · @${escHtml(user.username)}` : ''}
<code>ID ${user.id}</code>

🏷 Тариф: <b>${planName(cfg, user)}</b>
🎛 Режим: ${MODE_LABEL[user.mode] ?? user.mode}${proj ? `\n📦 Проект: <b>${escHtml(proj)}</b>` : ''}

<b>Осталось сегодня</b> · сброс через ${untilReset(cfg)}
<blockquote>${row('💬', 'Сообщения', u.chat, lim.chat)}
${row('🎨', 'Картинки', u.image, lim.image)}
${row('💻', 'Сайты', u.project, lim.project)}
${row('📄', 'Документы', u.doc, lim.doc)}</blockquote>
${credits ? `🎒 <b>Пакеты:</b> ${credits}\n` : ''}
📊 За всё время: 💬 ${fmt(t.chat)} · 🎨 ${fmt(t.image)} · 💻 ${fmt(t.project)} · 📄 ${fmt(t.doc)}`;
}
const cabinetKb = (user) =>
  inline([
    [['⭐ Магазин: VIP и пакеты', 'shop']],
    [['🧹 Очистить диалог', 'clear_history']],
    ...(user.last_project ? [[['🗑 Забыть последний проект', 'reset_project']]] : []),
    [['🔄 Обновить', 'cabinet']],
  ]);

// ───────────────────────── Обработка апдейтов ─────────────────────────
async function enqueue(env, cfg, tg, user, chatId, kind, payload) {
  if (!cfg.anthropicKey) return tg.send(chatId, '🔧 Бот ещё настраивается — ИИ подключат совсем скоро. Загляните чуть позже!');
  const r = await reserve(env, cfg, user, kind);
  if (!r.ok) return tg.send(chatId, r.reason, r.offer ? { reply_markup: offerKb(r.offer) } : {});
  const stub = env.AGENT.get(env.AGENT.idFromName(String(user.id)));
  const { jobKind, ...rest } = payload;
  let accepted;
  try {
    accepted = await stub.enqueue({ ...rest, kind: jobKind ?? kind, userId: user.id, chatId, source: r.source });
  } catch (e) {
    console.error('enqueue error', e);
    await refund(env, cfg, user.id, kind, r.source);
    return tg.send(chatId, '⚠️ Сбой сервера, попытка не списана. Попробуйте ещё раз через минуту.');
  }
  if (!accepted) {
    await refund(env, cfg, user.id, kind, r.source);
    return tg.send(chatId, '⏳ Подождите, я ещё обрабатываю ваш прошлый запрос.');
  }
  const label = payload.photoFileId ? '[фото] ' : payload.file ? `[файл ${payload.file.name}] ` : '';
  if (!payload.go) await Requests.log(env, user.id, jobKind === 'brief' ? (payload.target ?? 'project') : kind, label + (payload.text ?? '')).catch((e) => console.error('log', e));
}

/** Собрать недостающие примеры по очереди (результаты приходят в чат chatId). */
async function startExampleBuild(env, chatId) {
  const queue = [];
  for (let i = 0; i < EXAMPLES.length; i++) if (!(await getExample(env, i))) queue.push(i);
  if (!queue.length) return '✅ Все примеры уже готовы.';
  const [first, ...rest] = queue;
  const stub = env.AGENT.get(env.AGENT.idFromName(String(chatId)));
  const ok = await stub.enqueue({ userId: chatId, chatId, kind: EXAMPLES[first][1], text: EXAMPLES[first][2], example: first, buildQueue: rest, source: null });
  return ok
    ? `🛠 Собираю готовые примеры для кнопки «💡 Примеры» (${queue.length} шт.) — по очереди, 15–25 минут. Результаты придут сюда, после этого пользователи будут видеть их мгновенно.`
    : '⏳ Сначала дождитесь окончания текущей задачи.';
}

async function resolveTarget(env, arg) {
  if (!arg) return null;
  return /^\d+$/.test(arg) ? Users.get(env, Number(arg)) : Users.findByUsername(env, arg);
}

async function handleAdmin(env, cfg, tg, chatId, cmd, arg) {
  if (cmd === 'admin' || cmd === 'stats') return openAdmin(env, cfg, tg, chatId);
  const actions = {
    vip: ['plan', 'vip', '💎 VIP выдан:'],
    unvip: ['plan', 'free', '🆓 Тариф Free (VIP снят):'],
    ban: ['banned', 1, '⛔ Забанен:'],
    unban: ['banned', 0, '✅ Разбанен:'],
  };
  if (cmd === 'examples') {
    if (arg === 'reset') {
      await clearExamples(env);
      return tg.send(chatId, '🗑 Готовые примеры удалены. /examples build — собрать заново.');
    }
    if (arg === 'build') return tg.send(chatId, await startExampleBuild(env, chatId));
    const n = await readyCount(env);
    return tg.html(chatId, `💡 <b>Примеры:</b> готово ${n} из ${EXAMPLES.length}\n\n/examples build — собрать недостающие\n/examples reset — удалить и собрать заново`);
  }
  if (cmd === 'delsite') {
    if (!/^[a-z0-9]{6,16}$/.test(arg)) return tg.send(chatId, 'Использование: /delsite <id> (из ссылки /s/<id>/)');
    await env.DB.prepare('DELETE FROM sites WHERE id = ?').bind(arg).run();
    return tg.send(chatId, '🗑 Превью удалено.');
  }
  if (cmd === 'refund') {
    if (!arg) return tg.send(chatId, 'Использование: /refund <id платежа> (есть в /admin)');
    try {
      return tg.send(chatId, await adminRefund(env, tg, arg));
    } catch (e) {
      return tg.send(chatId, `⚠️ ${e.message}`);
    }
  }
  if (cmd === 'reply') {
    const [to, ...words] = arg.split(/\s+/);
    if (!/^\d+$/.test(to ?? '') || !words.length) return tg.send(chatId, 'Использование: /reply <id> <текст>');
    try {
      await tg.html(Number(to), `💬 <b>Ответ поддержки:</b>\n${escHtml(words.join(' '))}`);
    } catch (e) {
      return tg.send(chatId, `⚠️ Не доставлено: ${String(e.message).slice(0, 200)}`);
    }
    return tg.send(chatId, '✅ Отправлено.');
  }
  let target = await resolveTarget(env, arg);
  if (cmd === 'user') {
    if (!target) return tg.send(chatId, 'Использование: /user <id или @username>');
    return tg.html(chatId, (await cabinetText(env, cfg, target)) + `\n⛔ Бан: ${target.banned ? 'да' : 'нет'}`);
  }
  const a = actions[cmd];
  if (!a) return false;
  // /vip <id> <дней> — VIP на срок
  const [who, days] = arg.split(/\s+/);
  if (cmd === 'vip' && /^\d+$/.test(days ?? '')) {
    const t = await resolveTarget(env, who);
    if (!t) return tg.send(chatId, 'Пользователь не найден (он должен хоть раз написать боту).');
    const until = await Users.extendVip(env, t.id, Number(days) * 86400000);
    return tg.send(chatId, `💎 VIP на ${days} дн. выдан: ${t.username ? '@' + t.username : t.id} (до ${new Date(until).toLocaleDateString('uk-UA', { timeZone: cfg.timezone })})`);
  }
  if (who !== arg) target = await resolveTarget(env, who);
  if (!target) return tg.send(chatId, `Использование: /${cmd} <id или @username> (пользователь должен хоть раз написать боту)`);
  await Users.set(env, target.id, a[0], a[1]);
  if (cmd === 'unvip') await Users.set(env, target.id, 'vip_until', 0); // и купленный VIP тоже
  return tg.send(chatId, `${a[2]} ${target.username ? '@' + target.username : target.id}`);
}

async function handleCallback(env, cfg, tg, cq) {
  const user = await Users.upsert(env, cq.from);
  if (user.banned && !isAdmin(cfg, user.id)) return tg.answer(cq.id, '⛔ Доступ закрыт');
  const chatId = cq.message?.chat.id;
  const msgId = cq.message?.message_id;
  const refreshCabinet = async () => {
    const u = await Users.get(env, user.id);
    await tg.edit(chatId, msgId, await cabinetText(env, cfg, u), { parse_mode: 'HTML', reply_markup: cabinetKb(u) });
  };
  if (cq.data?.startsWith('adm:')) {
    if (!isAdmin(cfg, user.id)) return tg.answer(cq.id, 'Нет доступа');
    return handleAdminCallback(env, cfg, tg, cq);
  }
  if (cq.data?.startsWith('ex_')) {
    const i = Number(cq.data.slice(3));
    const ex = EXAMPLES[i];
    await tg.answer(cq.id);
    if (!ex) return;
    await tg.html(chatId, `💡 <b>Пример запроса:</b>\n<blockquote>${escHtml(ex[2])}</blockquote>`);
    const saved = await getExample(env, i);
    if (saved) {
      await tg.action(chatId, 'typing');
      await replayExample(tg, chatId, saved);
      await Users.set(env, user.id, 'mode', KIND_BY_MODE[ex[1]] ?? 'chat');
      return tg.html(chatId, `👆 Так выглядит результат. <b>Теперь напишите свой запрос</b> — сделаю под вас.`, { reply_markup: inline([[['💡 Другие примеры', 'examples']]]) });
    }
    // Ещё не готов — выполняем по-настоящему и запоминаем для всех
    return enqueue(env, cfg, tg, user, chatId, ex[1], { text: ex[2], example: i });
  }
  if (cq.data?.startsWith('buy_')) {
    await tg.answer(cq.id);
    return sendInvoice(tg, cfg, chatId, user.id, cq.data.slice(4));
  }
  switch (cq.data) {
    case 'shop':
      await tg.answer(cq.id);
      return tg.html(chatId, shopText(cfg, user), { reply_markup: shopKb() });
    case 'redo_image': {
      await tg.answer(cq.id, '🔁 Рисую ещё вариант');
      if (!user.last_image) return tg.send(chatId, 'Опишите, что нарисовать 🙂');
      let last;
      try {
        last = JSON.parse(user.last_image);
      } catch {
        last = { text: user.last_image }; // старый формат
      }
      return enqueue(env, cfg, tg, user, chatId, 'image', { text: last.text, redo: true, ...(last.photo ? { photoFileId: last.photo } : {}) });
    }
    case 'mode_image':
    case 'mode_project':
    case 'mode_doc':
    case 'mode_chat': {
      const mode = cq.data.slice(5);
      await Users.set(env, user.id, 'mode', mode);
      await tg.answer(cq.id, MODE_LABEL[mode]);
      return tg.html(chatId, MODE_HINT[mode], { reply_markup: mainMenu });
    }
    case 'examples':
      await tg.answer(cq.id);
      return tg.html(chatId, '💡 <b>Примеры работ</b>\nНажмите — покажу готовый результат:', {
        reply_markup: inline(EXAMPLES.map(([title], i) => [[title, `ex_${i}`]])),
      });
    case 'cabinet_new': {
      await tg.answer(cq.id);
      const u = await Users.get(env, user.id);
      return tg.html(chatId, await cabinetText(env, cfg, u), { reply_markup: cabinetKb(u) });
    }
    case 'cabinet':
      await refreshCabinet();
      return tg.answer(cq.id, 'Обновлено');
    case 'clear_history':
      await History.clear(env, user.id);
      return tg.answer(cq.id, '🧹 Диалог очищен');
    case 'reset_project':
      await Users.set(env, user.id, 'last_project', null);
      await refreshCabinet();
      return tg.answer(cq.id, 'Готово');
    case 'brief_go':
    case 'idea_go':
      await tg.answer(cq.id, '🚀 Начинаю');
      return enqueue(env, cfg, tg, user, chatId, 'chat', { text: '', jobKind: 'brief', go: true });
    case 'idea_reset': {
      let kind = 'project';
      try {
        kind = JSON.parse(user.brief ?? 'null')?.kind ?? KIND_BY_MODE[user.mode] ?? 'project';
      } catch {}
      await Users.set(env, user.id, 'brief', null);
      await tg.answer(cq.id, '🔄 Начинаем заново');
      return tg.send(chatId, IDEA_UI[kind]?.ask ?? IDEA_UI.project.ask);
    }
    case 'edit_project':
      await Users.set(env, user.id, 'mode', 'project');
      await tg.answer(cq.id, '✏️ Режим доработки');
      return tg.send(chatId, '✏️ Напишите, что поправить в проекте — я доработаю и пришлю новую версию.', { reply_markup: mainMenu });
    case 'host_help': {
      await tg.answer(cq.id);
      const site = await Sites.latest(env, user.id);
      const url = site && Date.now() - site.created_at < cfg.siteDays * 86400000 ? `${cfg.publicUrl}/s/${site.id}/` : null;
      return tg.html(chatId, hostingGuideHtml(url, cfg.siteDays, cfg.support), { link_preview_options: { is_disabled: true } });
    }
    case 'new_project':
      await Users.set(env, user.id, 'brief', null);
      await Users.set(env, user.id, 'last_project', null);
      await Users.set(env, user.id, 'mode', 'project');
      await tg.answer(cq.id, 'Готово');
      return tg.send(chatId, '🆕 Опишите новый проект — что нужно сделать?');
    default:
      return tg.answer(cq.id);
  }
}

async function handleMessage(env, cfg, tg, msg) {
  const chatId = msg.chat.id;
  const user = await Users.upsert(env, msg.from);
  const admin = isAdmin(cfg, user.id);
  if (user.banned && !admin) return tg.send(chatId, '⛔ Доступ к боту для вас закрыт.');

  if (msg.document) {
    const d = msg.document;
    const name = d.file_name ?? 'file';
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || 'Изучи этот файл и кратко расскажи, что в нём главное.';
    const isPdf = d.mime_type === 'application/pdf' || /\.pdf$/i.test(name);
    const isText = (d.mime_type ?? '').startsWith('text/') || TEXT_EXT.test(name);
    const isImage = (d.mime_type ?? '').startsWith('image/') && /^image\/(jpeg|png|webp)$/.test(d.mime_type);
    if (isImage && (d.file_size ?? 0) <= 10 * 1024 * 1024) {
      // Картинка, отправленная «файлом», — обрабатываем как фото
      const photoCaption = msg.caption ?? '';
      if (user.mode === 'image') {
        return enqueue(env, cfg, tg, user, chatId, 'image', {
          text: photoCaption.slice(0, cfg.maxInputChars) || 'Сделай из этого фото красивую художественную картинку, сохранив узнаваемость',
          photoFileId: d.file_id,
        });
      }
      return enqueue(env, cfg, tg, user, chatId, 'chat', { text: photoCaption.slice(0, cfg.maxInputChars) || 'Что на этом изображении?', photoFileId: d.file_id });
    }
    if (!isPdf && !isText) {
      return tg.send(chatId, '📎 Я читаю PDF, текстовые файлы и файлы с кодом (.txt, .md, .csv, .json, .js, .py, .html…). Этот формат пока не поддерживаю.');
    }
    if ((d.file_size ?? 0) > (isPdf ? 15 : 1) * 1024 * 1024) {
      return tg.send(chatId, `📎 Файл слишком большой. Максимум — ${isPdf ? '15 МБ для PDF' : '1 МБ для текста'}.`);
    }
    return enqueue(env, cfg, tg, user, chatId, 'chat', { text: caption, file: { id: d.file_id, name, kind: isPdf ? 'pdf' : 'text' } });
  }
  if (msg.photo && user.mode === 'image') {
    // Режим картинок: фото — основа для изменения («сделай в стиле аниме», «добавь шляпу»)
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || 'Сделай из этого фото красивую художественную картинку, сохранив узнаваемость';
    return enqueue(env, cfg, tg, user, chatId, 'image', { text: caption, photoFileId: msg.photo.at(-1).file_id });
  }
  if (msg.photo) {
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || 'Что на этом изображении?';
    return enqueue(env, cfg, tg, user, chatId, 'chat', { text: caption, photoFileId: msg.photo.at(-1).file_id });
  }
  const voice = msg.voice ?? msg.audio ?? msg.video_note;
  if (voice) {
    if ((voice.duration ?? 0) > 180) return tg.send(chatId, '🎤 Голосовое слишком длинное — максимум 3 минуты. Разбейте на части или напишите текстом.');
    if ((voice.file_size ?? 0) > 20 * 1024 * 1024) return tg.send(chatId, '🎤 Файл слишком большой (максимум 20 МБ).');
    return routeByMode(env, cfg, tg, user, chatId, { text: '', voiceFileId: voice.file_id });
  }
  if (msg.sticker) return tg.send(chatId, `${msg.sticker.emoji ?? '🙂'} Классный стикер! Напишите или надиктуйте, что нужно сделать.`);
  if (msg.video || msg.animation) return tg.send(chatId, '🎬 Видео я пока не понимаю. Пришлите фото, файл, голосовое или напишите текстом.');
  if (typeof msg.text !== 'string') return tg.send(chatId, 'Я понимаю текст, голосовые, фото, PDF и файлы с кодом 🙂 Напишите, что нужно.');
  const text = msg.text.trim();

  if (text.startsWith('/')) {
    const [rawCmd, ...rest] = text.slice(1).split(/\s+/);
    const cmd = rawCmd.split('@')[0].toLowerCase();
    const arg = rest.join(' ').trim();
    if (cmd === 'start') {
      await Users.set(env, user.id, 'mode', 'chat');
      const caption = welcome(cfg, msg.from.first_name);
      const ok = await sendBanner(env, cfg, tg, chatId, caption, { reply_markup: welcomeKb }).catch(() => false);
      if (!ok) await tg.html(chatId, caption, { reply_markup: welcomeKb });
      return tg.html(chatId, '⌨️ Меню всегда под рукой — внизу экрана.', { reply_markup: mainMenu });
    }
    if (cmd === 'help') return tg.html(chatId, help(cfg), { reply_markup: mainMenu });
    if (cmd === 'new') {
      await History.clear(env, user.id);
      await Users.set(env, user.id, 'brief', null);
      return tg.send(chatId, '🧹 Диалог очищен — начинаем с чистого листа.');
    }
    if (cmd === 'menu') return tg.html(chatId, '⌨️ Меню — внизу экрана.', { reply_markup: mainMenu });
    if (cmd === 'cabinet' || cmd === 'profile' || cmd === 'me' || cmd === 'balance') return tg.html(chatId, await cabinetText(env, cfg, user), { reply_markup: cabinetKb(user) });
    if (cmd === 'id') return tg.html(chatId, `Ваш ID: <code>${user.id}</code>`);
    if (cmd === 'shop' || cmd === 'vip_buy' || cmd === 'buy' || cmd === 'vip' && !admin) return tg.html(chatId, shopText(cfg, user), { reply_markup: shopKb() });
    if (cmd === 'paysupport' || cmd === 'support' || cmd === 'terms') {
      if (!arg) return tg.html(chatId, `${PAYSUPPORT}\n\nНапишите одним сообщением: <code>/paysupport ваш вопрос</code>${cfg.support ? `\nИли напрямую администратору: @${cfg.support}` : ''}`);
      for (const a of cfg.adminIds) {
        await tg
          .html(a, `🛟 Поддержка от ${user.username ? '@' + escHtml(user.username) : escHtml(user.first_name)} (<code>${user.id}</code>):\n${escHtml(arg)}`)
          .catch(() => {});
      }
      return tg.send(chatId, '✅ Сообщение отправлено администратору. Ответ придёт сюда.');
    }
    if (admin && cmd === 'broadcast') return draftBroadcast(env, cfg, tg, chatId, text.replace(/^\/\S+\s*/, '').trim());
    if (admin && (await handleAdmin(env, cfg, tg, chatId, cmd, arg)) !== false) return;
    return tg.send(chatId, 'Неизвестная команда. /help');
  }

  const lim = limitsFor(cfg, user);
  switch (text) {
    case BTN.help:
      return tg.html(chatId, help(cfg), { reply_markup: mainMenu });
    case BTN.cabinet:
      return tg.html(chatId, await cabinetText(env, cfg, user), { reply_markup: cabinetKb(user) });
    case BTN.chat:
      await Users.set(env, user.id, 'mode', 'chat');
      return tg.html(chatId, MODE_HINT.chat);
    case BTN.doc: {
      await Users.set(env, user.id, 'mode', 'doc');
      const u = await Usage.get(env, cfg, user.id);
      return tg.html(chatId, `${MODE_HINT.doc}\nОсталось сегодня: <b>${fmt(Math.max(0, lim.doc - u.doc))}</b>`, {
        reply_markup: inline([[['📊 Пример: презентация', `ex_${EXAMPLES.findIndex((e) => e[0].startsWith('📊'))}`], ['📈 Пример: Excel', `ex_${EXAMPLES.findIndex((e) => e[0].startsWith('📈'))}`]]]),
      });
    }
    case BTN.image: {
      await Users.set(env, user.id, 'mode', 'image');
      const u = await Usage.get(env, cfg, user.id);
      return tg.html(chatId, `${MODE_HINT.image}\nОсталось сегодня: <b>${fmt(Math.max(0, lim.image - u.image))}</b>`);
    }
    case BTN.project: {
      await Users.set(env, user.id, 'mode', 'project');
      const u = await Usage.get(env, cfg, user.id);
      const proj = user.last_project ? JSON.parse(user.last_project).project_name : null;
      return tg.html(
        chatId,
        `${MODE_HINT.project}\n` +
          (proj ? `📦 Открыт проект <b>${escHtml(proj)}</b> — следующие сообщения будут его дорабатывать.\n` : '') +
          `Осталось сегодня: <b>${fmt(Math.max(0, lim.project - u.project))}</b>`,
        proj ? { reply_markup: inline([[['🆕 Новый проект', 'new_project']]]) } : {},
      );
    }
  }

  if (text.length > cfg.maxInputChars) {
    return tg.send(chatId, `✂️ Слишком длинное сообщение (${text.length} симв.). Максимум — ${cfg.maxInputChars}.`);
  }
  return routeByMode(env, cfg, tg, user, chatId, { text });
}

/** Отправить запрос в работу согласно текущему режиму пользователя. */
function routeByMode(env, cfg, tg, user, chatId, payload) {
  const kind = KIND_BY_MODE[user.mode] ?? 'chat';
  // 💡 Сначала формируем идею (стоит как одно сообщение чата), работа — по кнопке «Делаем».
  // Без вложений: правка открытого проекта, фото и файлы идут сразу в работу.
  let active = false; // идея уже обсуждается (например, карточка пришла из чата) — продолжаем её, а не правим старый проект
  try {
    const b = JSON.parse(user.brief ?? 'null');
    active = b?.kind === kind && Date.now() - (b.updatedAt ?? 0) < 24 * 60 * 60 * 1000;
  } catch {}
  const idea = !payload.photoFileId && !payload.file && (kind === 'doc' || kind === 'image' || (kind === 'project' && (!user.last_project || active)));
  if (idea) return enqueue(env, cfg, tg, user, chatId, 'chat', { ...payload, jobKind: 'brief', target: kind });
  return enqueue(env, cfg, tg, user, chatId, kind, payload);
}

async function handleUpdate(env, cfg, update) {
  const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
  if (update.callback_query) return handleCallback(env, cfg, tg, update.callback_query);
  if (update.pre_checkout_query) return handlePreCheckout(tg, update.pre_checkout_query);
  const msg = update.message;
  if (!msg?.from || msg.chat.type !== 'private') return; // работаем только в личке
  if (msg.successful_payment) return handleSuccessfulPayment(env, cfg, tg, msg);
  return handleMessage(env, cfg, tg, msg);
}

// ───────────────────────── Точки входа ─────────────────────────
export default {
  async fetch(request, env) {
    const cfg = makeConfig(env);
    const url = new URL(request.url);

    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (!cfg.telegramToken) return new Response('no token', { status: 503 });
      if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await webhookSecret(cfg.telegramToken))) {
        return new Response('forbidden', { status: 403 });
      }
      try {
        await handleUpdate(env, cfg, await request.json());
      } catch (err) {
        console.error('update error', err);
      }
      return new Response('ok');
    }

    if (url.pathname.startsWith('/s/') && request.method === 'GET') {
      return (await serveSite(env, cfg, url.pathname)) ?? new Response('not found', { status: 404 });
    }

    if (url.pathname === '/setup') {
      if (cfg.telegramToken && !(await keyOk(cfg, url))) return new Response('forbidden', { status: 403 });
      if (!cfg.telegramToken) return Response.json({ ok: false, error: 'Добавьте секрет TELEGRAM_BOT_TOKEN' }, { status: 400 });
      const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
      const me = await tg.call('getMe');
      await tg.call('setWebhook', {
        url: `${url.origin}/webhook`,
        secret_token: await webhookSecret(cfg.telegramToken),
        allowed_updates: ['message', 'callback_query', 'pre_checkout_query'],
        drop_pending_updates: false, // не теряем платежи, пришедшие во время настройки
        max_connections: 40,
      });
      await tg.call('setMyCommands', {
        commands: [
          { command: 'start', description: '🚀 Главное меню' },
          { command: 'cabinet', description: '👤 Личный кабинет' },
          { command: 'shop', description: '⭐ VIP и пакеты' },
          { command: 'new', description: '🧹 Новый диалог' },
          { command: 'help', description: '❓ Помощь' },
          { command: 'paysupport', description: '🛟 Поддержка по оплате' },
        ],
      });
      await tg.call('setChatMenuButton', { menu_button: { type: 'commands' } });
      // Оформление профиля бота (ошибки не критичны: Telegram ограничивает частоту смены имени)
      const branding = await Promise.allSettled([
        me.first_name === `⚡ ${cfg.botName}` ? null : tg.call('setMyName', { name: `⚡ ${cfg.botName}` }),
        tg.call('setMyShortDescription', {
          short_description: '⚡ ИИ нового поколения: ответы с интернетом, картинки, сайты, презентации и документы',
        }),
        tg.call('setMyDescription', {
          description:
            `⚡ ${cfg.botName} — персональный ИИ-помощник на передовых нейросетях последнего поколения.\n\n` +
            '💬 Отвечает на любые вопросы и понимает фото\n' +
            '🎨 Рисует картинки по описанию\n' +
            '🌐 Ищет свежую информацию в интернете\n' +
            '💻 Делает сайты, игры и код — и присылает готовым ZIP-архивом\n' +
            '📄 Собирает презентации, Excel, Word и PDF\n' +
            '🧐 Работы проверяет ИИ-критик перед отправкой\n' +
            '👤 Личный кабинет с лимитами и статистикой\n' +
            '⭐ Бесплатно каждый день, VIP — за звёзды\n\n' +
            'Нажми «Старт» и просто напиши, что нужно 👇',
        }),
      ]);
      return Response.json({
        ok: true,
        bot: `@${me.username}`,
        webhook: `${url.origin}/webhook`,
        admins: cfg.adminIds.length,
        ai_connected: Boolean(cfg.anthropicKey),
        branding: branding.map((b) => (b.status === 'fulfilled' ? 'ok' : String(b.reason?.message))),
      });
    }

    // Генерация аватарки через FLUX (только для владельца: ключ = секрет вебхука)
    // Проверка скриншотов (только с секретным ключом): /shot?key=...&id=<site id>
    if (url.pathname === '/shot' && (await keyOk(cfg, url))) {
      if (url.searchParams.get('examples') === 'build') {
        const chat = cfg.adminIds[0];
        const text = await startExampleBuild(env, chat);
        await makeTg(cfg.telegramToken, cfg.telegramRoot).send(chat, text).catch(() => {});
        return new Response(text);
      }
      if (url.searchParams.get('examples') === 'status') return new Response(`${await readyCount(env)}/${EXAMPLES.length}`);
      if (url.searchParams.get('banner')) {
        const img = await renderArt(env, { html: bannerHtml(cfg.botName), width: 1280, height: 640 });
        return img ? new Response(img, { headers: { 'content-type': 'image/jpeg' } }) : new Response('render failed', { status: 500 });
      }
      if (url.searchParams.get('pipe')) {
        const t0 = Date.now();
        const r = await testImagePipeline(env, cfg, url.searchParams.get('pipe'));
        const meta = { ms: Date.now() - t0, technique: r.plan.technique, prompt: r.plan.prompt.slice(0, 300), note: r.note, log: r.log, out: r.usages.reduce((a, u) => a + (u?.output_tokens ?? 0), 0), in: r.usages.reduce((a, u) => a + (u?.input_tokens ?? 0), 0) };
        return new Response(r.image, { headers: { 'content-type': 'image/jpeg', 'x-meta': encodeURIComponent(JSON.stringify(meta)) } });
      }
      if (url.searchParams.get('gen')) {
        const t0 = Date.now();
        const cfg2 = url.searchParams.get('model') ? { ...cfg, rasterModel: url.searchParams.get('model') } : cfg;
        const img = await genRaster(env, cfg2, url.searchParams.get('gen'), url.searchParams.get('aspect') || 'square');
        return new Response(img, { headers: { 'content-type': 'image/jpeg', 'x-ms': String(Date.now() - t0) } });
      }
      if (url.searchParams.get('art')) {
        const html = `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Russo+One&display=swap" rel="stylesheet"><style>html,body{margin:0;width:800px;height:800px;background:radial-gradient(#1e3a8a,#020617);display:grid;place-items:center;font:64px 'Russo One';color:#f59e0b}</style><svg width="300" height="300"><circle cx="150" cy="150" r="120" fill="#f59e0b"/></svg><div>Тест NEXUS</div>`;
        const img = await renderArt(env, { width: 800, height: 800, html });
        return img ? new Response(img, { headers: { 'content-type': 'image/jpeg' } }) : new Response('render failed', { status: 500 });
      }
      const shots = await screenshots(env, `${cfg.publicUrl}/s/${url.searchParams.get('id')}/`);
      const one = shots[url.searchParams.get('m') ? 1 : 0];
      return one ? new Response(one.bytes, { headers: { 'content-type': 'image/jpeg' } }) : new Response('no screenshot (see logs)', { status: 500 });
    }

    if (url.pathname === '/avatar' && (await keyOk(cfg, url))) {
      const prompt =
        url.searchParams.get('prompt') ||
        'app icon logo, glowing electric blue and violet neon lightning bolt inside a futuristic AI core sphere, dark deep space background, sleek, minimal, centered, high detail, 3d render';
      const out = await env.AI.run(cfg.imageModel, { prompt, steps: 8 });
      const bytes = Uint8Array.from(atob(out.image), (c) => c.charCodeAt(0));
      if (url.searchParams.get('apply') === '1') {
        const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
        const form = new FormData();
        form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
        form.append('avatar', new Blob([bytes], { type: 'image/jpeg' }), 'avatar.jpg');
        const r = await fetch(`${cfg.telegramRoot}/bot${cfg.telegramToken}/setMyProfilePhoto`, { method: 'POST', body: form });
        return Response.json(await r.json());
      }
      return new Response(bytes, { headers: { 'content-type': 'image/jpeg' } });
    }

    return new Response(`⚡ ${cfg.botName} работает.`, {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};

/**
 * Durable Object на каждого пользователя: очередь из одной задачи.
 * Задача запускается в alarm() — там можно работать до 15 минут (сборка проекта не обрывается),
 * а второй запрос, пока идёт первый, вежливо отклоняется.
 */
export class UserAgent extends DurableObject {
  async enqueue(job) {
    const busyUntil = (await this.ctx.storage.get('busyUntil')) ?? 0;
    if (busyUntil > Date.now()) return false;
    const stale = await this.ctx.storage.get('job');
    if (stale?.startedAt) await this.interrupted(stale); // прошлую задачу оборвали — вернём попытку
    await this.ctx.storage.put({ job, busyUntil: Date.now() + 16 * 60 * 1000 });
    await this.ctx.storage.setAlarm(Date.now());
    return true;
  }

  async startBroadcast({ text, adminChat }) {
    if (await this.ctx.storage.get('bc')) return false;
    await this.ctx.storage.put('bc', { text, adminChat, cursor: 0, ok: 0, fail: 0 });
    await this.ctx.storage.setAlarm(Date.now());
    return true;
  }

  async alarm() {
    const bc = await this.ctx.storage.get('bc');
    if (bc) {
      const cfg = makeConfig(this.env);
      let next = null;
      try {
        next = await broadcastStep(this.env, makeTg(cfg.telegramToken, cfg.telegramRoot), bc);
      } catch (err) {
        console.error('broadcast error', err);
        next = bc; // повторим этот шаг
      }
      if (next) {
        await this.ctx.storage.put('bc', next);
        await this.ctx.storage.setAlarm(Date.now() + 1000);
      } else await this.ctx.storage.delete('bc');
      return;
    }
    const job = await this.ctx.storage.get('job');
    if (!job) return this.ctx.storage.delete('busyUntil');
    if (job.startedAt) {
      // Задачу уже запускали и её оборвали (деплой, перезапуск) — не повторяем, а возвращаем попытку
      await this.interrupted(job);
      await this.ctx.storage.delete(['job', 'busyUntil']);
      return;
    }
    await this.ctx.storage.put('job', { ...job, startedAt: Date.now() });
    try {
      await runJob(this.env, makeConfig(this.env), job);
    } catch (err) {
      console.error('job error', err);
    } finally {
      await this.ctx.storage.delete(['job', 'busyUntil']);
    }
    // Сборка примеров админом: следующий по очереди
    if (job.buildQueue?.length) {
      const [next, ...rest] = job.buildQueue;
      const ex = EXAMPLES[next];
      await this.enqueue({ userId: job.userId, chatId: job.chatId, kind: ex[1], text: ex[2], example: next, buildQueue: rest, source: null });
    } else if (job.buildQueue) {
      const cfg = makeConfig(this.env);
      await makeTg(cfg.telegramToken, cfg.telegramRoot).send(job.chatId, `✅ Сборка примеров завершена: готово ${await readyCount(this.env)} из ${EXAMPLES.length}.`).catch(() => {});
    }
  }

  async interrupted(job) {
    const cfg = makeConfig(this.env);
    try {
      await refund(this.env, cfg, job.userId, job.kind === 'brief' ? 'chat' : job.kind, job.source);
      await makeTg(cfg.telegramToken, cfg.telegramRoot).send(job.chatId, '⚠️ Задача прервалась из-за обновления сервера. Попытка возвращена — отправьте запрос ещё раз.');
    } catch (e) {
      console.error('interrupted notify', e);
    }
  }
}
