// Pixel Kryvyi Rih (Cloudflare Worker + D1): serves the game from public/ (bundled into
// static.gen.js by tools/build-static.mjs), the map files from D1 (/map/*), the /api/* endpoints
// and the hourly economy cron. Map data © OpenStreetMap contributors (ODbL).
import STATIC from './static.gen.js';
import { savePois, encounters, MEET_TEXT } from './meet.js';
import { postPos, postOuting, getPresence, carOf, adminCar, arrivalsCron, ensurePresence } from './presence.js'; // players walking their own character (public/kr/control.js)
import { kyivOffset } from '../public/kr/schedule.js';
import { homeRoute } from './home.js';
import { shopRoute } from './shop.js';
import { questRoute } from './quest.js'; // daily tasks paid in hryvnias
import { flatRoute, salary } from './flat.js';
import { visitRoute } from './visit.js'; // going to see another player at home
import { lifeRoute, lifeCallback, lifeCron, ensureLife } from './chat.js'; // chat, hangouts, needs
import { lookJson } from './avatar.js';
import { admRoute, convoyState, isAdminUser } from './admin.js'; // the admin panel (public/admin.html)

const JOBS = {
  townhall: { title: 'Работник горсовета', salary: 15, unlock: 0 },
  shop: { title: 'Продавец', salary: 10, unlock: 0 },
  barn: { title: 'Шахтёр', salary: 16, unlock: 0 },
  factory: { title: 'Металлург', salary: 14, unlock: 0 },
  cafe: { title: 'Бариста', salary: 10, unlock: 5 },
  market: { title: 'Торговец на рынке', salary: 10, unlock: 5 },
  tram: { title: 'Водитель трамвая', salary: 12, unlock: 10 },
  bank: { title: 'Банкир', salary: 18, unlock: 15 },
  gas: { title: 'Заправщик', salary: 9, unlock: 25 },
  station: { title: 'Железнодорожник', salary: 12, unlock: 40 },
};
// coins needed to move from level N to N+1
const UPGRADE_COST = { 1: 60, 2: 200, 3: 500, 4: 1200, 5: 3000 };
const USERNAME = /^[a-z0-9._]{1,30}$/;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...headers },
});

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function pickJob(username, plot, population) {
  const keys = Object.entries(JOBS).filter(([, j]) => j.unlock <= population).map(([k]) => k);
  return keys[hash(username) % keys.length];
}

function authorized(request, env) {
  const h = request.headers.get('authorization') || '';
  return env.SYNC_TOKEN && h === 'Bearer ' + env.SYNC_TOKEN;
}

async function getMeta(db, key) {
  const r = await db.prepare('SELECT value FROM meta WHERE key = ?').bind(key).first();
  return r ? r.value : 0;
}

async function addEvents(db, texts) {
  if (!texts.length) return;
  const now = Date.now();
  await db.batch(texts.map((t, i) => db.prepare('INSERT INTO events (ts, text) VALUES (?, ?)').bind(now + i, t)));
}

// ---------------------------------------------------------------- handlers
async function state(env) {
  const db = env.DB;
  const [rows, budget, events, players] = await Promise.all([
    db.prepare('SELECT username, plot, level, job, coins, joined_at, active FROM residents ORDER BY plot').all(),
    getMeta(db, 'budget'),
    db.prepare('SELECT ts, text FROM events ORDER BY id DESC LIMIT 20').all(),
    db.prepare('SELECT name, look, home, joined_at, pois FROM players WHERE active = 1 AND home IS NOT NULL ORDER BY joined_at').all().catch(() => ({ results: [] })),
  ]);
  const residents = rows.results.map(r => ({ u: r.username, p: r.plot, l: r.level, j: r.job, c: r.coins, t: r.joined_at, a: r.active }));
  return {
    pop: residents.filter(r => r.a).length,
    budget,
    residents,
    players: players.results.map(r => ({ n: r.name, look: JSON.parse(r.look), h: JSON.parse(r.home), t: r.joined_at, ...(r.pois ? { p: JSON.parse(r.pois) } : {}) })),
    events: events.results.map(e => [e.ts, e.text]),
    jobs: Object.fromEntries(Object.entries(JOBS).map(([k, j]) => [k, j.title])),
  };
}

// body: { followers: [...] } full list (people missing from it move out),
//    or { add: [...], remove: [...] } for partial updates
async function sync(request, env) {
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: 'bad json' }, 400);
  if (['followers', 'add', 'remove'].some(k => body[k] !== undefined && !Array.isArray(body[k]))) return json({ error: 'bad list' }, 400);
  const clean = list => new Set((list || []).map(u => String(u).trim().toLowerCase().replace(/^@/, '')).filter(u => USERNAME.test(u)));
  const full = Array.isArray(body.followers);
  const incoming = clean(full ? body.followers : body.add);
  const removed = clean(body.remove);
  const db = env.DB;

  const existing = new Map((await db.prepare('SELECT username, active FROM residents').all()).results.map(r => [r.username, r.active]));
  const blocked = new Set((await db.prepare('SELECT username FROM blocklist').all()).results.map(r => r.username));
  // A previous sync may have committed a batch before updating next_plot.
  let nextPlot = (await db.prepare("SELECT MAX(value, COALESCE((SELECT MAX(plot) + 1 FROM residents), 0)) AS n FROM meta WHERE key = 'next_plot'").first()).n;
  let population = [...existing.values()].filter(Boolean).length;

  const stmts = [], events = [];
  const now = Date.now();
  const newcomers = [];
  for (const u of incoming) {
    if (blocked.has(u)) continue;
    if (!existing.has(u)) {
      const plot = nextPlot++;
      const job = pickJob(u, plot, population++);
      stmts.push(db.prepare('INSERT INTO residents (username, plot, job, salary, joined_at) VALUES (?, ?, ?, ?, ?)').bind(u, plot, job, JOBS[job].salary, now));
      newcomers.push(u);
    } else if (!existing.get(u)) {
      population++;
      stmts.push(db.prepare('UPDATE residents SET active = 1 WHERE username = ?').bind(u));
      events.push(`@${u} вернулся(лась) домой`);
    }
  }
  const leaving = full ? [...existing].filter(([u, a]) => a && !incoming.has(u)).map(([u]) => u) : [...removed].filter(u => existing.get(u));
  for (const u of leaving) stmts.push(db.prepare('UPDATE residents SET active = 0 WHERE username = ?').bind(u));
  stmts.push(db.prepare("UPDATE meta SET value = MAX(value, ?) WHERE key = 'next_plot'").bind(nextPlot));

  for (let i = 0; i < stmts.length; i += 90) await db.batch(stmts.slice(i, i + 90));

  const few = n => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14); // 2, 3, 4, 22…: «жителя»
  if (newcomers.length > 3) events.push(`В город переехали ${newcomers.length} ${few(newcomers.length) ? 'новых жителя' : 'новых жителей'}`);
  for (const u of newcomers.slice(-3)) events.push(`@${u} переехал(а) в город`);
  if (leaving.length) events.push(leaving.length === 1 ? `@${leaving[0]} уехал(а) из города` : `${leaving.length} ${few(leaving.length) ? 'жителя' : 'жителей'} уехали из города`);
  await addEvents(db, events);
  return json({ ok: true, added: newcomers.length, left: leaving.length, total: population - leaving.length });
}

