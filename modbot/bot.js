'use strict';
// Бот-модератор для Telegram-группы. Без зависимостей, нужен Node.js 18+.
// Запуск: BOT_TOKEN=123:ABC node modbot/bot.js

const fs = require('fs');
const path = require('path');

const env = process.env;
const num = (name, def) => (env[name] !== undefined && env[name] !== '' && !isNaN(+env[name]) ? +env[name] : def);
const list = (name) => (env[name] || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

const cfg = {
  token: env.BOT_TOKEN || '',
  dataFile: path.join(env.DATA_DIR || __dirname, 'modbot-state.json'),
  logChatId: env.LOG_CHAT_ID || '',           // куда слать отчёты о наказаниях (необязательно)
  trustedMsgs: num('TRUSTED_MSGS', 5),        // столько чистых сообщений — и участник больше не «новичок»
  newcomerHours: num('NEWCOMER_HOURS', 24),   // первые часы после входа участник считается новичком
  floodMax: num('FLOOD_MAX', 6),              // больше стольких сообщений...
  floodWindow: num('FLOOD_WINDOW', 10),       // ...за столько секунд — флуд
  dupMax: num('DUP_MAX', 3),                  // столько одинаковых сообщений за 10 минут — спам
  muteMinutes: num('MUTE_MINUTES', 60),       // мут за второе нарушение
  strikesToBan: num('STRIKES_TO_BAN', 3),     // бан на таком по счёту нарушении
  strikeDays: num('STRIKE_DAYS', 7),          // через сколько дней нарушения сгорают
  noticeSeconds: num('NOTICE_SECONDS', 30),   // через сколько удалять собственные уведомления (0 — не удалять)
  deleteJoins: env.DELETE_JOIN_MESSAGES !== 'false', // убирать «вступил / вышел»
  allowedDomains: list('ALLOWED_DOMAINS'),    // ссылки на эти домены новичкам можно
  stopWords: list('STOP_WORDS'),              // свои запрещённые слова/фразы
};

const API = `https://api.telegram.org/bot${cfg.token}/`;
const ANON_ADMIN_ID = 1087968824; // GroupAnonymousBot

// ---------- распознавание спама ----------

const SPAM_PATTERNS = [
  /зараб[оа]т/,
  /(пассивн|дополнительн|стабильн|ежедневн)[а-яё]*\s+(доход|заработ|прибыл)/,
  /(\$|usd|долл|руб|₽|евро|€)[^\n]{0,30}(в|за)\s+(день|сутки|неделю|час)/,
  /(в|за)\s+(день|сутки|неделю)[^\n]{0,30}(\$|usd|долл|руб|₽|€)/,
  /(пиши|пишите|напиши|напишите|жду|подробности|детали)[^\n]{0,20}(лс|личк|личные|директ)/,
  /удал[её]нн[а-яё]*\s+(работ|заработ|занятост|формат|деятельност)/,
  /(нужн[ыо]|ищу|ищем|требу[а-яё]+|набираю|набираем|набор)[^\n]{0,30}(люд|человек|партн[её]р|сотрудник|ребят)/,
  /(крипт|биткоин|bitcoin|usdt|binance|арбитраж|трейдинг|инвестиц|forex|форекс)/,
  /(казино|casino|слоты|ставки на спорт|букмекер|1xbet|1win|фриспин|бонус за регистрац)/,
  /(интим|голые|нюдс|nudes|порно|porn|onlyfans|знакомства для взрослых)/,
  /(без вложений|от 18 лет|несложн[а-яё]+ работ|свободный график|л[её]гкие деньги|быстрые деньги|работа с телефона)/,
  /(airdrop|giveaway|free\s+(crypto|usdt|btc|nft)|claim\s+(your|now)|earn\s+\$?\d+|make\s+money)/,
];

// Спамеры подменяют кириллицу похожей латиницей («зaрaбoтoк») — приводим обратно.
const HOMOGLYPHS = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', 0: 'о', 3: 'з' };

function clean(text) {
  return text.toLowerCase().replace(/[​-‏⁠﻿­]/g, '').replace(/\s+/g, ' ').trim();
}

function spamHits(text) {
  const raw = clean(text);
  if (!raw) return 0;
  // латиницу и цифры меняем на кириллицу только внутри слов, где кириллица уже есть
  const cyr = raw.replace(/\S+/g, (w) => (/[а-яё]/.test(w) ? w.replace(/[abcehkmoptxy03]/g, (ch) => HOMOGLYPHS[ch]) : w));
  let hits = 0;
  for (const re of SPAM_PATTERNS) if (re.test(raw) || re.test(cyr)) hits++;
  for (const w of cfg.stopWords) if (raw.includes(w) || cyr.includes(w)) hits += 2;
  return hits;
}

function hostOf(url) {
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : 'https://' + url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

// Возвращает ссылки из сообщения (включая скрытые под текстом и упоминания ботов).
function linksOf(msg) {
  const text = msg.text || msg.caption || '';
  const out = [];
  for (const e of msg.entities || msg.caption_entities || []) {
    if (e.type === 'text_link') out.push(e.url);
    else if (e.type === 'url') out.push(text.substr(e.offset, e.length));
    else if (e.type === 'mention' && /bot$/i.test(text.substr(e.offset, e.length))) out.push('t.me/' + text.substr(e.offset + 1, e.length - 1));
  }
  for (const m of text.match(/(https?:\/\/|t\.me\/|telegram\.me\/|wa\.me\/)\S+/gi) || []) out.push(m);
  return out;
}

function hasForbiddenLink(msg) {
  return linksOf(msg).some((url) => {
    const host = hostOf(url);
    return !cfg.allowedDomains.some((d) => host === d || host.endsWith('.' + d));
  });
}

function isNewcomer(user, now) {
  return user.msgs < cfg.trustedMsgs || (user.joined && now - user.joined < cfg.newcomerHours * 3600e3);
}

/**
 * Решает, что делать с сообщением.
 * @returns {null | {action: 'ban' | 'strike', reason: string}}
 */
function detect(msg, user, rt, now, isEdit) {
  const text = msg.text || msg.caption || '';
  const newcomer = isNewcomer(user, now);
  const hits = spamHits(text);
  const link = hasForbiddenLink(msg);

  if (hits >= 1 && link && newcomer) return { action: 'ban', reason: 'реклама со ссылкой' };
  if (hits >= 2) return { action: newcomer ? 'ban' : 'strike', reason: 'спам-рассылка' };
  if (newcomer) {
    if (hits >= 1) return { action: 'strike', reason: 'похоже на рекламу' };
    if (link) return { action: 'strike', reason: 'ссылки от новых участников запрещены' };
    if (msg.forward_origin && msg.forward_origin.type === 'channel') return { action: 'strike', reason: 'пересылка из канала от нового участника' };
    if (msg.story) return { action: 'strike', reason: 'пересылка истории от нового участника' };
  }
  if (isEdit) return null;

  // флуд: альбом из нескольких фото считаем за одно сообщение
  if (!msg.media_group_id || msg.media_group_id !== rt.lastGroup) {
    rt.lastGroup = msg.media_group_id;
    rt.times = rt.times.filter((t) => now - t < cfg.floodWindow * 1000);
    rt.times.push(now);
    if (rt.times.length > cfg.floodMax) {
      rt.times = [];
      return { action: 'strike', reason: 'флуд' };
    }
  }

  // повторы одного и того же текста
  const norm = clean(text);
  if (norm.length >= 15) {
    rt.texts = rt.texts.filter((x) => now - x.t < 600e3);
    rt.texts.push({ t: now, s: norm });
    if (rt.texts.filter((x) => x.s === norm).length >= cfg.dupMax) {
      rt.texts = [];
      return { action: 'strike', reason: 'повтор одинаковых сообщений' };
    }
  }
  return null;
}

// ---------- состояние ----------

let state = { users: {} }; // "chatId:userId" -> { msgs, joined, strikes, strikeAt }
let dirty = false;
const runtime = new Map(); // "chatId:userId" -> { times, texts, lastGroup }
const adminCache = new Map(); // chatId -> { at, ids }

function loadState() {
  try {
    state = JSON.parse(fs.readFileSync(cfg.dataFile, 'utf8'));
    if (!state.users) state.users = {};
  } catch {
    state = { users: {} };
  }
}

function saveState() {
  if (!dirty) return;
  try {
    fs.writeFileSync(cfg.dataFile + '.tmp', JSON.stringify(state));
    fs.renameSync(cfg.dataFile + '.tmp', cfg.dataFile);
    dirty = false;
  } catch (e) {
    console.error('Не удалось сохранить состояние:', e.message);
  }
}

function userRec(chatId, userId) {
  const key = `${chatId}:${userId}`;
  if (!state.users[key]) state.users[key] = { msgs: 0, joined: 0, strikes: 0, strikeAt: 0 };
  return state.users[key];
}

function runtimeRec(chatId, userId) {
  const key = `${chatId}:${userId}`;
  if (!runtime.has(key)) runtime.set(key, { times: [], texts: [], lastGroup: undefined });
  return runtime.get(key);
}

// ---------- Telegram API ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, params = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(((params.timeout || 0) + 20) * 1000),
    });
    const data = await res.json();
    if (data.ok) return data.result;
    if (data.error_code === 429 && attempt < 2) {
      await sleep(((data.parameters && data.parameters.retry_after) || 1) * 1000);
      continue;
    }
    throw Object.assign(new Error(`${method}: ${data.description}`), { code: data.error_code });
  }
}

