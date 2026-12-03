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
  enabled: true,                              // общий выключатель автомодерации
  checkAds: true,                             // рекламные фразы
  checkLinks: true,                           // ссылки от новичков
  checkForwards: true,                        // пересылки из каналов и историй от новичков
  checkFlood: true,                           // флуд
  checkDups: true,                            // повторы
  notices: true,                              // писать в чат, за что наказан участник
  chatCommands: false,                        // команды админов в чате (/ban, /mute...); по умолчанию бот в чате команд не принимает
  adminPassword: env.ADMIN_PASSWORD || '',    // пароль веб-админки (без него админка выключена)
  port: num('PORT', 3000),                    // порт веб-админки
};
const defaults = { ...cfg };

// Что можно менять из админки: 'bool', 'list', 'str' или [мин, макс] для целых чисел.
const SETTINGS = {
  enabled: 'bool', notices: 'bool', chatCommands: 'bool', checkAds: 'bool', checkLinks: 'bool', checkForwards: 'bool', checkFlood: 'bool', checkDups: 'bool', deleteJoins: 'bool',
  trustedMsgs: [0, 1000], newcomerHours: [0, 720], floodMax: [1, 100], floodWindow: [1, 600], dupMax: [2, 50],
  muteMinutes: [1, 525600], strikesToBan: [1, 20], strikeDays: [1, 365], noticeSeconds: [0, 3600],
  allowedDomains: 'list', stopWords: 'list', logChatId: 'str',
};

const API = `https://api.telegram.org/bot${cfg.token}/`;
const ANON_ADMIN_ID = 1087968824; // GroupAnonymousBot

// ---------- распознавание спама ----------