// remove a resident completely and never add them again (for "remove me" requests)
async function removeResident(request, env) {
  const { username } = await request.json().catch(() => null) || {};
  const u = String(username || '').toLowerCase().replace(/^@/, '');
  if (!USERNAME.test(u)) return json({ error: 'bad username' }, 400);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM residents WHERE username = ?').bind(u),
    env.DB.prepare('INSERT OR IGNORE INTO blocklist (username) VALUES (?)').bind(u),
  ]);
  return json({ ok: true });
}

// hourly: salaries, city taxes, house upgrades
async function economy(env) {
  const db = env.DB;
  const costCase = 'CASE level ' + Object.entries(UPGRADE_COST).map(([l, c]) => `WHEN ${l} THEN ${c}`).join(' ') + ' END';
  const tax = await db.prepare('SELECT COALESCE(SUM(salary / 10), 0) AS t FROM residents WHERE active = 1').first();
  const ready = await db.prepare(`SELECT username, level FROM residents WHERE active = 1 AND level < 6 AND coins + salary - salary / 10 >= ${costCase} ORDER BY coins DESC LIMIT 5`).all();
  await db.batch([
    db.prepare('UPDATE residents SET coins = coins + salary - salary / 10 WHERE active = 1'),
    db.prepare("UPDATE meta SET value = value + ? WHERE key = 'budget'").bind(tax.t),
    db.prepare(`UPDATE residents SET coins = coins - ${costCase}, level = level + 1 WHERE active = 1 AND level < 6 AND coins >= ${costCase}`),
    db.prepare('DELETE FROM events WHERE id < (SELECT COALESCE(MAX(id), 0) - 300 FROM events)'),
  ]);
  await addEvents(db, ready.results.map(r => `@${r.username} сделал(а) ремонт: квартира уровня ${r.level + 1}`));
}