// То же, но ошибка не роняет обработку: пишем в лог и возвращаем null.
async function tryApi(method, params) {
  try {
    return await api(method, params);
  } catch (e) {
    console.error(e.message);
    return null;
  }
}

async function getAdmins(chatId) {
  const cached = adminCache.get(chatId);
  if (cached && Date.now() - cached.at < 300e3) return cached.ids;
  const admins = await tryApi('getChatAdministrators', { chat_id: chatId });
  if (!admins) return cached ? cached.ids : null;
  const ids = new Set(admins.map((a) => a.user.id));
  adminCache.set(chatId, { at: Date.now(), ids });
  return ids;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function mention(who) {
  if (who.type) return esc(who.title || 'канал'); // отправитель — канал
  const name = [who.first_name, who.last_name].filter(Boolean).join(' ') || who.username || String(who.id);
  return `<a href="tg://user?id=${who.id}">${esc(name)}</a>`;
}

async function notice(chatId, html, threadId) {
  const sent = await tryApi('sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    message_thread_id: threadId,
    disable_notification: true,
  });
  if (sent && cfg.noticeSeconds > 0) {
    const t = setTimeout(() => tryApi('deleteMessage', { chat_id: chatId, message_id: sent.message_id }), cfg.noticeSeconds * 1000);
    if (t.unref) t.unref();
  }
}

