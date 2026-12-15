// Mini KR: chat between players (the city room, a district room, private 1:1 threads), hangouts
// ("пойти на кофе / выпить / погулять") and the players' needs. Wired into worker/index.js by a few hooks:
//   routes: /api/chat/*, /api/hangout/*, /api/life/pulse  -> lifeRoute(request, env, ctx, url, H)
//   the bot's inline buttons (callback_query)              -> lifeCallback(cq, env, ctx, H)
//   the hourly cron                                         -> lifeCron(env, H)
// H: helpers from index.js { json, tgUser, tg, appUrl, setPref }.
// Safety: every write is authenticated by a validated initData of a registered, active player; texts are
// capped, stripped of control characters and (in the public rooms) masked; rate limits per sender; the
// existing `ignores` table hides people from each other both ways; reports hide a message for the reporter
// (and for everyone after 3 reports). Nothing here ever reveals a Telegram id or a house number.
import { kyivTime } from '../public/kr/schedule.js';
import { needsAt, moodOf, asleepAt } from '../public/kr/needs.js';
import { ensureHome } from './home.js';
import { ensureVisits, pendingVisits } from './visit.js';

export const CHAT_LIMITS = { len: 300, gap: 2000, min: 30, day: 600, newDm: 15, reportsToHide: 3 };
export const HG_LIMITS = { day: 6, minAhead: 10 * 60e3, maxAhead: 26 * 3600e3, maxDist: 3500, farDist: 30000 };
const KEEP = { room: 7 * 864e5, dm: 60 * 864e5, hangout: 30 * 864e5 };
const PING_GAP = 30 * 60e3;        // one bot message per DM thread per 30 min
const AWAY = 3 * 60e3;              // "has not opened the app recently"
export const HG_KIND = {
  coffee: { e: '☕', verb: 'зовёт тебя на кофе', title: 'Кофе', dur: 45, done: 'выпили кофе' },
  drink: { e: '🍺', verb: 'зовёт тебя выпить по бокалу', title: 'По бокалу', dur: 55, done: 'посидели за бокалом' },
  walk: { e: '🚶', verb: 'зовёт тебя погулять', title: 'Прогулка', dur: 40, done: 'погуляли' },
};
const WALK_SPEED = 1.3; // m/s, the same as the client walks them

// ---------------------------------------------------------------- tables
let ready = null;
export const ensureLife = db => ready || (ready = db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, from_id INTEGER NOT NULL, to_id INTEGER, text TEXT NOT NULL, ts INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)'), // hidden: 0 shown, 1 removed (reports), 2 swallowed (the recipient ignores the sender: only the sender sees it)
  db.prepare('CREATE INDEX IF NOT EXISTS chat_room ON chat_messages (room, id)'),
  db.prepare('CREATE INDEX IF NOT EXISTS chat_from ON chat_messages (from_id, ts)'),
  db.prepare('CREATE INDEX IF NOT EXISTS chat_to ON chat_messages (to_id, id)'),
  db.prepare('CREATE TABLE IF NOT EXISTS chat_reads (tg_id INTEGER NOT NULL, room TEXT NOT NULL, last_id INTEGER NOT NULL DEFAULT 0, ping INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (tg_id, room))'),
  db.prepare('CREATE TABLE IF NOT EXISTS chat_reports (msg_id INTEGER NOT NULL, reporter_id INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (msg_id, reporter_id))'),
  db.prepare('CREATE TABLE IF NOT EXISTS chat_seen (tg_id INTEGER PRIMARY KEY, ts INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS hangouts (id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL, dur INTEGER NOT NULL, poi TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, answered INTEGER NOT NULL DEFAULT 0, fin INTEGER NOT NULL DEFAULT 0)'), // status: pending accepted declined cancelled swallowed; fin: bits 1 summary seen by from, 2 by to, 4 bot summary sent
  db.prepare('CREATE INDEX IF NOT EXISTS hangouts_to ON hangouts (to_id, at)'),
  db.prepare('CREATE INDEX IF NOT EXISTS hangouts_from ON hangouts (from_id, at)'),
  db.prepare('CREATE INDEX IF NOT EXISTS hangouts_at ON hangouts (status, at)'),
]).catch(e => { ready = null; throw e; }));

// ---------------------------------------------------------------- text
// control characters, zero-width and bidi overrides out; one line; at most `len` characters
export function cleanText(s, len = CHAT_LIMITS.len) {
  let t = String(s == null ? '' : s).normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  t = [...t].slice(0, len).join('');
  return t;
}
// a simple mask for the public rooms: the common Russian / Ukrainian swear roots, also spelt with latin look-alikes
const LAT = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', b: 'в', h: 'н', '3': 'з', '0': 'о', '6': 'б', u: 'и' };
const BAD = new RegExp('^(?:(?:на|по|от|ни|до|за|об|вы|у|с|раз|при|под|про|пере)?ху[йеёяию]|(?:за|от|по|на|до|вы|у|при|раз|под|про|съ|из|об|пере)?[её]б(?:а[лнтш]|у|ну|л[аио]|ан|ыв|ок|ош|ись)|^[её]б'
  + '|.*пизд|бля|бляд|сук[аиу](?!р)|сучк|мудак|мудил|.*пид[оа]р|педик(?!ю)|.*залуп|гандон|г[оа]вн|.*шлюх|.*дроч|манд[аоу](?!р)|.*срак|.*жоп)');