// ---------------------------------------------------------------- players (Telegram channel members)
// Secrets/vars: BOT_TOKEN (secret, from @BotFather), TG_CHANNEL ("@channelname"; the bot must be an admin there).
const NAME = /^[\p{L}\p{N} _.\-]{2,16}$/u;
const MOVE_EVERY = 7 * 864e5;
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? new TextEncoder().encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}
// Telegram Mini App initData: HMAC-SHA256 with the key HMAC("WebAppData", bot token)
function safeEq(a, b) { // constant-time compare of two strings
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function tgUser(initData, env) {
  if (!env.BOT_TOKEN || !initData) return null;
  const p = new URLSearchParams(initData), h = p.get('hash'); p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + '=' + v).join('\n');
  const sig = hex(await hmac(await hmac('WebAppData', env.BOT_TOKEN), dcs));
  if (!h || !safeEq(sig, h)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null; // a fresh initData comes with every launch
  try { const u = JSON.parse(p.get('user')); return u && Number.isSafeInteger(u.id) ? u : null; } catch { return null; }
}
async function tg(env, method, body) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    return await r.json().catch(() => ({ ok: false }));
  } catch { return { ok: false }; }
}
async function isMember(env, id) {
  if (!env.TG_CHANNEL) return false;
  const r = await tg(env, 'getChatMember', { chat_id: env.TG_CHANNEL, user_id: id });
  if (!r.ok) return r.error_code === 400 ? false : null; // null: Telegram did not answer — never evict anyone on that
  const st = r.result && r.result.status;
  return st === 'member' || st === 'administrator' || st === 'creator' || (st === 'restricted' && r.result.is_member);
}
const channelUrl = env => env.TG_CHANNEL ? 'https://t.me/' + String(env.TG_CHANNEL).replace(/^@/, '') : null;
function cleanHome(h) {
  if (!h || typeof h !== 'object') return null;
  const n = v => (v != null && Number.isFinite(+v) ? Math.round(+v * 10) / 10 : null);
  const o = { ti: n(h.ti) | 0, tj: n(h.tj) | 0, bi: n(h.bi) | 0, x: n(h.x), y: n(h.y), ax: n(h.ax), ay: n(h.ay), bx: n(h.bx), by: n(h.by),
    floor: Math.max(0, Math.min(29, n(h.floor) | 0)), levels: Math.max(1, Math.min(30, n(h.levels) | 0)), ent: Math.max(0, Math.min(30, n(h.ent) | 0)),
    street: String(h.street || '').slice(0, 40), district: String(h.district || '').slice(0, 40),
    ex: n(h.ex), ey: n(h.ey), nx: Math.round((+h.nx || 0) * 100) / 100, ny: Math.round((+h.ny || 0) * 100) / 100 }; // the entrance door and the wall's outward normal: where the character strolls
  if ([o.x, o.y, o.ax, o.ay, o.bx, o.by].some(v => v == null) || Math.hypot(o.bx - o.ax, o.by - o.ay) > 12 || o.floor >= o.levels) return null;
  return o;
}
let playersReady = null; // the table is created by the worker itself (no D1 console access from the tools)
const ensurePlayers = db => playersReady || (playersReady = db.prepare(`CREATE TABLE IF NOT EXISTS players (tg_id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, look TEXT NOT NULL, home TEXT, moved_at INTEGER NOT NULL DEFAULT 0, joined_at INTEGER NOT NULL, checked_at INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1)`).run().then(() => db.prepare('ALTER TABLE players ADD COLUMN pois TEXT').run().catch(() => {})).then(() => db.prepare('CREATE INDEX IF NOT EXISTS players_checked_at ON players (checked_at)').run().catch(() => {})).catch(e => { playersReady = null; throw e; })); // pois: places near home (worker/meet.js)
const playerOut = r => ({ id: r.tg_id, name: r.name, look: JSON.parse(r.look), home: r.home ? JSON.parse(r.home) : null, joined: r.joined_at, moved: r.moved_at, pois: r.pois ? JSON.parse(r.pois) : null });
// GET-like: who am I, am I in the channel, do I have a character
async function me(request, env) {
  const body = await request.json().catch(() => null) || {};
  if (!env.BOT_TOKEN || !env.TG_CHANNEL) return json({ configured: false });
  const u = await tgUser(body.initData, env);
  if (!u) return json({ configured: true, error: 'bad initData' }, 401);
  const row = await env.DB.prepare('SELECT * FROM players WHERE tg_id = ?').bind(u.id).first();
  const m0 = await isMember(env, u.id), member = m0 === null ? !!(row && row.active) : m0;
  if (m0 !== null && row && row.active !== (member ? 1 : 0)) await env.DB.prepare('UPDATE players SET active = ?, checked_at = ? WHERE tg_id = ?').bind(member ? 1 : 0, Date.now(), u.id).run();
  const car = row && row.home ? await carOf(env, u.id).catch(() => null) : null;
  return json({ configured: true, member, channel: channelUrl(env), user: { id: u.id, first: u.first_name || '' }, player: row ? playerOut(row) : null, car });
}
async function savePlayer(request, env, ctx, url) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const mem = await isMember(env, u.id);
  if (mem === null) return json({ error: 'telegram busy, try again' }, 503);
  if (!mem) return json({ error: 'not a member', channel: channelUrl(env) }, 403);
  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  if (!NAME.test(name)) return json({ error: 'bad name' }, 400);
  const look = lookJson(body.look); // old keys + the checked 3D parts (worker/avatar.js)
  if (!look) return json({ error: 'bad look' }, 400);
  const db = env.DB, now = Date.now();
  const row = await db.prepare('SELECT * FROM players WHERE tg_id = ?').bind(u.id).first();
  const taken = await db.prepare('SELECT tg_id FROM players WHERE name = ? AND tg_id != ?').bind(name, u.id).first();
  if (taken) return json({ error: 'name taken' }, 409);
  let home = row && row.home, moved = row ? row.moved_at : 0;
  if (body.home !== undefined) {
    const h = cleanHome(body.home);
    if (!h) return json({ error: 'bad home' }, 400);
    if (row && row.home && now - row.moved_at < MOVE_EVERY && JSON.stringify(h) !== row.home) return json({ error: 'moved recently', next: row.moved_at + MOVE_EVERY }, 429);
    if (!row || JSON.stringify(h) !== row.home) moved = now;
    home = JSON.stringify(h);
  }
  if (row && home !== row.home) {
    const c = await db.prepare('UPDATE players SET name = ?, look = ?, home = ?, moved_at = ?, pois = NULL, active = 1, checked_at = ? WHERE tg_id = ? AND home IS ?').bind(name, look, home, moved, now, u.id, row.home).run();
    if (!c.meta || !c.meta.changes) return json({ error: 'home changed' }, 409);
  } else if (row) { try { await db.prepare('UPDATE players SET name = ?, look = ?, active = 1, checked_at = ? WHERE tg_id = ?').bind(name, look, now, u.id).run(); } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return json({ error: 'name taken' }, 409); throw e; } }
  else {
    try { await db.prepare('INSERT INTO players (tg_id, name, look, home, moved_at, joined_at, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(u.id, name, look, home, moved, now, now).run(); }
    catch (e) { // two saves at once: the same player twice (a double tap) is fine, someone else with this name is not
      if (!/UNIQUE/i.test(String(e && e.message))) throw e;
      const again = await db.prepare('SELECT tg_id FROM players WHERE tg_id = ?').bind(u.id).first();
      if (!again) return json({ error: 'name taken' }, 409);
      return json({ ok: true, player: playerOut(await db.prepare('SELECT * FROM players WHERE tg_id = ?').bind(u.id).first()) });
    }
  }
  if (!row || (body.home !== undefined && !row.home)) {
    const h = home && JSON.parse(home);
    await addEvents(db, [h ? `${name} заселился(ась): ${h.street || 'новый дом'}, ${h.floor + 1} этаж` : `В городе новый житель: ${name}`]);
  }
  ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
  const out = await db.prepare('SELECT * FROM players WHERE tg_id = ?').bind(u.id).first();
  return json({ ok: true, player: playerOut(out) });
}
// the bot: /start answers with the game button and the channel; members who leave the channel move out
async function webhook(request, env, ctx) {
  if (!env.BOT_TOKEN || !safeEq(request.headers.get('x-telegram-bot-api-secret-token') || '', hex(await hmac('tg-webhook', env.BOT_TOKEN)).slice(0, 48))) return new Response('no', { status: 401 });
  const up = await request.json().catch(() => null) || {};
  if (up.callback_query) { ctx.waitUntil(lifeCallback(up.callback_query, env, ctx, LIFE_H).catch(e => console.error('callback', e))); return json({ ok: true }); } // "Пойду / Не смогу" under a hangout invite
  const app = appUrl(env);
  const priv = up.message && up.message.chat && up.message.chat.type === 'private' && up.message.from;
  if (priv && /^\/(un)?mute(\s|@|$)/.test(up.message.text || '')) { // the bot's greetings from other players: off / on
    const off = !/^\/unmute/.test(up.message.text);
    await setPref(env.DB, up.message.from.id, 'mute', off ? 1 : 0);
    ctx.waitUntil(tg(env, 'sendMessage', { chat_id: up.message.chat.id, text: off ? 'Готово: больше не пришлю, кто тебе машет. Включить снова: /unmute' : 'Готово: снова буду сообщать, кто тебе машет. Выключить: /mute' }));
  }
  if (priv && /^\/admin(\s|@|$)/.test(up.message.text || '') && isAdminUser(env, up.message.from)) // the panel as a Mini App: it gets signed initData, no token needed
    ctx.waitUntil(tg(env, 'sendMessage', { chat_id: up.message.chat.id, text: `Админка Mini KR. Твой Telegram id: ${up.message.from.id}`, reply_markup: { inline_keyboard: [[{ text: '🛠 Открыть админку', web_app: { url: new URL('admin.html', app).href } }]] } }));
  if (priv && /^\/start(\s|@|$)/.test(up.message.text || '')) ctx.waitUntil(setPref(env.DB, up.message.from.id, 'bot_ok', 1).catch(() => {})); // they started the bot: it may write to them
  if (up.message && up.message.chat && up.message.chat.type === 'private' && /^\/start(\s|@|$)/.test(up.message.text || '')) {
    const kb = [[{ text: '🏙 Открыть город', web_app: { url: app } }]];
    if (channelUrl(env)) kb.push([{ text: '📣 Канал города', url: channelUrl(env) }]);
    ctx.waitUntil(tg(env, 'sendMessage', { chat_id: up.message.chat.id, text: 'Mini KR — Кривой Рог в кармане: пиксельная копия нашего города.\n\nВступи в канал, создай своего персонажа и заселись в свой дом: твоё окно будет светиться на карте.', reply_markup: { inline_keyboard: kb } }));
  }
  const cm = up.chat_member;
  const chan = String(env.TG_CHANNEL || '').replace(/^@/, '').toLowerCase();
  if (cm && cm.chat && (String(cm.chat.id) === String(env.TG_CHANNEL) || (cm.chat.username || '').toLowerCase() === chan) && cm.new_chat_member && cm.new_chat_member.user) { // only our channel counts
    const st = cm.new_chat_member.status, inCh = st === 'member' || st === 'administrator' || st === 'creator' || (st === 'restricted' && cm.new_chat_member.is_member);
    const id = cm.new_chat_member.user.id;
    const row = await env.DB.prepare('SELECT name, active FROM players WHERE tg_id = ?').bind(id).first();
    if (row && row.active !== (inCh ? 1 : 0)) {
      await env.DB.prepare('UPDATE players SET active = ?, checked_at = ? WHERE tg_id = ?').bind(inCh ? 1 : 0, Date.now(), id).run();
      await addEvents(env.DB, [inCh ? `${row.name} вернулся(лась) в город` : `${row.name} уехал(а) из города`]);
    }
  }
  return json({ ok: true });
}
async function tgSetup(env, url) {
  if (!env.BOT_TOKEN) return json({ error: 'BOT_TOKEN is not set' }, 400);
  const app = env.APP_URL || url.origin + '/';
  const secret = hex(await hmac('tg-webhook', env.BOT_TOKEN)).slice(0, 48);
  const a = await tg(env, 'setWebhook', { url: url.origin + '/tg/webhook', secret_token: secret, allowed_updates: ['message', 'chat_member', 'callback_query'] });
  const b = await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Город', web_app: { url: app } } });
  const c = env.TG_CHANNEL ? await tg(env, 'getChat', { chat_id: env.TG_CHANNEL }) : { ok: false, description: 'TG_CHANNEL is not set' };
  const meBot = await tg(env, 'getMe', {});
  return json({ webhook: a, menu: b, channel: c.ok ? c.result.title : c.description, bot: meBot.ok ? meBot.result.username : null });
}
// hourly: re-check a few players whose membership was not seen for a day (the webhook catches most leaves at once)
async function recheckPlayers(env) {
  if (!env.BOT_TOKEN || !env.TG_CHANNEL) return;
  await ensurePlayers(env.DB);
  const rows = (await env.DB.prepare('SELECT tg_id, name, active FROM players WHERE checked_at < ? ORDER BY checked_at LIMIT 40').bind(Date.now() - 864e5).all()).results;
  const ev = [];
  for (const r of rows) {
    const m = await isMember(env, r.tg_id);
    if (m === null) continue;
    await env.DB.prepare('UPDATE players SET active = ?, checked_at = ? WHERE tg_id = ?').bind(m ? 1 : 0, Date.now(), r.tg_id).run();
    if (r.active && !m) ev.push(`${r.name} уехал(а) из города`);
  }
  await addEvents(env.DB, ev.slice(0, 5));
}

// ---------------------------------------------------------------- social: preset greetings between players, neighbours
// No free text ever travels between players: only these preset actions. Writes are authenticated by initData,
// rate-limited per sender and per pair (rolling 24 h), and the recipient can ignore a sender or mute the bot.
const ACTS = new Set(['wave', 'knock', 'snowball', 'coffee', 'flowers', 'heart', 'laugh', 'fire', 'like', 'tree']);
const ACT_TEXT = { wave: 'машет тебе 👋', knock: 'стучит в твоё окно ✊', snowball: 'кидает в тебя снежок ❄️', coffee: 'угощает тебя кофе ☕', flowers: 'дарит тебе цветы 💐',
  heart: 'шлёт тебе ❤️', laugh: 'шлёт тебе 😂', fire: 'шлёт тебе 🔥', like: 'шлёт тебе 👍', tree: 'поздравляет тебя с праздниками 🎄', friend: 'добавляет тебя в соседи 🏠' };
export const SOCIAL_LIMITS = { min: 8, day: 80, pair: 6, friends: 200 };
const DM_GAP = 20 * 60e3; // at most one bot message per recipient per 20 minutes
const appUrl = env => env.APP_URL || 'https://pixel-city.vladgol2284.workers.dev/';
let socialReady = null;
const ensureSocial = db => socialReady || (socialReady = db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS pokes (id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)'), // seen: 0 new, 1 delivered, 2 swallowed (the recipient ignores the sender)
  db.prepare('CREATE INDEX IF NOT EXISTS pokes_to ON pokes (to_id, id)'),
  db.prepare('CREATE INDEX IF NOT EXISTS pokes_from ON pokes (from_id, ts)'),
  db.prepare('CREATE TABLE IF NOT EXISTS neighbours (from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (from_id, to_id))'),
  db.prepare('CREATE INDEX IF NOT EXISTS neighbours_to ON neighbours (to_id)'),
  db.prepare('CREATE TABLE IF NOT EXISTS ignores (from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, PRIMARY KEY (from_id, to_id))'),
  db.prepare('CREATE TABLE IF NOT EXISTS social_prefs (tg_id INTEGER PRIMARY KEY, mute INTEGER NOT NULL DEFAULT 0, bot_ok INTEGER NOT NULL DEFAULT 0, last_dm INTEGER NOT NULL DEFAULT 0)'),
]).catch(e => { socialReady = null; throw e; }));
// the sender: a valid initData of a player who is still in the channel
async function socialAuth(request, env) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return { err: json({ error: 'bad initData' }, 401) };
  const row = await env.DB.prepare('SELECT tg_id, name, active FROM players WHERE tg_id = ?').bind(u.id).first();
  if (!row) return { err: json({ error: 'no player' }, 403) };
  if (!row.active) return { err: json({ error: 'not a member', channel: channelUrl(env) }, 403) };
  return { body, u, me: row };
}
// players are addressed by their public name (the one /api/state already shows), never by Telegram id
const socialTarget = (db, name) => db.prepare('SELECT tg_id, name FROM players WHERE name = ? AND active = 1 AND home IS NOT NULL').bind(String(name || '').trim().slice(0, 16)).first();
export async function socialRate(db, from, to, now) {
  const r = await db.prepare("SELECT COUNT(*) AS d, COALESCE(SUM(ts > ?), 0) AS m, COALESCE(SUM(to_id = ?), 0) AS p FROM pokes WHERE from_id = ? AND ts > ? AND kind NOT LIKE 'meet!_%' ESCAPE '!'").bind(now - 60e3, to, from, now - 864e5).first(); // meetings (worker/meet.js) are not the sender's doing
  if (r.m >= SOCIAL_LIMITS.min) return 'too fast';
  if (r.d >= SOCIAL_LIMITS.day) return 'day limit';
  if (r.p >= SOCIAL_LIMITS.pair) return 'pair limit';
  return null;
}
async function socialPoke(env, ctx, me, to, kind, now) {
  const db = env.DB;
  const ign = await db.prepare('SELECT 1 AS x FROM ignores WHERE from_id = ? AND to_id = ?').bind(to.tg_id, me.tg_id).first();
  await db.prepare('INSERT INTO pokes (from_id, to_id, kind, ts, seen) VALUES (?, ?, ?, ?, ?)').bind(me.tg_id, to.tg_id, kind, now, ign ? 2 : 0).run();
  if (!ign) ctx.waitUntil(socialNotify(env, to.tg_id, me.name, kind, now)); // an ignored sender gets the same "ok": nothing leaks
}
// a bot message to the recipient: only if they started the bot (or allowed it in the Mini App), did not mute it, and not too often
async function socialNotify(env, to, fromName, kind, now, where = '') { // where: a meeting (worker/meet.js)
  if (!env.BOT_TOKEN) return;
  const db = env.DB;
  const p = await db.prepare('SELECT mute, bot_ok, last_dm FROM social_prefs WHERE tg_id = ?').bind(to).first();
  if (!p || p.mute || !p.bot_ok || now - p.last_dm < DM_GAP) return;
  const c = await db.prepare('UPDATE social_prefs SET last_dm = ? WHERE tg_id = ? AND last_dm = ?').bind(now, to, p.last_dm).run(); // claim the slot: two quick pokes send one message
  if (!c.meta || !c.meta.changes) return;
  const r = await tg(env, 'sendMessage', { chat_id: to, text: (where ? `Встреча ${where}: ${fromName} ${MEET_TEXT[kind] || ACT_TEXT.wave}\n\nПока тебя не было, твой персонаж жил своей жизнью.` : `${fromName} ${ACT_TEXT[kind]}`) + `\n\nЗагляни в Mini KR — ответь соседу.\nНе присылать такие сообщения: /mute`, reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: appUrl(env) } }]] } });
  if (!r.ok && r.error_code === 403) await db.prepare('UPDATE social_prefs SET bot_ok = 0 WHERE tg_id = ?').bind(to).run(); // blocked the bot
}
const setPref = (db, id, col, v) => db.prepare(`INSERT INTO social_prefs (tg_id, ${col}) VALUES (?, ?) ON CONFLICT(tg_id) DO UPDATE SET ${col} = excluded.${col}`).bind(id, v).run();
// POST { initData, to: name, kind }
async function socialSend(request, env, ctx) {
  const a = await socialAuth(request, env); if (a.err) return a.err;
  const kind = String(a.body.kind || '');
  if (!ACTS.has(kind)) return json({ error: 'bad kind' }, 400);
  const db = env.DB, now = Date.now();
  const to = await socialTarget(db, a.body.to);
  if (!to) return json({ error: 'no such player' }, 404);
  if (to.tg_id === a.me.tg_id) return json({ error: 'self' }, 400);
  const lim = await socialRate(db, a.me.tg_id, to.tg_id, now);
  if (lim) return json({ error: lim }, 429);
  await socialPoke(env, ctx, a.me, to, kind, now);
  return json({ ok: true });
}
// POST { initData, to: name, on: true|false } — "add as neighbour"; the other side is told once per add
async function socialFriend(request, env, ctx) {
  const a = await socialAuth(request, env); if (a.err) return a.err;
  const db = env.DB, now = Date.now();
  const to = await socialTarget(db, a.body.to);
  if (!to) return json({ error: 'no such player' }, 404);
  if (to.tg_id === a.me.tg_id) return json({ error: 'self' }, 400);
  if (a.body.on === false) {
    await db.prepare('DELETE FROM neighbours WHERE from_id = ? AND to_id = ?').bind(a.me.tg_id, to.tg_id).run();
    return json({ ok: true, on: false });
  }
  const n = await db.prepare('SELECT COUNT(*) AS n FROM neighbours WHERE from_id = ?').bind(a.me.tg_id).first();
  if (n.n >= SOCIAL_LIMITS.friends) return json({ error: 'too many friends' }, 429);
  const lim = await socialRate(db, a.me.tg_id, to.tg_id, now);
  if (lim) return json({ error: lim }, 429);
  const r = await db.prepare('INSERT OR IGNORE INTO neighbours (from_id, to_id, ts) VALUES (?, ?, ?)').bind(a.me.tg_id, to.tg_id, now).run();
  if (r.meta && r.meta.changes) await socialPoke(env, ctx, a.me, to, 'friend', now);
  return json({ ok: true, on: true });
}
// POST { initData, to: name, on } — stop receiving anything from this player (and drop them from my neighbours)
async function socialIgnore(request, env) {
  const a = await socialAuth(request, env); if (a.err) return a.err;
  const db = env.DB;
  const to = await db.prepare('SELECT tg_id FROM players WHERE name = ?').bind(String(a.body.to || '').trim().slice(0, 16)).first();
  if (!to || to.tg_id === a.me.tg_id) return json({ error: 'no such player' }, 404);
  if (a.body.on === false) await db.prepare('DELETE FROM ignores WHERE from_id = ? AND to_id = ?').bind(a.me.tg_id, to.tg_id).run();
  else await db.batch([
    db.prepare('INSERT OR IGNORE INTO ignores (from_id, to_id) VALUES (?, ?)').bind(a.me.tg_id, to.tg_id),
    db.prepare('DELETE FROM neighbours WHERE from_id = ? AND to_id = ?').bind(a.me.tg_id, to.tg_id),
    db.prepare('UPDATE pokes SET seen = 2 WHERE to_id = ? AND from_id = ? AND seen = 0').bind(a.me.tg_id, to.tg_id),
  ]);
  return json({ ok: true });
}
// POST { initData, mute }
async function socialPrefs(request, env) {
  const a = await socialAuth(request, env); if (a.err) return a.err;
  await setPref(env.DB, a.me.tg_id, 'mute', a.body.mute ? 1 : 0);
  return json({ ok: true, mute: !!a.body.mute });
}
// POST { initData } — what came to me this week (marked delivered), my neighbours, who added me, my settings
async function socialInbox(request, env) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const db = env.DB, id = u.id, now = Date.now();
  if (u.allows_write_to_pm) await setPref(db, id, 'bot_ok', 1);
  const row = await db.prepare('SELECT tg_id, active FROM players WHERE tg_id = ?').bind(id).first();
  if (!row) return json({ player: false, items: [], friends: [], fans: [], ignored: [], mute: false });
  const look = s => { try { return JSON.parse(s); } catch { return {}; } };
  const [items, friends, fans, ign, prefs] = await Promise.all([
    db.prepare(`SELECT p.id, p.kind, p.ts, p.seen, pl.name, pl.look FROM pokes p JOIN players pl ON pl.tg_id = p.from_id
      WHERE p.to_id = ? AND p.seen < 2 AND p.ts > ? AND pl.active = 1 AND NOT EXISTS (SELECT 1 FROM ignores i WHERE i.from_id = p.to_id AND i.to_id = p.from_id)
      ORDER BY p.id DESC LIMIT 30`).bind(id, now - 7 * 864e5).all(),
    db.prepare(`SELECT pl.name, pl.look, EXISTS (SELECT 1 FROM neighbours m WHERE m.from_id = n.to_id AND m.to_id = n.from_id) AS mutual
      FROM neighbours n JOIN players pl ON pl.tg_id = n.to_id WHERE n.from_id = ? AND pl.active = 1 ORDER BY n.ts DESC LIMIT 200`).bind(id).all(),
    db.prepare(`SELECT pl.name, pl.look FROM neighbours n JOIN players pl ON pl.tg_id = n.from_id WHERE n.to_id = ? AND pl.active = 1
      AND NOT EXISTS (SELECT 1 FROM neighbours m WHERE m.from_id = n.to_id AND m.to_id = n.from_id)
      AND NOT EXISTS (SELECT 1 FROM ignores i WHERE i.from_id = n.to_id AND i.to_id = n.from_id) ORDER BY n.ts DESC LIMIT 50`).bind(id).all(),
    db.prepare('SELECT pl.name FROM ignores i JOIN players pl ON pl.tg_id = i.to_id WHERE i.from_id = ?').bind(id).all(),
    db.prepare('SELECT mute, bot_ok FROM social_prefs WHERE tg_id = ?').bind(id).first(),
  ]);
  const fresh = items.results.filter(r => r.seen === 0).map(r => r.id);
  if (fresh.length) await db.prepare(`UPDATE pokes SET seen = 1 WHERE seen = 0 AND id IN (${fresh.map(() => '?').join(',')})`).bind(...fresh).run();
  return json({
    player: true,
    items: items.results.map(r => ({ id: r.id, k: r.kind, t: r.ts, n: r.name, look: look(r.look), fresh: r.seen === 0 })),
    friends: friends.results.map(r => ({ n: r.name, look: look(r.look), m: !!r.mutual })),
    fans: fans.results.map(r => ({ n: r.name, look: look(r.look) })),
    ignored: ign.results.map(r => r.name),
    mute: !!(prefs && prefs.mute), bot: !!(prefs && prefs.bot_ok),
  });
}
async function socialCleanup(env) {
  await ensureSocial(env.DB);
  await env.DB.prepare('DELETE FROM pokes WHERE ts < ?').bind(Date.now() - 30 * 864e5).run();
}