function report(chat, who, what, msg) {
  if (!cfg.logChatId) return;
  const text = msg ? (msg.text || msg.caption || '[без текста]').slice(0, 500) : '';
  return tryApi('sendMessage', {
    chat_id: cfg.logChatId,
    parse_mode: 'HTML',
    text: `<b>${esc(chat.title || chat.id)}</b>\n${mention(who)} (<code>${who.id}</code>): ${esc(what)}` + (text ? `\n\n<blockquote>${esc(text)}</blockquote>` : ''),
  });
}

const banUser = (chatId, who) =>
  who.type
    ? tryApi('banChatSenderChat', { chat_id: chatId, sender_chat_id: who.id })
    : tryApi('banChatMember', { chat_id: chatId, user_id: who.id, revoke_messages: true });

const muteUser = (chatId, userId, minutes) =>
  tryApi('restrictChatMember', {
    chat_id: chatId,
    user_id: userId,
    permissions: { can_send_messages: false },
    until_date: Math.floor(Date.now() / 1000) + minutes * 60,
  });

const unmuteUser = (chatId, userId) =>
  tryApi('restrictChatMember', {
    chat_id: chatId,
    user_id: userId,
    permissions: {
      can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true,
      can_send_videos: true, can_send_video_notes: true, can_send_voice_notes: true, can_send_polls: true,
      can_send_other_messages: true, can_add_web_page_previews: true, can_invite_users: true,
    },
  });

// ---------- наказания ----------

function addStrike(user, now) {
  if (now - user.strikeAt > cfg.strikeDays * 86400e3) user.strikes = 0;
  user.strikes++;
  user.strikeAt = now;
  dirty = true;
  return user.strikes;
}