// Признаки рекламы с весами. Одного слабого признака мало: «напишите в личку» или «ищу человека»
// встречаются и в обычном разговоре. Реклама набирает баллы сразу по нескольким строкам.
const SPAM_SIGNALS = [
  // --- сильные (2): в обычном чате почти не встречаются ---
  [2, /зараб[оа]т|заробіт|подработ|підробіт/],
  [2, /(пассивн|дополнительн|стабильн|ежедневн|додатков|пасивн|стабільн)[а-яёіїєґ]*\s+(источник[а-яё]*\s+)?(доход|заработ|прибыл|дохід|джерел)/],
  [2, /источник[а-яё]*\s+доход|джерело\s+доход/],
  [2, /(\$|💲|💵|usd|долл|руб|₽|евро|€|грн|₴)[^\n]{0,30}(в|за)\s+(день|сутки|неделю|час|тиждень|добу)/],
  [2, /(в|за)\s+(день|сутки|неделю|тиждень|добу)[^\n]{0,30}(\$|💲|💵|usd|долл|руб|₽|€)/],
  [2, /удал[её]нн[а-яё]*\s+(работ|заработ|занятост|формат|деятельност)|удал[её]нк|віддален[а-яіїє]*\s+робот/],
  [2, /(приглашаем|приглашаю)\s+к\s+сотрудничеств|возможность\s+сотрудничеств|запрошу[єю][а-яіїє]*\s+до\s+співпрац/],
  [2, /(обращайтесь|обращаться|пишите|напишите|писать|звертайтес[ья]|пишіть)[^\n]{0,30}(менеджер|куратор|наставник)/],
  [2, /(работа[а-яё]*|работу)\s+с\s+отзыв|отзыв[а-яё]*\s+о\s+(товар|косметик|бель)/],
  [2, /реальн[а-яё]*\s+деньги|вывел[аи]?[^\n]{0,25}деньги|деньги[^\n]{0,25}вывел/],
  [2, /всему\s+науч|обучени[ея]\s+бесплатн|обучим\s+с\s+нуля|навчимо/],
  [2, /без\s+вложений|л[её]гкие\s+деньги|быстрые\s+деньги|работа\s+с\s+телефона|несложн[а-яё]+\s+работ|без\s+вкладень/],
  [2, /крипт|биткоин|bitcoin|usdt|binance|арбитраж|трейдинг|инвестиц|forex|форекс/],
  [2, /t\.me\/m\//], // ссылка «написать мне» — так раздают контакт рекламщики
  [2, /airdrop|giveaway|free\s+(crypto|usdt|btc|nft)|claim\s+(your|now)|earn\s+\$?\d+|make\s+money/],
  // --- однозначные (3) ---
  [3, /казино|casino|слоты|ставки\s+на\s+спорт|букмекер|1xbet|1win|фриспин|бонус\s+за\s+регистрац/],
  [3, /интим|голые|нюдс|nudes|порно|porn|onlyfans|знакомства\s+для\s+взрослых/],
  // --- слабые (1): сами по себе ничего не значат ---
  [1, /(пиши|пишите|напиши|напишите|жду|подробности|детали|пишіть)[^\n]{0,20}(лс|личк|личные|директ|особист)/],
  [1, /(нужн[ыо]|ищу|ищем|требу[а-яё]+|набираю|набираем|набор|шукаю|шукаємо)[^\n]{0,30}(люд|человек|партн[её]р|сотрудник|ребят)/],
  [1, /(гибкий|свободный|гнучкий|вільний)\s+(график|графік)/],
  [1, /онлайн[- ]формат|работа\s+онлайн|работа\s+на\s+дому|работа\s+из\s+дома|робота\s+онлайн/],
  [1, /попробовать\s+себя|новом\s+направлении/],
  [1, /поддержка\s+(менеджера|на\s+связи|куратора)/],
  [1, /условия\s+(сотрудничества|понятные)|понятные\s+условия/],
  [1, /подробност|подробн[а-яё]+\s+информаци|расскаж[а-яё]+\s+вс[её]/],
  [1, /от\s+18\s+лет|18\+/],
  [1, /сотрудничал[аи]?\s+с/],
];
// Для текста «Р А Б О Т А»: пробелы убраны, поэтому между словами в шаблонах их может не быть.
const TIGHT_SIGNALS = SPAM_SIGNALS.map(([w, re]) => [w, new RegExp(re.source.replace(/\\s\+/g, '\\s*'))]);

const SCORE_AD = 4;      // столько баллов — точно реклама: новичку бан, остальным нарушение
const SCORE_SUSPECT = 3; // столько — у новичка сообщение удаляется

// Спамеры подменяют кириллицу похожей латиницей («зaрaбoтoк») — приводим обратно.
const HOMOGLYPHS = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', 0: 'о', 3: 'з' };
const fixGlyphs = (text) => text.replace(/\S+/g, (w) => (/[а-яёіїєґ]/.test(w) ? w.replace(/[abcehkmoptxy03]/g, (ch) => HOMOGLYPHS[ch]) : w));

function clean(text) {
  return text.toLowerCase().replace(/[​-‏⁠﻿­]/g, '').replace(/\s+/g, ' ').trim();
}

/** Сколько «рекламных» баллов набирает текст. */
function spamScore(text) {
  const raw = clean(text);
  if (!raw) return 0;
  const cyr = fixGlyphs(raw);
  let score = 0;
  if (cfg.checkAds) {
    // буквы через пробел: «Р А Б О Т А   О Т  1 0 0 0 $»
    const tokens = raw.split(' ');
    const singles = tokens.filter((t) => /^[a-zа-яёіїєґ0-9]$/.test(t)).length;
    const spaced = singles >= 6 && singles >= tokens.length * 0.4;
    const tight = spaced ? raw.replace(/ /g, '') : '';
    if (spaced) score++;
    SPAM_SIGNALS.forEach(([weight, re], i) => {
      if (re.test(raw) || re.test(cyr) || (spaced && (TIGHT_SIGNALS[i][1].test(tight) || TIGHT_SIGNALS[i][1].test(fixGlyphs(tight))))) score += weight;
    });
  }
  for (const w of cfg.stopWords) if (raw.includes(w) || cyr.includes(w)) score += SCORE_AD;
  return score;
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
  const entities = msg.entities || msg.caption_entities || [];
  const newcomer = isNewcomer(user, now);
  const link = hasForbiddenLink(msg);

  let score = spamScore(text);
  // объявление, набранное премиум-эмодзи вместо букв: прочитать нельзя, но выглядит так только реклама
  if (cfg.checkAds && entities.filter((e) => e.type === 'custom_emoji').length >= 8) score += 1;
  // контакт (ссылка или @упоминание) усиливает подозрение, но сам по себе ничего не значит
  if (score > 0 && (link || entities.some((e) => e.type === 'mention' || e.type === 'text_link' || e.type === 'url'))) score += 1;

  if (score >= SCORE_AD) return { action: newcomer ? 'ban' : 'strike', reason: 'реклама' };
  if (newcomer) {
    if (score >= SCORE_SUSPECT) return { action: 'strike', reason: 'похоже на рекламу' };
    if (link && cfg.checkLinks) return { action: 'strike', reason: 'ссылки от новых участников запрещены' };
    if (cfg.checkForwards && msg.forward_origin && msg.forward_origin.type === 'channel') return { action: 'strike', reason: 'пересылка из канала от нового участника' };
    if (cfg.checkForwards && msg.story) return { action: 'strike', reason: 'пересылка истории от нового участника' };
  }
  if (isEdit) return null;

  // флуд: альбом из нескольких фото считаем за одно сообщение
  if (cfg.checkFlood && (!msg.media_group_id || msg.media_group_id !== rt.lastGroup)) {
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
  if (cfg.checkDups && norm.length >= 15) {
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

const emptyState = () => ({ users: {}, chats: {}, log: [], stats: {}, settings: {} });
// users: "chatId:userId" -> { msgs, joined, strikes, strikeAt, name, isChat, banned, mutedUntil }
// chats: chatId -> { title, seen, paused };  log: последние события;  stats: "ГГГГ-ММ-ДД" -> счётчики
let state = emptyState();
let dirty = false;
const runtime = new Map(); // "chatId:userId" -> { times, texts, lastGroup }
const adminCache = new Map(); // chatId -> { at, ids }

function loadState() {
  try {
    state = { ...emptyState(), ...JSON.parse(fs.readFileSync(cfg.dataFile, 'utf8')) };
  } catch {
    state = emptyState();
  }
  const saved = state.settings;
  state.settings = {};
  applySettings(saved); // настройки из админки важнее переменных окружения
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

/** Проверяет и применяет настройки из админки. Возвращает текст ошибки или null. */
function applySettings(input) {
  const next = {};
  for (const [key, value] of Object.entries(input || {})) {
    const rule = SETTINGS[key];
    if (!rule) continue;
    if (rule === 'bool') {
      if (typeof value !== 'boolean') return `${key}: нужно true или false`;
      next[key] = value;
    } else if (rule === 'list') {
      if (!Array.isArray(value) || value.length > 300 || value.some((x) => typeof x !== 'string' || x.length > 100)) return `${key}: слишком длинный или неверный список`;
      const items = value.map((x) => x.trim().toLowerCase()).filter(Boolean);
      next[key] = [...new Set(key === 'allowedDomains' ? items.map(hostOf).filter(Boolean) : items)];
    } else if (rule === 'str') {
      const str = String(value).trim();
      if (!/^(-?\d{1,20}|@\w{4,32})?$/.test(str)) return `${key}: нужен числовой ID чата или @username`;
      next[key] = str;
    } else {
      if (!Number.isInteger(value) || value < rule[0] || value > rule[1]) return `${key}: нужно целое число от ${rule[0]} до ${rule[1]}`;
      next[key] = value;
    }
  }
  Object.assign(cfg, next);
  Object.assign(state.settings, next);
  dirty = true;
  return null;
}

function resetSettings() {
  for (const key of Object.keys(SETTINGS)) cfg[key] = defaults[key];
  state.settings = {};
  dirty = true;
}

const dayKey = (t) => new Date(t).toISOString().slice(0, 10);

function bump(counter) {
  const today = dayKey(Date.now());
  if (!state.stats[today]) {
    state.stats[today] = {};
    const oldest = dayKey(Date.now() - 30 * 86400e3);
    for (const day of Object.keys(state.stats)) if (day < oldest) delete state.stats[day];
  }
  state.stats[today][counter] = (state.stats[today][counter] || 0) + 1;
  dirty = true;
}

function displayName(who) {
  if (who.type) return who.title || 'канал';
  return [who.first_name, who.last_name].filter(Boolean).join(' ') || who.username || String(who.id);
}

function logEvent(chatId, who, action, reason, msg, by) {
  state.log.push({
    t: Date.now(), chatId, userId: who.id, name: displayName(who), action, reason: reason || '', by: by || 'auto',
    text: msg ? (msg.text || msg.caption || '').slice(0, 300) : '',
  });
  if (state.log.length > 500) state.log.splice(0, state.log.length - 500);
  bump(action);
}

function touchChat(chat, now) {
  const c = state.chats[chat.id] || (state.chats[chat.id] = { title: '', seen: 0, paused: false });
  if (c.title !== chat.title || now - c.seen > 60e3) {
    c.title = chat.title || String(chat.id);
    c.seen = now;
    dirty = true;
  }
  return c;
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
  if (who.type) return esc(displayName(who)); // отправитель — канал
  return `<a href="tg://user?id=${who.id}">${esc(displayName(who))}</a>`;
}

async function notice(chatId, html, threadId, force) {
  if (!cfg.notices && !force) return;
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
  bump('deleted');

  const strikes = verdict.action === 'ban' ? cfg.strikesToBan : addStrike(user, Date.now());
  if (strikes >= cfg.strikesToBan || (who.type && strikes >= 2)) {
    // каналу мут выдать нельзя, поэтому бан уже на втором нарушении
    const ok = await banUser(chatId, who);
    user.strikes = 0;
    if (ok) user.banned = true;
    logEvent(chatId, who, ok ? 'ban' : 'error', ok ? verdict.reason : `бан не удался — ${verdict.reason}`, msg);
    if (ok) await notice(chatId, `🚫 ${mention(who)} забанен: ${esc(verdict.reason)}.`, thread);
    await report(msg.chat, who, `бан${ok ? '' : ' НЕ УДАЛСЯ'} — ${verdict.reason}`, msg);
  } else if (strikes === cfg.strikesToBan - 1 && !who.type) {
    const ok = await muteUser(chatId, who.id, cfg.muteMinutes);
    if (ok) user.mutedUntil = Date.now() + cfg.muteMinutes * 60e3;
    logEvent(chatId, who, ok ? 'mute' : 'error', ok ? verdict.reason : `мут не удался — ${verdict.reason}`, msg);
    if (ok) await notice(chatId, `🔇 ${mention(who)}, мут на ${cfg.muteMinutes} мин: ${esc(verdict.reason)}. Следующее нарушение — бан.`, thread);
    await report(msg.chat, who, `мут${ok ? '' : ' НЕ УДАЛСЯ'} — ${verdict.reason}`, msg);
  } else {
    logEvent(chatId, who, 'warn', verdict.reason, msg);
    await notice(chatId, `⚠️ ${mention(who)}, сообщение удалено: ${esc(verdict.reason)}. Предупреждение ${strikes}/${cfg.strikesToBan}.`, thread);
    await report(msg.chat, who, `предупреждение ${strikes}/${cfg.strikesToBan} — ${verdict.reason}`, msg);
  }
}

// ---------- ручные действия (команды в чате и кнопки в админке) ----------

/**
 * @param {'ban'|'unban'|'mute'|'unmute'|'warn'|'reset'} action
 * @returns {Promise<{ok: boolean, done?: string, error?: string}>}
 */
async function moderate(chatId, who, action, opts = {}) {
  const user = userRec(chatId, who.id);
  let done;
  try {
    if (action === 'ban') {
      await (who.type
        ? api('banChatSenderChat', { chat_id: chatId, sender_chat_id: who.id })
        : api('banChatMember', { chat_id: chatId, user_id: who.id, revoke_messages: true }));
      user.banned = true;
      user.strikes = 0;
      done = '🚫 забанен';
    } else if (action === 'unban') {
      await (who.type
        ? api('unbanChatSenderChat', { chat_id: chatId, sender_chat_id: who.id })
        : api('unbanChatMember', { chat_id: chatId, user_id: who.id, only_if_banned: true }));
      user.banned = false;
      user.strikes = 0;
      done = '✅ разбанен';
    } else if (action === 'mute' || action === 'unmute') {
      if (who.type) return { ok: false, error: 'Каналу нельзя выдать мут — только бан.' };
      if (action === 'mute') {
        const minutes = Math.min(525600, Math.max(1, Math.floor(opts.minutes) || cfg.muteMinutes));
        if (!(await muteUser(chatId, who.id, minutes))) return { ok: false, error: 'Telegram отклонил мут — проверьте права бота.' };
        user.mutedUntil = Date.now() + minutes * 60e3;
        done = `🔇 мут на ${minutes} мин`;
      } else {
        if (!(await unmuteUser(chatId, who.id))) return { ok: false, error: 'Telegram отклонил снятие мута — проверьте права бота.' };
        user.mutedUntil = 0;
        user.strikes = 0;
        done = '🔊 мут снят';
      }
    } else if (action === 'warn') {
      done = `⚠️ предупреждение ${addStrike(user, Date.now())}/${cfg.strikesToBan}`;
    } else if (action === 'reset') {
      user.strikes = 0;
      done = 'нарушения сброшены';
    } else {
      return { ok: false, error: 'Неизвестное действие' };
    }
  } catch (e) {
    console.error(e.message);
    return { ok: false, error: e.message };
  }
  dirty = true;
  logEvent(chatId, who, action, opts.reason || '', opts.msg, opts.by);
  return { ok: true, done };
}

// ---------- команды админов ----------

const help = () => [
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
  if (cmd === 'help') return notice(chatId, help(), thread, true), true;

  const reply = msg.reply_to_message && !msg.reply_to_message.forum_topic_created ? msg.reply_to_message : null;
  let who = null;
  if (reply) who = reply.sender_chat && reply.sender_chat.id !== chatId && !reply.is_automatic_forward ? reply.sender_chat : reply.from;
  else if (/^\d+$/.test(args[0] || '')) who = { id: +args.shift() };
  if (!who) return notice(chatId, 'Ответьте командой на сообщение нарушителя (или укажите его ID).', thread, true), true;
  if (who.id === me.id || (admins && admins.has(who.id))) return notice(chatId, 'Админов и себя не трогаю.', thread, true), true;

  const minutes = Math.max(1, parseInt(args[0], 10) || cfg.muteMinutes);
  if ((cmd === 'ban' || cmd === 'warn') && reply) await tryApi('deleteMessage', { chat_id: chatId, message_id: reply.message_id });
  const res = await moderate(chatId, who, cmd, { minutes, by: 'admin', msg: cmd === 'ban' || cmd === 'warn' ? reply : null });
  const name = who.first_name || who.type ? mention(who) : `<code>${who.id}</code>`;
  await notice(chatId, res.ok ? `${name}: ${res.done}.` : 'Не получилось — проверьте, что у бота есть права админа.', thread, true);
  if (res.ok) await report(msg.chat, who, `${res.done} (вручную)`, cmd === 'ban' || cmd === 'warn' ? reply : null);
  return true;
}

// ---------- обработка обновлений ----------

async function handleMessage(msg, isEdit) {
  const chat = msg.chat;
  if (chat.type === 'private') {
    if (!isEdit) await tryApi('sendMessage', { chat_id: chat.id, parse_mode: 'HTML', text: 'Я модератор групп. Добавьте меня в группу и дайте права админа: «Удаление сообщений» и «Блокировка участников».\n\nВ группе я работаю молча: без команд и кнопок.' + (cfg.chatCommands ? '\n\n' + help() : '') });
    return;
  }
  if (chat.type !== 'group' && chat.type !== 'supergroup') return;
  const now = Date.now();
  const chatRec = touchChat(chat, now);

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
    if (cfg.chatCommands && !isEdit && msg.text && msg.text.startsWith('/')) await handleCommand(msg);
    return;
  }
  if (!msg.from) return;

  if (cfg.chatCommands && !isEdit && msg.text && msg.text.startsWith('/') && (await handleCommand(msg))) return;

  // пишет от имени канала или от себя
  const who = msg.sender_chat || msg.from;
  if (who.id === ANON_ADMIN_ID) return;
  const admins = await getAdmins(chat.id);
  if (!admins) return; // не смогли узнать админов — лучше никого не трогать
  if (!msg.sender_chat && admins.has(who.id)) return;

  const user = userRec(chat.id, who.id);
  user.name = displayName(who);
  if (who.type) user.isChat = true;
  if (!isEdit) bump('msgs');
  const active = cfg.enabled && !chatRec.paused;
  const verdict = active ? detect(msg, user, runtimeRec(chat.id, who.id), now, isEdit) : null;
  if (verdict) return punish(msg, who, user, verdict);
  if (!isEdit) {
    user.msgs++;
    dirty = true;
  }
}

// ---------- данные и действия для веб-админки ----------

function panelSnapshot() {
  const now = Date.now();
  const users = [];
  for (const [key, u] of Object.entries(state.users)) {
    const strikes = now - u.strikeAt > cfg.strikeDays * 86400e3 ? 0 : u.strikes;
    const muted = u.mutedUntil > now;
    if (!strikes && !u.banned && !muted) continue;
    const [chatId, userId] = key.split(':');
    users.push({ chatId, userId, name: u.name || userId, isChat: !!u.isChat, strikes, banned: !!u.banned, mutedUntil: muted ? u.mutedUntil : 0, strikeAt: u.strikeAt });
  }
  const settings = {};
  for (const key of Object.keys(SETTINGS)) settings[key] = cfg[key];
  return {
    bot: me.username,
    settings,
    limits: SETTINGS,
    chats: Object.entries(state.chats).map(([id, c]) => ({ id, ...c })),
    users,
    log: state.log.slice(-300).reverse(),
    stats: state.stats,
    now,
  };
}

async function panelAction(body) {
  const chatId = String(body.chatId || '');
  const userId = String(body.userId || '');
  if (!state.chats[chatId]) return { ok: false, error: 'Неизвестный чат' };
  if (!/^-?\d{1,20}$/.test(userId)) return { ok: false, error: 'ID участника — это число' };
  if (+userId === me.id) return { ok: false, error: 'Себя не трогаю.' };
  const known = state.users[`${chatId}:${userId}`] || {};
  const who = known.isChat || userId.startsWith('-') ? { id: +userId, type: 'channel', title: known.name } : { id: +userId, first_name: known.name };
  return moderate(+chatId, who, body.action, { minutes: body.minutes, by: 'panel' });
}

function panelSetChat(body) {
  const c = state.chats[String(body.chatId || '')];
  if (!c || typeof body.paused !== 'boolean') return { ok: false, error: 'Неизвестный чат' };
  c.paused = body.paused;
  dirty = true;
  return { ok: true };
}

const panel = {
  snapshot: panelSnapshot,
  action: panelAction,
  setChat: panelSetChat,
  setSettings: (input) => { const error = applySettings(input); saveState(); return error; },
  resetSettings: () => { resetSettings(); saveState(); },
};

async function main() {
  if (!cfg.token) {
    console.error('Не задан BOT_TOKEN. Получите токен у @BotFather и запустите: BOT_TOKEN=... node modbot/bot.js');
    process.exit(1);
  }
  loadState();
  me = await api('getMe');
  console.log(`Бот @${me.username} запущен`);

  if (cfg.adminPassword.length >= 8) {
    require('./admin.js').startAdmin(panel, cfg.adminPassword, cfg.port);
  } else {
    console.log(cfg.adminPassword ? 'Веб-админка выключена: ADMIN_PASSWORD короче 8 символов.' : 'Веб-админка выключена: задайте ADMIN_PASSWORD, чтобы включить.');
  }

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

module.exports = {
  cfg, detect, spamScore, linksOf, handleMessage, panel,
  _reset: () => { state = emptyState(); Object.assign(cfg, defaults); runtime.clear(); adminCache.clear(); },
};