// ---------------------------------------------------------------- map files in D1
const MAP_TYPES = { json: 'application/json; charset=utf-8', webp: 'image/webp', png: 'image/png' };
const MAP_PATH = /^[a-z0-9_\/.@~-]{1,80}$/;
async function serveMap(request, url, env, ctx) {
  const path = url.pathname.slice(5);
  if (!MAP_PATH.test(path) || path.includes('..')) return new Response('Not found', { status: 404 });
  const cache = caches.default, key = new Request(url.toString());
  let res = await cache.match(key);
  if (!res) {
    const row = await env.DB.prepare('SELECT type, body FROM map_files WHERE path = ?').bind(path).first();
    if (!row) return new Response('Not found', { status: 404 });
    const versioned = url.searchParams.has('v') || path.startsWith('r/');
    const body = new Uint8Array(row.body), etag = '"' + [...new Uint8Array(await crypto.subtle.digest('SHA-1', body))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('') + '"';
    res = new Response(body, { headers: {
      'content-type': row.type, 'access-control-allow-origin': '*', etag,
      // a ?v= URL changes whenever its file does (ASSET_V, meta.v): the browser may keep it for good
      'cache-control': path === 'meta.json' ? 'public, max-age=120' : versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    } });
    ctx.waitUntil(cache.put(key, res.clone()));
  }
  const tag = res.headers.get('etag'); // meta.json is fetched with no-cache on every start: an unchanged file costs a 304, not 70 KB
  if (tag && sameTag(request, tag)) return new Response(null, { status: 304, headers: { etag: tag, 'cache-control': res.headers.get('cache-control'), 'access-control-allow-origin': '*' } });
  return res;
}
async function putMap(request, url, env) {
  const path = url.pathname.slice('/api/admin/map/'.length);
  const ext = path.split('.').pop();
  if (!MAP_PATH.test(path) || path.includes('..') || !MAP_TYPES[ext]) return json({ error: 'bad path' }, 400);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > 1900000) return json({ error: 'too big' }, 413);
  await env.DB.prepare('INSERT OR REPLACE INTO map_files (path, type, body) VALUES (?, ?, ?)').bind(path, MAP_TYPES[ext], body).run();
  return json({ ok: true, path, bytes: body.length });
}