async function punish(msg, who, user, verdict) {
  const chatId = msg.chat.id;
  const thread = msg.is_topic_message ? msg.message_thread_id : undefined;
  await tryApi('deleteMessage', { chat_id: chatId, message_id: msg.message_id });

  const strikes = verdict.action === 'ban' ? cfg.strikesToBan : addStrike(user, Date.now());
  if (strikes >= cfg.strikesToBan || (who.type && strikes >= 2)) {
    // каналу мут выдать нельзя, поэтому бан уже на втором нарушении
    const ok = await banUser(chatId, who);
    user.strikes = 0;
    dirty = true;
    if (ok) await notice(chatId, `🚫 ${mention(who)} забанен: ${esc(verdict.reason)}.`, thread);
    await report(msg.chat, who, `бан${ok ? '' : ' НЕ УДАЛСЯ'} — ${verdict.reason}`, msg);
  } else if (strikes === cfg.strikesToBan - 1 && !who.type) {
    const ok = await muteUser(chatId, who.id, cfg.muteMinutes);
    if (ok) await notice(chatId, `🔇 ${mention(who)}, мут на ${cfg.muteMinutes} мин: ${esc(verdict.reason)}. Следующее нарушение — бан.`, thread);
    await report(msg.chat, who, `мут${ok ? '' : ' НЕ УДАЛСЯ'} — ${verdict.reason}`, msg);
  } else {
    await notice(chatId, `⚠️ ${mention(who)}, сообщение удалено: ${esc(verdict.reason)}. Предупреждение ${strikes}/${cfg.strikesToBan}.`, thread);
    await report(msg.chat, who, `предупреждение ${strikes}/${cfg.strikesToBan} — ${verdict.reason}`, msg);
  }
}

// ---------- команды админов ----------

const HELP = [
  '<b>Команды для админов</b> (ответом на сообщение нарушителя):',
  '/ban — удалить сообщение и забанить',
  '/mute 30 — мут на 30 минут (по умолчанию ' + cfg.muteMinutes + ')',
  '/unmute — снять мут',
  '/warn — удалить сообщение и выдать предупреждение',
  '/unban 123456 — разбанить по ID (или ответом)',
].join('\n');

let me = { id: 0, username: '' };

async function handleCommand(msg) {
  const [head, ...args] = msg.text.trim().split(/\s+/);
  const [cmd, botName] = head.slice(1).toLowerCase().split('@');
  if (botName && botName !== me.username.toLowerCase()) return false;
  if (!['ban', 'unban', 'mute', 'unmute', 'warn', 'help'].includes(cmd)) return false;

  const chatId = msg.chat.id;
  const thread = msg.is_topic_message ? msg.message_thread_id : undefined;
  const admins = await getAdmins(chatId);
  const fromAdmin = (msg.sender_chat && msg.sender_chat.id === chatId) || (admins && admins.has(msg.from.id));
  if (!fromAdmin) return false; // обычное сообщение — пусть проходит общую проверку

  tryApi('deleteMessage', { chat_id: chatId, message_id: msg.message_id });
  if (cmd === 'help') return notice(chatId, HELP, thread), true;

  const reply = msg.reply_to_message && !msg.reply_to_message.forum_topic_created ? msg.reply_to_message : null;
  let who = null;
  if (reply) who = reply.sender_chat && reply.sender_chat.id !== chatId && !reply.is_automatic_forward ? reply.sender_chat : reply.from;
  else if (/^\d+$/.test(args[0] || '')) who = { id: +args.shift() };
  if (!who) return notice(chatId, 'Ответьте командой на сообщение нарушителя (или укажите его ID).', thread), true;
  if (who.id === me.id || (admins && admins.has(who.id))) return notice(chatId, 'Админов и себя не трогаю.', thread), true;

  const user = userRec(chatId, who.id);
  const del = () => reply && tryApi('deleteMessage', { chat_id: chatId, message_id: reply.message_id });
  let ok;
  let done;
  if (cmd === 'ban') {
    await del();
    ok = await banUser(chatId, who);
    done = '🚫 забанен';
  } else if (cmd === 'unban') {
    ok = who.type
      ? await tryApi('unbanChatSenderChat', { chat_id: chatId, sender_chat_id: who.id })
      : await tryApi('unbanChatMember', { chat_id: chatId, user_id: who.id, only_if_banned: true });
    user.strikes = 0;
    dirty = true;
    done = '✅ разбанен';
  } else if (cmd === 'mute') {
    const minutes = Math.max(1, parseInt(args[0], 10) || cfg.muteMinutes);
    ok = !who.type && (await muteUser(chatId, who.id, minutes));
    done = `🔇 мут на ${minutes} мин`;
  } else if (cmd === 'unmute') {
    ok = !who.type && (await unmuteUser(chatId, who.id));
    user.strikes = 0;
    dirty = true;
    done = '🔊 мут снят';
  } else {
    await del();
    ok = true;
    done = `⚠️ предупреждение ${addStrike(user, Date.now())}/${cfg.strikesToBan}`;
  }
  const name = who.first_name || who.type ? mention(who) : `<code>${who.id}</code>`;
  await notice(chatId, ok ? `${name}: ${done}.` : 'Не получилось — проверьте, что у бота есть права админа.', thread);
  if (ok) await report(msg.chat, who, `${done} (вручную)`, cmd === 'ban' || cmd === 'warn' ? reply : null);
  return true;
}