export function maskBad(text) {
  return text.replace(/[\p{L}\p{N}]+/gu, w => {
    const norm = [...w.toLowerCase()].map(c => LAT[c] || c).join('').replace(/ё/g, 'е');
    if (!BAD.test(norm)) return w;
    const a = [...w]; return a[0] + '*'.repeat(Math.max(2, a.length - 1));
  });
}

// ---------------------------------------------------------------- helpers
const look = s => { try { return JSON.parse(s); } catch { return {}; } };
const home = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const dmRoom = (a, b) => 'dm:' + Math.min(a, b) + ':' + Math.max(a, b);
const districtRoom = h => h && h.district ? 'd:' + String(h.district).toLowerCase().slice(0, 40) : null;
const ERR = (H, e, s) => H.json({ error: e }, s);
async function auth(request, env, H, needPlayer = true) {
  const body = await request.json().catch(() => null) || {};
  const u = await H.tgUser(body.initData, env);
  if (!u) return { err: ERR(H, 'bad initData', 401) };
  const me = await env.DB.prepare('SELECT tg_id, name, look, home, active FROM players WHERE tg_id = ?').bind(u.id).first();
  if (needPlayer && !me) return { err: ERR(H, 'no player', 403) };
  if (needPlayer && !me.active) return { err: ERR(H, 'not a member', 403) };
  return { body, u, me };
}
const target = (db, name) => db.prepare('SELECT tg_id, name, look, home FROM players WHERE name = ? AND active = 1').bind(String(name || '').trim().slice(0, 16)).first();
const ignoredEither = (db, a, b) => db.prepare('SELECT from_id FROM ignores WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)').bind(a, b, b, a).all().then(r => r.results.map(x => x.from_id));
async function touchSeen(db, id, now) { // "the app is open": at most one write a minute
  await db.prepare('INSERT INTO chat_seen (tg_id, ts) VALUES (?, ?) ON CONFLICT(tg_id) DO UPDATE SET ts = excluded.ts WHERE chat_seen.ts < ?').bind(id, now, now - 60e3).run();
}
const VISIBLE = `m.hidden = 0 AND pl.active = 1
  AND NOT EXISTS (SELECT 1 FROM ignores i WHERE (i.from_id = ?1 AND i.to_id = m.from_id) OR (i.from_id = m.from_id AND i.to_id = ?1))
  AND NOT EXISTS (SELECT 1 FROM chat_reports r WHERE r.msg_id = m.id AND r.reporter_id = ?1)`;
const msgOut = (r, myId) => ({ id: r.id, n: r.name, look: look(r.look), x: r.text, t: r.ts, me: r.from_id === myId ? 1 : 0 });