// If-None-Match against our ETag. The edge weakens an ETag when it compresses a response (W/"..."), and the browser
// sends it back in that form: compare without the W/ prefix, or a revalidation never gets its 304
const sameTag = (request, tag) => (request.headers.get('if-none-match') || '').split(',').some(t => t.trim().replace(/^W\//, '') === tag);
const decoded = new Map();
function serveStatic(request, url) {
  let path = url.pathname === '/' ? '/index.html' : url.pathname;
  let f = STATIC[path] || (!path.includes('.') ? STATIC['/index.html'] : null);
  if (!f && /^\/app\.[0-9a-f]{12}\.js$/.test(path)) { // a bundle this version doesn't have (a page from another version while a deploy spreads): ours, never cached under that name
    const cur = (STATIC['/index.html'].text || '').match(/\/app\.[0-9a-f]{12}\.js/), g = cur && STATIC[cur[0]];
    if (g) return new Response(g.text != null ? g.text : Uint8Array.from(atob(g.b64), c => c.charCodeAt(0)), { headers: { 'content-type': g.type, 'cache-control': 'no-store' } });
  }
  if (!f) return new Response('Not found', { status: 404 });
  const hashed = /^\/app\.[0-9a-f]{12}\.js$/.test(path); // the bundle from tools/build-static.mjs: its name changes with its content
  const headers = { 'content-type': f.type, etag: f.etag, 'cache-control': hashed ? 'public, max-age=31536000, immutable' : path.startsWith('/assets/') ? 'public, max-age=86400' : f.type.startsWith('text/html') ? 'no-cache' : 'public, max-age=60' };
  if (sameTag(request, f.etag)) return new Response(null, { status: 304, headers });
  let body = f.text;
  if (body == null) {
    body = decoded.get(path);
    if (!body) { body = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)); decoded.set(path, body); }
  }
  return new Response(body, { headers });
}