// ---------- обработка обновлений ----------

async function handleMessage(msg, isEdit) {
  const chat = msg.chat;
  if (chat.type === 'private') {
    if (!isEdit) await tryApi('sendMessage', { chat_id: chat.id, parse_mode: 'HTML', text: 'Я модератор групп. Добавьте меня в группу и дайте права админа: «Удаление сообщений» и «Блокировка участников».\n\n' + HELP });
    return;
  }
  if (chat.type !== 'group' && chat.type !== 'supergroup') return;
  const now = Date.now();

  // служебные сообщения о входе / выходе
  if (msg.new_chat_members || msg.left_chat_member) {
    for (const m of msg.new_chat_members || []) {
      const u = userRec(chat.id, m.id);
      u.joined = now;
      u.msgs = 0;
      dirty = true;
    }
    if (cfg.deleteJoins) await tryApi('deleteMessage', { chat_id: chat.id, message_id: msg.message_id });
    return;
  }

  if (msg.is_automatic_forward) return; // пост из привязанного канала
  if (msg.sender_chat && msg.sender_chat.id === chat.id) {
    // анонимный админ
    if (!isEdit && msg.text && msg.text.startsWith('/')) await handleCommand(msg);
    return;
  }
  if (!msg.from) return;

  if (!isEdit && msg.text && msg.text.startsWith('/') && (await handleCommand(msg))) return;

  // пишет от имени канала или от себя
  const who = msg.sender_chat || msg.from;
  if (who.id === ANON_ADMIN_ID) return;
  const admins = await getAdmins(chat.id);
  if (!admins) return; // не смогли узнать админов — лучше никого не трогать
  if (!msg.sender_chat && admins.has(who.id)) return;

  const user = userRec(chat.id, who.id);
  const verdict = detect(msg, user, runtimeRec(chat.id, who.id), now, isEdit);
  if (verdict) return punish(msg, who, user, verdict);
  if (!isEdit) {
    user.msgs++;
    dirty = true;
  }
}

async function main() {
  if (!cfg.token) {
    console.error('Не задан BOT_TOKEN. Получите токен у @BotFather и запустите: BOT_TOKEN=... node modbot/bot.js');
    process.exit(1);
  }
  loadState();
  me = await api('getMe');
  console.log(`Бот @${me.username} запущен`);

  setInterval(saveState, 30e3).unref();
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => (saveState(), process.exit(0)));

  let offset = 0;
  for (;;) {
    let updates;
    try {
      updates = await api('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'edited_message'] });
    } catch (e) {
      console.error('getUpdates:', e.message);
      if (e.code === 401 || e.code === 409) process.exit(1); // неверный токен или запущена вторая копия
      await sleep(3000);
      continue;
    }
    for (const u of updates) {
      offset = u.update_id + 1;
      try {
        if (u.message) await handleMessage(u.message, false);
        else if (u.edited_message) await handleMessage(u.edited_message, true);
      } catch (e) {
        console.error('Ошибка обработки сообщения:', e);
      }
    }
  }
}

if (require.main === module) main().catch((e) => (console.error(e.message), process.exit(1)));

module.exports = { cfg, detect, spamHits, linksOf, handleMessage, _reset: () => { state = { users: {} }; runtime.clear(); adminCache.clear(); } };