// ---------------------------------------------------------------- chat
// POST { initData, room: 'city' | 'district' | 'dm', to?: name (dm), after?: id } -> new messages, unread counters
async function chatPoll(request, env, ctx, H) {
  const a = await auth(request, env, H, false); if (a.err) return a.err;
  const db = env.DB, now = Date.now(), me = a.me, myId = a.u.id;
  const room0 = String(a.body.room || 'city'), after = Math.max(0, +a.body.after | 0);
  let room = 'city', other = null;
  if (room0 === 'district') { room = me && districtRoom(home(me.home)); if (!room) return H.json({ msgs: [], room: null, unread: 0, district: null }); }
  else if (room0 === 'dm') {
    if (!me) return ERR(H, 'no player', 403);
    other = await target(db, a.body.to);
    if (!other) return ERR(H, 'no such player', 404);
    room = dmRoom(myId, other.tg_id);
  }
  if (me) ctx.waitUntil(touchSeen(db, myId, now));
  const q = other
    ? db.prepare(`SELECT m.id, m.ts, m.text, m.from_id, pl.name, pl.look FROM chat_messages m JOIN players pl ON pl.tg_id = m.from_id
        WHERE m.room = ?2 AND m.id > ?3 AND (m.hidden = 0 OR (m.hidden = 2 AND m.from_id = ?1)) AND pl.active = 1
        AND NOT EXISTS (SELECT 1 FROM ignores i WHERE i.from_id = ?1 AND i.to_id = m.from_id)
        AND NOT EXISTS (SELECT 1 FROM chat_reports r WHERE r.msg_id = m.id AND r.reporter_id = ?1)
        ORDER BY m.id DESC LIMIT 60`).bind(myId, room, after)
    : db.prepare(`SELECT m.id, m.ts, m.text, m.from_id, pl.name, pl.look FROM chat_messages m JOIN players pl ON pl.tg_id = m.from_id
        WHERE m.room = ?2 AND m.id > ?3 AND m.ts > ?4 AND ${VISIBLE} ORDER BY m.id DESC LIMIT 60`).bind(myId, room, after, now - KEEP.room);
  const [rows, unread, visits] = await Promise.all([q.all(), me ? unreadDm(db, myId) : { total: 0, by: {} }, me ? pendingVisits(db, myId, now, a.body.atHome === true).catch(() => null) : null]); // ring: a guest at my intercom (worker/visit.js)
  const msgs = rows.results.reverse().map(r => msgOut(r, myId));
  if (other && msgs.length) { // reading a thread marks it read
    const last = msgs[msgs.length - 1].id;
    ctx.waitUntil(db.prepare('INSERT INTO chat_reads (tg_id, room, last_id) VALUES (?, ?, ?) ON CONFLICT(tg_id, room) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)').bind(myId, room, last).run());
    delete unread.by[other.name]; unread.total = Object.values(unread.by).reduce((s, n) => s + n, 0);
  }
  const h = me && home(me.home);
  return H.json({ msgs, room: room0, district: h && h.district || null, unread: unread.total, threads: unread.by, player: !!me, ...visits, ...(other ? { with: { n: other.name, look: look(other.look) } } : {}) });
}
async function unreadDm(db, id) {
  const r = await db.prepare(`SELECT pl.name, COUNT(*) AS n FROM chat_messages m JOIN players pl ON pl.tg_id = m.from_id
    LEFT JOIN chat_reads rd ON rd.tg_id = ?1 AND rd.room = m.room
    WHERE m.to_id = ?1 AND m.hidden = 0 AND m.id > COALESCE(rd.last_id, 0) AND pl.active = 1
    AND NOT EXISTS (SELECT 1 FROM ignores i WHERE i.from_id = ?1 AND i.to_id = m.from_id)
    AND NOT EXISTS (SELECT 1 FROM chat_reports r WHERE r.msg_id = m.id AND r.reporter_id = ?1)
    GROUP BY m.from_id LIMIT 50`).bind(id).all();
  const by = {}; let total = 0;
  for (const x of r.results) { by[x.name] = x.n; total += x.n; }
  return { total, by };
}
// POST { initData } -> my private threads, newest first
async function chatThreads(request, env, H) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, id = a.u.id;
  const rows = (await db.prepare(`SELECT m.room, MAX(m.id) AS last FROM chat_messages m WHERE (m.from_id = ?1 OR (m.to_id = ?1 AND m.hidden = 0)) AND m.to_id IS NOT NULL
    GROUP BY m.room ORDER BY last DESC LIMIT 40`).bind(id).all()).results;
  if (!rows.length) return H.json({ threads: [] });
  const ids = rows.map(r => r.last);
  const [msgs, unread] = await Promise.all([
    db.prepare(`SELECT m.id, m.room, m.text, m.ts, m.from_id, m.to_id FROM chat_messages m WHERE m.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all(),
    unreadDm(db, id),
  ]);
  const others = [...new Set(msgs.results.map(m => m.from_id === id ? m.to_id : m.from_id))];
  const pl = others.length ? (await db.prepare(`SELECT tg_id, name, look FROM players WHERE active = 1 AND tg_id IN (${others.map(() => '?').join(',')})
    AND tg_id NOT IN (SELECT to_id FROM ignores WHERE from_id = ?)`).bind(...others, id).all()).results : [];
  const byId = new Map(pl.map(p => [p.tg_id, p]));
  const threads = [];
  for (const m of msgs.results.sort((x, y) => y.id - x.id)) {
    const o = byId.get(m.from_id === id ? m.to_id : m.from_id); if (!o) continue;
    threads.push({ n: o.name, look: look(o.look), x: m.text, t: m.ts, me: m.from_id === id ? 1 : 0, u: unread.by[o.name] || 0 });
  }
  return H.json({ threads });
}
// POST { initData, room: 'city' | 'district' | 'dm', to?: name, text }
async function chatSend(request, env, ctx, H) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, now = Date.now(), me = a.me;
  let text = cleanText(a.body.text);
  if (!text) return ERR(H, 'empty', 400);
  const kind = String(a.body.room || 'city');
  const lim = await db.prepare(`SELECT COALESCE(SUM(ts > ?), 0) AS g, COALESCE(SUM(ts > ?), 0) AS m, COUNT(*) AS d,
    COUNT(DISTINCT CASE WHEN to_id IS NOT NULL THEN to_id END) AS p FROM chat_messages WHERE from_id = ? AND ts > ?`).bind(now - CHAT_LIMITS.gap, now - 60e3, me.tg_id, now - 864e5).first();
  if (lim.g > 0 || lim.m >= CHAT_LIMITS.min) return ERR(H, 'too fast', 429);
  if (lim.d >= CHAT_LIMITS.day) return ERR(H, 'day limit', 429);
  let room = 'city', to = null, hidden = 0;
  if (kind === 'district') { room = districtRoom(home(me.home)); if (!room) return ERR(H, 'no district', 400); }
  else if (kind === 'dm') {
    to = await target(db, a.body.to);
    if (!to) return ERR(H, 'no such player', 404);
    if (to.tg_id === me.tg_id) return ERR(H, 'self', 400);
    room = dmRoom(me.tg_id, to.tg_id);
    const ign = await ignoredEither(db, me.tg_id, to.tg_id);
    if (ign.includes(me.tg_id)) return ERR(H, 'you ignore', 403);
    if (ign.includes(to.tg_id)) hidden = 2; // they ignore me: it looks sent, nothing arrives
    if (!hidden) {
      const known = await db.prepare('SELECT 1 AS x FROM chat_messages WHERE room = ? LIMIT 1').bind(room).first();
      if (!known && lim.p >= CHAT_LIMITS.newDm) return ERR(H, 'too many people', 429);
    }
  } else if (kind !== 'city') return ERR(H, 'bad room', 400);
  if (kind !== 'dm') text = maskBad(text);
  const same = await db.prepare('SELECT text FROM chat_messages WHERE from_id = ? AND room = ? AND ts > ? ORDER BY id DESC LIMIT 1').bind(me.tg_id, room, now - 60e3).first();
  if (same && same.text === text) return ERR(H, 'repeat', 429);
  const r = await db.prepare('INSERT INTO chat_messages (room, from_id, to_id, text, ts, hidden) VALUES (?, ?, ?, ?, ?, ?)').bind(room, me.tg_id, to ? to.tg_id : null, text, now, hidden).run();
  const id = r.meta && r.meta.last_row_id;
  ctx.waitUntil(touchSeen(db, me.tg_id, now));
  if (to && !hidden) ctx.waitUntil(dmNotify(env, H, me, to, room, now));
  return H.json({ ok: true, msg: { id, n: me.name, look: look(me.look), x: text, t: now, me: 1 } });
}
// a bot message about a new private message: only if they are not in the app now, allowed the bot,
// did not /mute, and at most once per thread per 30 minutes
async function dmNotify(env, H, me, to, room, now) {
  if (!env.BOT_TOKEN) return;
  const db = env.DB;
  const [p, seen] = await Promise.all([
    db.prepare('SELECT mute, bot_ok FROM social_prefs WHERE tg_id = ?').bind(to.tg_id).first(),
    db.prepare('SELECT ts FROM chat_seen WHERE tg_id = ?').bind(to.tg_id).first(),
  ]);
  if (!p || p.mute || !p.bot_ok || (seen && now - seen.ts < AWAY)) return;
  const c = await db.prepare(`INSERT INTO chat_reads (tg_id, room, last_id, ping) VALUES (?, ?, 0, ?)
    ON CONFLICT(tg_id, room) DO UPDATE SET ping = excluded.ping WHERE chat_reads.ping < ?`).bind(to.tg_id, room, now, now - PING_GAP).run();
  if (!c.meta || !c.meta.changes) return;
  const r = await H.tg(env, 'sendMessage', { chat_id: to.tg_id, text: `💬 ${me.name} пишет тебе в Mini KR.\n\nОтветить можно в городе.\nНе присылать уведомления: /mute`,
    reply_markup: { inline_keyboard: [[{ text: '💬 Открыть чат', web_app: { url: H.appUrl(env) + '?dm=' + encodeURIComponent(me.name) } }]] } });
  if (!r.ok && r.error_code === 403) await db.prepare('UPDATE social_prefs SET bot_ok = 0 WHERE tg_id = ?').bind(to.tg_id).run();
}
// POST { initData, id } — "пожаловаться": hidden for me at once, for everyone after a few reports
async function chatReport(request, env, H) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, id = +a.body.id | 0;
  const m = await db.prepare('SELECT id, from_id, room, to_id FROM chat_messages WHERE id = ?').bind(id).first();
  if (!m || m.from_id === a.me.tg_id) return ERR(H, 'no message', 404);
  if (m.to_id != null && m.to_id !== a.me.tg_id) return ERR(H, 'no message', 404); // somebody else's thread
  await db.prepare('INSERT OR IGNORE INTO chat_reports (msg_id, reporter_id, ts) VALUES (?, ?, ?)').bind(id, a.me.tg_id, Date.now()).run();
  const n = await db.prepare('SELECT COUNT(*) AS n FROM chat_reports WHERE msg_id = ?').bind(id).first();
  if (n.n >= CHAT_LIMITS.reportsToHide) await db.prepare('UPDATE chat_messages SET hidden = 1 WHERE id = ?').bind(id).run();
  return H.json({ ok: true });
}

// ---------------------------------------------------------------- hangouts
const poiOut = s => { try { return JSON.parse(s); } catch { return null; } };
export function cleanPoi(p, kind) {
  if (!p || typeof p !== 'object') return null;
  const x = p.x, y = p.y;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const n = cleanText(p.n, 40) || (kind === 'walk' ? 'парк' : 'кафе');
  const o = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, n: n.replace(/\s*\d+[а-яa-z]?\s*$/i, '').trim() || n }; // a name, never a house number
  if (typeof p.b === 'string' && /^\d{1,4}_\d{1,4}:\d{1,6}$/.test(p.b)) o.b = p.b; // the cafe's building on the map
  return o;
}
const kyivHourAt = ms => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: 'numeric', hourCycle: 'h23' }).format(new Date(ms));
const hhmm = ms => new Intl.DateTimeFormat('ru', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
function whenText(ms, now) {
  const days = kyivTime(ms).day - kyivTime(now).day;
  const d = days === 0 ? 'сегодня' : days === 1 ? 'завтра' : '';
  return (d ? d + ' ' : '') + 'в ' + hhmm(ms);
}
// the end of a hangout: the meeting, then roughly the walk home (the client walks the real path)
const hgEnd = (h, hA) => h.at + h.dur * 60e3 + Math.min(40 * 60e3, (hA || 1200) / WALK_SPEED * 1000);
// POST { initData, to, kind, at, poi: { x, y, n } }
async function hgInvite(request, env, ctx, H) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, now = Date.now(), me = a.me, b = a.body;
  const K = HG_KIND[b.kind]; if (!K) return ERR(H, 'bad kind', 400);
  const at = Math.round(+b.at / 60e3) * 60e3;
  if (!(at - now >= HG_LIMITS.minAhead - 60e3 && at - now <= HG_LIMITS.maxAhead)) return ERR(H, 'bad time', 400);
  if (b.kind === 'drink') { const hr = kyivHourAt(at); if (hr < 12 || hr >= 23) return ERR(H, 'drink hours', 400); }
  else { const hr = kyivHourAt(at); if (hr < 7 || hr >= 23) return ERR(H, 'day hours', 400); }
  const to = await target(db, b.to);
  if (!to) return ERR(H, 'no such player', 404);
  if (to.tg_id === me.tg_id) return ERR(H, 'self', 400);
  const hA = home(me.home), hB = home(to.home), poi = cleanPoi(b.poi, b.kind);
  if (!hA || !hB) return ERR(H, 'no home', 400);
  if (!poi || Math.min(Math.hypot(poi.x - hA.x, poi.y - hA.y), Math.hypot(poi.x - hB.x, poi.y - hB.y)) > HG_LIMITS.maxDist || Math.max(Math.hypot(poi.x - hA.x, poi.y - hA.y), Math.hypot(poi.x - hB.x, poi.y - hB.y)) > HG_LIMITS.farDist) return ERR(H, 'too far', 400); // near one of the two homes, anywhere in the city
  const [ign, cnt, busy] = await Promise.all([
    ignoredEither(db, me.tg_id, to.tg_id),
    db.prepare(`SELECT COUNT(*) AS d, COALESCE(SUM(to_id = ? AND status = 'pending' AND at > ?), 0) AS p FROM hangouts WHERE from_id = ? AND created > ?`).bind(to.tg_id, now, me.tg_id, now - 864e5).first(),
    busyAt(db, me.tg_id, at, K.dur),
  ]);
  if (ign.includes(me.tg_id)) return ERR(H, 'you ignore', 403);
  if (cnt.d >= HG_LIMITS.day) return ERR(H, 'day limit', 429);
  if (cnt.p > 0) return ERR(H, 'already invited', 429);
  if (busy) return ERR(H, 'busy', 409);
  const status = ign.includes(to.tg_id) ? 'swallowed' : 'pending';
  const r = await db.prepare('INSERT INTO hangouts (from_id, to_id, kind, at, dur, poi, status, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(me.tg_id, to.tg_id, b.kind, at, K.dur, JSON.stringify(poi), status, now).run();
  const id = r.meta && r.meta.last_row_id;
  if (status === 'pending') ctx.waitUntil(hgNotifyInvite(env, H, { id, kind: b.kind, at, poi }, me, to, now));
  return H.json({ ok: true, id });
}
// does this player already have an accepted hangout around then?
async function busyAt(db, id, at, dur) {
  const r = await db.prepare(`SELECT 1 AS x FROM hangouts WHERE status = 'accepted' AND (from_id = ?1 OR to_id = ?1) AND at < ?2 AND at + dur * 60000 + 3600000 > ?3 LIMIT 1`)
    .bind(id, at + dur * 60e3 + 3600e3, at).first();
  return !!r;
}
async function botOk(db, id) { const p = await db.prepare('SELECT mute, bot_ok FROM social_prefs WHERE tg_id = ?').bind(id).first(); return !!(p && !p.mute && p.bot_ok); }
async function hgNotifyInvite(env, H, h, me, to, now) {
  if (!env.BOT_TOKEN || !(await botOk(env.DB, to.tg_id))) return;
  const K = HG_KIND[h.kind];
  await H.tg(env, 'sendMessage', { chat_id: to.tg_id, text: `${K.e} ${me.name} ${K.verb}: «${h.poi.n}», ${whenText(h.at, now)}.\n\nНе присылать такие сообщения: /mute`,
    reply_markup: { inline_keyboard: [[{ text: '✅ Пойду', callback_data: 'hg:y:' + h.id }, { text: 'Не смогу', callback_data: 'hg:n:' + h.id }], [{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) + '?hg=' + h.id } }]] } });
}
// accept / decline (from the app or the bot's buttons); returns an error string or null
async function hgAnswerCore(env, ctx, H, myId, id, yes) {
  const db = env.DB, now = Date.now();
  const h = await db.prepare('SELECT * FROM hangouts WHERE id = ?').bind(id).first();
  if (!h || h.to_id !== myId) return 'no such hangout';
  if (h.status !== 'pending') return h.status === 'accepted' ? 'already' : 'gone';
  if (h.at < now) return 'late';
  // Both calendars must still be free when the answer is written.
  const c = yes
    ? await db.prepare(`UPDATE hangouts SET status = 'accepted', answered = ?1 WHERE id = ?2 AND status = 'pending'
        AND NOT EXISTS (SELECT 1 FROM hangouts WHERE status = 'accepted' AND (from_id IN (?3, ?4) OR to_id IN (?3, ?4))
          AND at < ?5 AND at + dur * 60000 + 3600000 > ?6)`).bind(now, id, h.from_id, myId, h.at + h.dur * 60e3 + 3600e3, h.at).run()
    : await db.prepare("UPDATE hangouts SET status = 'declined', answered = ? WHERE id = ? AND status = 'pending'").bind(now, id).run();
  if (!c.meta || !c.meta.changes) {
    const cur = await db.prepare('SELECT status FROM hangouts WHERE id = ?').bind(id).first();
    return cur && cur.status === 'pending' ? 'busy' : 'gone';
  }
  pulseMem = null;
  const [from, to] = await Promise.all([
    db.prepare('SELECT tg_id, name FROM players WHERE tg_id = ?').bind(h.from_id).first(),
    db.prepare('SELECT tg_id, name FROM players WHERE tg_id = ?').bind(h.to_id).first(),
  ]);
  if (from && to && env.BOT_TOKEN) ctx.waitUntil((async () => {
    if (!(await botOk(db, from.tg_id))) return;
    const K = HG_KIND[h.kind], poi = poiOut(h.poi) || { n: 'кафе' };
    await H.tg(env, 'sendMessage', { chat_id: from.tg_id, text: yes ? `${K.e} ${to.name} идёт с тобой: «${poi.n}», ${whenText(h.at, now)}. Ваши герои сами дойдут туда к этому времени.` : `${to.name} в этот раз не сможет (${K.title.toLowerCase()}). Позови в другой раз!`,
      reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } });
  })());
  return null;
}
async function hgAnswer(request, env, ctx, H, url) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const e = await hgAnswerCore(env, ctx, H, a.me.tg_id, +a.body.id | 0, !!a.body.yes);
  if (e) return ERR(H, e, e === 'no such hangout' ? 404 : 409);
  pulseMem = null; ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/life/pulse')));
  return H.json({ ok: true });
}
// POST { initData, id } — either side calls it off
async function hgCancel(request, env, ctx, H, url) {
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, id = +a.body.id | 0, myId = a.me.tg_id, now = Date.now();
  const h = await db.prepare('SELECT * FROM hangouts WHERE id = ?').bind(id).first();
  if (!h || (h.from_id !== myId && h.to_id !== myId)) return ERR(H, 'no such hangout', 404);
  if (!['pending', 'accepted', 'swallowed'].includes(h.status) || h.at < now) return ERR(H, 'gone', 409);
  const c = await db.prepare("UPDATE hangouts SET status = 'cancelled', answered = ? WHERE id = ? AND status = ?").bind(now, id, h.status).run();
  if (!c.meta || !c.meta.changes) return ERR(H, 'gone', 409);
  const other = h.from_id === myId ? h.to_id : h.from_id;
  if (h.status === 'accepted' && env.BOT_TOKEN) ctx.waitUntil((async () => {
    if (await botOk(db, other)) await H.tg(env, 'sendMessage', { chat_id: other, text: `${a.me.name} отменяет встречу (${HG_KIND[h.kind].title.toLowerCase()}, ${whenText(h.at, now)}).` });
  })());
  pulseMem = null; ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/life/pulse')));
  return H.json({ ok: true });
}
// POST { initData } — my invitations, plans, finished hangouts (summaries) and my needs
async function hgMine(request, env, ctx, H) {
  const a = await auth(request, env, H, false); if (a.err) return a.err;
  if (!a.me) return H.json({ player: false, items: [], needs: null });
  const db = env.DB, now = Date.now(), id = a.me.tg_id;
  const rows = (await db.prepare(`SELECT h.*, pa.name AS na, pa.look AS la, pb.name AS nb, pb.look AS lb FROM hangouts h
    JOIN players pa ON pa.tg_id = h.from_id JOIN players pb ON pb.tg_id = h.to_id
    WHERE (h.from_id = ?1 OR (h.to_id = ?1 AND h.status != 'swallowed')) AND h.at > ?2
    AND NOT (h.status IN ('pending', 'swallowed') AND h.at < ?3) AND NOT (h.status IN ('declined', 'cancelled') AND h.answered < ?4)
    AND (h.fin & CASE WHEN h.from_id = ?1 THEN 1 ELSE 2 END) = 0
    ORDER BY h.at LIMIT 30`).bind(id, now - 864e5, now, now - 6 * 3600e3).all()).results; // the filters below, in SQL first, so LIMIT counts only what is shown
  const items = [], seen = [];
  for (const h of rows) {
    const mine = h.from_id === id, status = h.status === 'swallowed' ? 'pending' : h.status;
    const end = hgEnd(h);
    const done = status === 'accepted' && end < now;
    if (status === 'pending' && h.at < now) continue; // nobody answered in time
    if ((status === 'declined' || status === 'cancelled') && h.answered < now - 6 * 3600e3) continue;
    const bit = mine ? 1 : 2;
    if (done && (h.fin & bit)) continue; // the summary was shown
    if (done) seen.push(db.prepare('UPDATE hangouts SET fin = fin | ? WHERE id = ?').bind(bit, h.id));
    items.push({ id: h.id, k: h.kind, at: h.at, dur: h.dur, poi: poiOut(h.poi), st: done ? 'done' : status, mine: mine ? 1 : 0,
      n: mine ? h.nb : h.na, look: look(mine ? h.lb : h.la), when: whenText(h.at, now) });
  }
  if (seen.length) ctx.waitUntil(db.batch(seen));
  const ev = await loadEvents(db, [id], now);
  const needs = needsAt(a.me.name, now, ev.get(id) || []);
  return H.json({ player: true, items, needs, mood: moodOf(needs, asleepAt(a.me.name, now)) });
}
// social events of the last day for the needs: chat lines, private messages, greetings, met hangouts
async function loadEvents(db, ids, now) {
  const from = now - 25 * 3600e3, out = new Map(), add = (id, t, k, n = 1) => { let l = out.get(id); if (!l) out.set(id, l = []); l.push({ t, k, n }); };
  const one = ids && ids.length === 1 ? ids[0] : null, w = one != null ? ' AND (from_id = ?2 OR to_id = ?2)' : '';
  const bind = (s) => one != null ? s.bind(from, one) : s.bind(from);
  await ensureHome(db);
  const [ch, pk, hg, sales, acts, ou] = await Promise.all([
    bind(db.prepare(`SELECT from_id, to_id, ts / 1800000 AS s, COUNT(*) AS n FROM chat_messages WHERE ts > ?1 AND hidden = 0${w} GROUP BY from_id, to_id, s`)).all(),
    bind(db.prepare(`SELECT from_id, to_id, ts / 1800000 AS s, COUNT(*) AS n FROM pokes WHERE ts > ?1 AND seen < 2${w} GROUP BY from_id, to_id, s`)).all().catch(() => ({ results: [] })),
    bind(db.prepare(`SELECT from_id, to_id, kind, at, dur FROM hangouts WHERE status = 'accepted' AND at > ?1${w}`)).all(),
    bind(db.prepare(`SELECT tg_id, ts FROM shop_sales WHERE food = 1 AND ts > ?1${one != null ? ' AND tg_id = ?2' : ''}`)).all().catch(() => ({ results: [] })),
    bind(db.prepare(`SELECT tg_id, k, ts FROM home_acts WHERE ts > ?1${one != null ? ' AND tg_id = ?2' : ''}`)).all(),
    (one != null ? db.prepare('SELECT tg_id, ts FROM outings WHERE ts > ?1 AND tg_id = ?2').bind(from, one) : db.prepare('SELECT tg_id, ts FROM outings WHERE ts > ?1').bind(from)).all().catch(() => ({ results: [] })), // no table yet: nobody has walked
  ]);
  for (const r of ch.results) { const t = r.s * 1800000 + 1; add(r.from_id, t, r.to_id == null ? 'chat' : 'dm', r.n); if (r.to_id != null) add(r.to_id, t, 'dm', r.n); }
  for (const r of pk.results) { const t = r.s * 1800000 + 1; add(r.from_id, t, 'poke', r.n); add(r.to_id, t, 'poke', r.n); }
  for (const r of sales.results) add(r.tg_id, r.ts, 'shop');
  for (const r of acts.results) add(r.tg_id, r.ts, 'home_' + r.k);
  for (const r of ou.results) add(r.tg_id, r.ts, 'outing');
  for (const r of hg.results) { const t = r.at + r.dur * 60e3; if (t <= now) { add(r.from_id, t, r.kind); add(r.to_id, t, r.kind); } }
  return out;
}
// GET — public, cached: hangouts happening around now (both characters walk there and sit together on
// everyone's map) and every player's mood emoji
let pulseMem = null; // the Cache API does nothing on workers.dev: an in-isolate copy keeps the needs maths rare
async function pulse(env, ctx, H, url) {
  const cache = caches.default, key = new Request(url.origin + '/api/life/pulse'), now = Date.now();
  if (pulseMem && now - pulseMem.t < 45e3) return H.json(pulseMem.body, 200, { 'cache-control': 'public, max-age=45' });
  const hit = await cache.match(key); if (hit) return hit;
  const db = env.DB;
  const [hg, pl] = await Promise.all([
    db.prepare(`SELECT h.id, h.kind, h.at, h.dur, h.poi, pa.name AS a, pb.name AS b FROM hangouts h JOIN players pa ON pa.tg_id = h.from_id JOIN players pb ON pb.tg_id = h.to_id
      WHERE h.status = 'accepted' AND h.at > ? AND h.at < ? AND pa.active = 1 AND pb.active = 1 ORDER BY h.at LIMIT 100`).bind(now - 4 * 3600e3, now + 6 * 3600e3).all(),
    db.prepare('SELECT tg_id, name FROM players WHERE active = 1 AND home IS NOT NULL ORDER BY checked_at DESC LIMIT 400').all(),
  ]);
  const ev = await loadEvents(db, null, now);
  const moods = {};
  for (const p of pl.results) moods[p.name] = moodOf(needsAt(p.name, now, ev.get(p.tg_id) || []), asleepAt(p.name, now));
  const body = { t: now, hg: hg.results.map(h => ({ id: h.id, k: h.kind, at: h.at, dur: h.dur, poi: poiOut(h.poi), a: h.a, b: h.b })), moods };
  pulseMem = { t: now, body };
  const res = H.json(body, 200, { 'cache-control': 'public, max-age=45' });
  ctx.waitUntil(cache.put(key, res.clone()));
  ctx.waitUntil(hgSummaries(env, H).catch(e => console.error('hg summaries', e)));
  return res;
}
// a bot message to both after a hangout: "Вы с Олей выпили кофе в «…» ☕"
async function hgSummaries(env, H) {
  if (!env.BOT_TOKEN) return;
  const db = env.DB, now = Date.now();
  const rows = (await db.prepare(`SELECT h.id, h.kind, h.at, h.dur, h.poi, h.from_id, h.to_id, pa.name AS a, pb.name AS b FROM hangouts h
    JOIN players pa ON pa.tg_id = h.from_id JOIN players pb ON pb.tg_id = h.to_id
    WHERE h.status = 'accepted' AND h.fin & 4 = 0 AND h.at > ? AND h.at + h.dur * 60000 + 1800000 < ? LIMIT 10`).bind(now - 864e5, now).all()).results;
  for (const h of rows) {
    const c = await db.prepare('UPDATE hangouts SET fin = fin | 4 WHERE id = ? AND fin & 4 = 0').bind(h.id).run();
    if (!c.meta || !c.meta.changes) continue;
    const K = HG_KIND[h.kind], poi = poiOut(h.poi) || { n: 'кафе' }, where = h.kind === 'walk' ? `— ${poi.n}` : `в «${poi.n}»`;
    for (const [id, other] of [[h.from_id, h.b], [h.to_id, h.a]]) {
      if (await botOk(db, id)) await H.tg(env, 'sendMessage', { chat_id: id, text: `${K.e} Ты и ${other} ${K.done} ${where}. Общение и настроение героя подросли!` });
    }
  }
}
// the bot's inline buttons under an invitation
export async function lifeCallback(cq, env, ctx, H) {
  const m = /^hg:([yn]):(\d{1,12})$/.exec(String(cq.data || ''));
  if (!m) return H.tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
  await ensureLife(env.DB);
  const me = await env.DB.prepare('SELECT tg_id, active FROM players WHERE tg_id = ?').bind(cq.from && cq.from.id).first();
  const e = me && me.active ? await hgAnswerCore(env, ctx, H, me.tg_id, +m[2], m[1] === 'y') : 'no player';
  const txt = !e ? (m[1] === 'y' ? 'Договорились! Герои встретятся в назначенное время ✅' : 'Хорошо, передам, что не получится')
    : e === 'busy' ? 'В это время у тебя уже есть встреча' : e === 'late' ? 'Это время уже прошло' : e === 'already' ? 'Уже договорились' : 'Приглашение больше не действует';
  await H.tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: txt });
  if (!e && cq.message) await H.tg(env, 'editMessageReplyMarkup', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } });
}

// ---------------------------------------------------------------- router + cron
export async function lifeRoute(request, env, ctx, url, H) {
  await ensureLife(env.DB);
  const p = url.pathname, post = request.method === 'POST';
  if (p === '/api/life/pulse' && request.method === 'GET') return pulse(env, ctx, H, url);
  if (!post) return ERR(H, 'not found', 404);
  if (p === '/api/chat/poll') return chatPoll(request, env, ctx, H);
  if (p === '/api/chat/send') return chatSend(request, env, ctx, H);
  if (p === '/api/chat/threads') return chatThreads(request, env, H);
  if (p === '/api/chat/report') return chatReport(request, env, H);
  if (p === '/api/hangout/invite') return hgInvite(request, env, ctx, H);
  if (p === '/api/hangout/answer') return hgAnswer(request, env, ctx, H, url);
  if (p === '/api/hangout/cancel') return hgCancel(request, env, ctx, H, url);
  if (p === '/api/hangout/mine') return hgMine(request, env, ctx, H);
  return ERR(H, 'not found', 404);
}
export async function lifeCron(env, H) {
  const db = env.DB; await ensureLife(db);
  const now = Date.now();
  await Promise.all([ensureHome(db), ensureVisits(db)]);
  await db.batch([
    db.prepare('DELETE FROM visits WHERE ts < ?').bind(now - 7 * 864e5),
    db.prepare('DELETE FROM flat_hosts WHERE ts < ?').bind(now - 864e5),
    db.prepare('DELETE FROM home_acts WHERE ts < ?').bind(now - 2 * 864e5),
    db.prepare("DELETE FROM chat_messages WHERE to_id IS NULL AND ts < ?").bind(now - KEEP.room),
    db.prepare("DELETE FROM chat_messages WHERE to_id IS NOT NULL AND ts < ?").bind(now - KEEP.dm),
    db.prepare('DELETE FROM chat_reports WHERE ts < ?').bind(now - KEEP.dm),
    db.prepare('DELETE FROM hangouts WHERE at < ?').bind(now - KEEP.hangout),
    db.prepare('DELETE FROM chat_seen WHERE ts < ?').bind(now - KEEP.dm),
  ]);
  await hgSummaries(env, H);
}