// ---------------------------------------------------------------- real weather in Kryvyi Rih (Open-Meteo, no key)
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=47.91&longitude=33.39&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,snowfall,rain,cloud_cover,is_day&timezone=Europe%2FKyiv';
const WEATHER_TTL = 600; // s
const WEATHER_DEFAULT = { t: -2, code: 71, wind: 3, windDir: 270, snow: 0.1, rain: 0, cloud: 80, isDay: 1, kind: 'snow', fallback: true };
// WMO weather code -> one of the kinds the city can draw
export function weatherKind(code) {
  code = Number(code);
  if (code >= 95) return 'storm'; // thunderstorm (95, 96, 99)
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'; // drizzle, (freezing) rain, showers
  if (code === 45 || code === 48) return 'fog';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 0 || code === 1) return 'clear';
  return 'cloudy';
}
// the Open-Meteo answer -> the compact object the client gets; null if it is not a usable answer
export function parseWeather(om) {
  const c = om && om.current;
  if (!c || !Number.isFinite(c.temperature_2m) || !Number.isFinite(c.weather_code)) return null;
  const n = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  const r1 = v => Math.round(v * 10) / 10;
  let kind = weatherKind(c.weather_code);
  if (kind !== 'storm' && n(c.snowfall) > 0) kind = 'snow'; // the code lags behind the precipitation sometimes
  else if (kind !== 'storm' && kind !== 'snow' && n(c.rain) > 0) kind = 'rain';
  return {
    t: r1(c.temperature_2m), code: Number(c.weather_code),
    wind: r1(n(c.wind_speed_10m) / 3.6), // km/h -> m/s
    windDir: Math.round(n(c.wind_direction_10m)),
    snow: r1(n(c.snowfall)), rain: r1(n(c.rain)), // cm/h, mm/h
    cloud: Math.round(n(c.cloud_cover)), isDay: c.is_day ? 1 : 0, kind,
    time: c.time || null,
  };
}
async function weather(url, ctx) {
  const cache = caches.default;
  const key = new Request(url.origin + '/api/weather'), staleKey = new Request(url.origin + '/api/weather-stale');
  const hit = await cache.match(key);
  if (hit) return hit;
  let data = null;
  try {
    const r = await fetch(WEATHER_URL, { cf: { cacheTtl: WEATHER_TTL }, signal: AbortSignal.timeout(5000) });
    if (r.ok) data = parseWeather(await r.json());
  } catch (e) { console.error('weather', e); }
  if (!data) { // Open-Meteo is down or rate-limited: the last good answer (kept a day), else snow
    const stale = await cache.match(staleKey);
    data = stale ? { ...(await stale.json()), stale: true } : WEATHER_DEFAULT;
    return json(data, 200, { 'cache-control': 'public, max-age=60' });
  }
  const res = json(data, 200, { 'cache-control': `public, max-age=${WEATHER_TTL}` });
  ctx.waitUntil(Promise.all([
    cache.put(key, res.clone()),
    cache.put(staleKey, json(data, 200, { 'cache-control': 'public, max-age=86400' })),
  ]));
  return res;
}

const LIFE_H = { json, tgUser, tg, appUrl, setPref }; // what worker/chat.js borrows from here
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-tg-init', 'access-control-allow-methods': 'GET, POST, PUT' } });
    try {
      if (url.pathname.startsWith('/api/me') || url.pathname === '/tg/webhook' || url.pathname === '/api/state' || url.pathname.startsWith('/api/admin/player') || url.pathname.startsWith('/api/social/')) await ensurePlayers(env.DB);
      if (url.pathname.startsWith('/api/social/') || url.pathname === '/tg/webhook') await ensureSocial(env.DB);
      if (url.pathname === '/api/state' && request.method === 'GET') {
        const cache = caches.default, key = new Request(url.origin + '/api/state');
        let res = await cache.match(key);
        if (!res) {
          res = json(await state(env), 200, { 'cache-control': 'public, max-age=30' });
          ctx.waitUntil(cache.put(key, res.clone()));
        }
        return res;
      }
      if (url.pathname === '/api/weather' && request.method === 'GET') return await weather(url, ctx);
      if (url.pathname.startsWith('/api/resident/') && request.method === 'GET') {
        const u = decodeURIComponent(url.pathname.slice(14)).toLowerCase().replace(/^@/, '');
        const r = await env.DB.prepare('SELECT username, plot, level, job, coins, joined_at, active FROM residents WHERE username = ?').bind(u).first();
        return r ? json(r) : json({ error: 'not found' }, 404);
      }
      if (url.pathname === '/api/sync' && request.method === 'POST') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        const res = await sync(request, env);
        ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
        return res;
      }
      if (url.pathname === '/api/admin/remove' && request.method === 'POST') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        const res = await removeResident(request, env);
        if (res.ok) ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
        return res;
      }
      if (url.pathname === '/api/admin/car' && request.method === 'POST') { // give a player their own car (kr/control.js drives it)
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        return await adminCar(request, env, json);
      }
      if (url.pathname === '/api/admin/economy' && request.method === 'POST') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        await economy(env);
        return json({ ok: true });
      }
      if (url.pathname.startsWith('/api/admin/map/') && request.method === 'PUT') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        return await putMap(request, url, env);
      }
      if (url.pathname === '/api/admin/gen' && request.method === 'POST') { // art generation via Workers AI (admin only)
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        if (!env.AI) return json({ error: 'no AI binding' }, 500);
        const { model, input } = await request.json().catch(() => null) || {};
        if (!model || input == null) return json({ error: 'bad request' }, 400);
        try {
          const out = await env.AI.run(model, input);
          if (out instanceof ReadableStream) return new Response(out, { headers: { 'content-type': 'image/png' } });
          return json(out);
        } catch (e) { return json({ error: String(e && e.message || e) }, 500); }
      }
      if (url.pathname === '/api/me' && request.method === 'POST') return await me(request, env);
      if (url.pathname === '/api/me/save' && request.method === 'POST') return await savePlayer(request, env, ctx, url);
      if (url.pathname === '/api/me/pos' && request.method === 'POST') return await postPos(request, env, ctx, tgUser, json);
      if (url.pathname === '/api/me/outing' && request.method === 'POST') return await postOuting(request, env, ctx, tgUser, json);
      if (url.pathname === '/api/presence' && request.method === 'GET') return await getPresence(request, env, ctx, json);
      if (url.pathname === '/api/me/pois' && request.method === 'POST') return await savePois(request, env, ctx, url, tgUser, json);
      if (url.pathname === '/api/social/inbox' && request.method === 'POST') return await socialInbox(request, env);
      if (url.pathname === '/api/social/send' && request.method === 'POST') return await socialSend(request, env, ctx);
      if (url.pathname === '/api/social/friend' && request.method === 'POST') return await socialFriend(request, env, ctx);
      if (url.pathname === '/api/social/ignore' && request.method === 'POST') return await socialIgnore(request, env);
      if (url.pathname === '/api/social/prefs' && request.method === 'POST') return await socialPrefs(request, env);
      if (url.pathname === '/api/home/act' && request.method === 'POST') { await ensurePlayers(env.DB); return await homeRoute(request, env, LIFE_H); }
      if (url.pathname === '/api/quest' && request.method === 'POST') { await ensurePlayers(env.DB); return await questRoute(request, env, LIFE_H); }
      if (url.pathname === '/api/shop/buy' && request.method === 'POST') { await ensurePlayers(env.DB); return await shopRoute(request, env, LIFE_H); }
      if ((url.pathname.startsWith('/api/flat/') || url.pathname.startsWith('/api/car/')) && request.method === 'POST') { await ensurePlayers(env.DB); return await flatRoute(request, env, url.pathname, LIFE_H); }
      if (url.pathname.startsWith('/api/visit/') && request.method === 'POST') { await ensurePlayers(env.DB); await ensureSocial(env.DB); await ensurePresence(env.DB); await ensureLife(env.DB); return await visitRoute(request, env, ctx, url.pathname, LIFE_H); }
      if (url.pathname.startsWith('/api/chat/') || url.pathname.startsWith('/api/hangout/') || url.pathname === '/api/life/pulse') { await ensurePlayers(env.DB); await ensureSocial(env.DB); return await lifeRoute(request, env, ctx, url, LIFE_H); } // worker/chat.js
      if (url.pathname === '/api/convoy' && request.method === 'GET') return json(await convoyState(env), 200, { 'cache-control': 'no-store' }); // the New Year rally (public/kr/convoy.js)
      if (url.pathname.startsWith('/api/adm/')) { await ensurePlayers(env.DB); await ensureSocial(env.DB); await ensurePresence(env.DB); return await admRoute(request, env, ctx, url, { ...LIFE_H, authorized }); }
      if (url.pathname === '/api/config' && request.method === 'GET') return json({ tg: !!(env.BOT_TOKEN && env.TG_CHANNEL), channel: channelUrl(env), bot: env.BOT_NAME || null });
      if (url.pathname === '/tg/webhook' && request.method === 'POST') return await webhook(request, env, ctx);
      if (url.pathname === '/api/admin/tg-setup' && request.method === 'POST') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        return await tgSetup(env, url);
      }
      if (url.pathname === '/api/admin/player-remove' && request.method === 'POST') { // moderation: a rude name, a spammer
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        const { name } = await request.json().catch(() => null) || {};
        await env.DB.prepare('DELETE FROM players WHERE name = ?').bind(String(name || '')).run();
        ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
        return json({ ok: true });
      }
      if (url.pathname.startsWith('/map/') && request.method === 'GET') return await serveMap(request, url, env, ctx);
      if (url.pathname.startsWith('/assets/') && !STATIC[url.pathname] && request.method === 'GET') return await serveMap(request, new URL('/map' + url.pathname + url.search, url), env, ctx); // big atlases live with the map files (tools/upload-assets.sh), not in the bundle
      if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
      return serveStatic(request, url);
    } catch (e) {
      console.error(e);
      return json({ error: 'server error' }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    if (event.cron === '* * * * *') { // every minute: "🏁 Ты на месте" for characters that got there while their player was away
      if (!env.BOT_TOKEN) return;
      const hm = ms => { const d = new Date(ms + kyivOffset(ms) * 60000); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
      ctx.waitUntil(ensureSocial(env.DB).then(() => arrivalsCron(env, tg, appUrl, hm)).catch(e => console.error('arrivals', e)));
      return;
    }
    if (event.cron !== '*/15 * * * *') { // the hourly jobs
      ctx.waitUntil(ensurePlayers(env.DB).then(() => salary(env.DB)).catch(e => console.error('salary', e)));
      ctx.waitUntil(economy(env));
      ctx.waitUntil(recheckPlayers(env));
      ctx.waitUntil(socialCleanup(env));
      ctx.waitUntil(lifeCron(env, LIFE_H).catch(e => console.error('life cron', e))); // chat retention, hangout summaries
    }
    // players who met at the ATB, a stop or in the yard while nobody watched (worker/meet.js)
    ctx.waitUntil(ensurePlayers(env.DB).then(() => ensureSocial(env.DB)).then(() => encounters(env, socialNotify)).then(r => console.log('meet', JSON.stringify(r))).catch(e => console.error('meet', e)));
  },
};
