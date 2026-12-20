// The admin panel's API (/api/adm/*, page public/admin.html). Access: the SYNC_TOKEN as a bearer, or Telegram
// initData (header x-tg-init) of a user whose id is in the ADMIN_IDS var ("123,456") or username in ADMIN_USERS.
// In Telegram: /admin to the bot answers an admin with a button that opens this panel as a Mini App.
// Private chats are not readable here: only the city room and messages someone reported.
const DAY = 864e5;
const READ_SQL = /^\s*(select|with|pragma|explain)\b/i, WRITE_WORD = /\b(insert|update|delete|drop|alter|create|replace|attach|detach|vacuum|reindex)\b/i;

// a Telegram user (from signed initData or a bot update) on the ADMIN_IDS list, or on ADMIN_USERS ("name,name", @-less usernames)
export function isAdminUser(env, u) {
  if (!u) return false;
  const ids = String(env.ADMIN_IDS || '').split(',').map(s => +s.trim()).filter(Boolean);
  const names = String(env.ADMIN_USERS || '').split(',').map(s => s.trim().replace(/^@/, '').toLowerCase()).filter(Boolean);
  return ids.includes(u.id) || (!!u.username && names.includes(String(u.username).toLowerCase()));
}
async function isAdmin(request, env, H) {
  if (H.authorized(request, env)) return true;
  if (!env.ADMIN_IDS && !env.ADMIN_USERS) return false;
  return isAdminUser(env, await H.tgUser(request.headers.get('x-tg-init') || '', env));
}
const all = async (db, sql, ...b) => (await db.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || [];
const one = async (db, sql, ...b) => (await db.prepare(sql).bind(...b).first().catch(() => null)) || {};
const home = h => { try { const o = JSON.parse(h); return o && { street: o.street, district: o.district, floor: o.floor + 1, levels: o.levels, x: o.x, y: o.y }; } catch { return null; } }; // no house numbers, even here
const perDay = (rows, days, now) => { const out = new Array(days).fill(0); for (const r of rows) { const d = Math.floor((now - r.ts) / DAY); if (d >= 0 && d < days) out[days - 1 - d] += r.n || 1; } return out; };

async function stats(env) {
  const db = env.DB, now = Date.now(), d30 = now - 30 * DAY;
  const [c, joins, msgs, sales, outs, quests, online, top, reps] = await Promise.all([
    one(db, `SELECT (SELECT count(*) FROM players) players, (SELECT count(*) FROM players WHERE active = 1) active,
      (SELECT count(*) FROM players WHERE home IS NOT NULL) housed, (SELECT count(*) FROM presence WHERE ts > ?1) online,
      (SELECT count(*) FROM presence WHERE ts > ?2) dau, (SELECT count(*) FROM presence WHERE ts > ?3) wau,
      (SELECT COALESCE(sum(coins),0) FROM wallets) coins, (SELECT count(*) FROM cars) cars,
      (SELECT count(*) FROM chat_messages) msgs, (SELECT count(DISTINCT msg_id) FROM chat_reports r JOIN chat_messages m ON m.id = r.msg_id WHERE m.hidden = 0) reports,
      (SELECT count(*) FROM visits) visits, (SELECT count(*) FROM hangouts) hangouts, (SELECT count(*) FROM social_prefs s JOIN players p ON p.tg_id = s.tg_id WHERE p.active = 1 AND s.bot_ok = 1 AND s.mute = 0) reachable`,
      now - 120e3, now - DAY, now - 7 * DAY),
    all(db, 'SELECT joined_at ts FROM players WHERE joined_at > ?', d30),
    all(db, 'SELECT ts FROM chat_messages WHERE ts > ?', d30),
    all(db, 'SELECT ts FROM shop_sales WHERE ts > ?', d30),
    all(db, 'SELECT ts FROM outings WHERE ts > ?', d30),
    all(db, 'SELECT ts FROM quests_done WHERE ts > ?', d30),
    all(db, 'SELECT p.tg_id id, p.name, p.x, p.y, p.mode, p.veh, p.ts FROM presence p WHERE p.ts > ? ORDER BY p.ts DESC LIMIT 200', now - 15 * 60e3),
    all(db, 'SELECT p.name, w.coins FROM wallets w JOIN players p ON p.tg_id = w.tg_id ORDER BY w.coins DESC LIMIT 8'),
    all(db, 'SELECT key, value FROM meta'),
  ]);
  return { now, counts: c, series: { joins: perDay(joins, 30, now), msgs: perDay(msgs, 30, now), sales: perDay(sales, 30, now), outings: perDay(outs, 30, now), quests: perDay(quests, 30, now) }, online, top, meta: reps };
}

async function players(env, url) {
  const q = (url.searchParams.get('q') || '').trim();
  const rows = await all(env.DB, `SELECT p.tg_id id, p.name, p.home, p.joined_at joined, p.moved_at moved, p.active, p.checked_at checked,
      w.coins, c.model car, pr.ts seen, pr.mode, s.bot_ok, s.mute,
      (SELECT count(*) FROM chat_messages m WHERE m.from_id = p.tg_id) msgs
    FROM players p LEFT JOIN wallets w ON w.tg_id = p.tg_id LEFT JOIN cars c ON c.tg_id = p.tg_id LEFT JOIN presence pr ON pr.tg_id = p.tg_id LEFT JOIN social_prefs s ON s.tg_id = p.tg_id
    WHERE ?1 = '' OR p.name LIKE '%' || ?1 || '%' OR CAST(p.tg_id AS TEXT) = ?1 ORDER BY COALESCE(pr.ts, p.joined_at) DESC LIMIT 500`, q);
  return rows.map(r => ({ ...r, home: home(r.home) }));
}

async function player(env, id) {
  const db = env.DB, p = await one(db, 'SELECT tg_id id, name, look, home, joined_at joined, moved_at moved, active, pois FROM players WHERE tg_id = ?', id);
  if (!p.id) return null;
  const [w, car, pr, outs, quests, sales, msgs, visits, friends, flat] = await Promise.all([
    one(db, 'SELECT coins, ts FROM wallets WHERE tg_id = ?', id), one(db, 'SELECT model, col, x, y FROM cars WHERE tg_id = ?', id),
    one(db, 'SELECT x, y, mode, veh, ts FROM presence WHERE tg_id = ?', id),
    all(db, 'SELECT ts, kind FROM outings WHERE tg_id = ? ORDER BY ts DESC LIMIT 20', id),
    all(db, 'SELECT day, q, ts FROM quests_done WHERE tg_id = ? ORDER BY ts DESC LIMIT 20', id),
    all(db, 'SELECT ts, food FROM shop_sales WHERE tg_id = ? ORDER BY ts DESC LIMIT 20', id),
    all(db, "SELECT id, text, ts, hidden FROM chat_messages WHERE from_id = ? AND room = 'city' ORDER BY id DESC LIMIT 30", id),
    all(db, 'SELECT v.st, v.ts, g.name guest, h.name host FROM visits v LEFT JOIN players g ON g.tg_id = v.guest LEFT JOIN players h ON h.tg_id = v.host WHERE v.guest = ?1 OR v.host = ?1 ORDER BY v.ts DESC LIMIT 15', id),
    all(db, 'SELECT p.name, n.ts FROM neighbours n JOIN players p ON p.tg_id = n.to_id WHERE n.from_id = ? ORDER BY n.ts DESC LIMIT 30', id),
    one(db, 'SELECT month, ts, length(patch) size FROM flats WHERE tg_id = ?', id),
  ]);
  return { ...p, look: JSON.parse(p.look || 'null'), home: home(p.home), pois: undefined, wallet: w, car: car.model ? car : null, presence: pr.ts ? pr : null, outings: outs, quests, sales, msgs, visits, friends, flat: flat.ts ? flat : null };
}

async function act(request, env, ctx, H, url) {
  const db = env.DB, b = await request.json().catch(() => null) || {}, id = +b.id;
  const p = id ? await one(db, 'SELECT tg_id, name FROM players WHERE tg_id = ?', id) : {};
  if (!p.tg_id) return H.json({ error: 'no such player' }, 404);
  const purge = () => ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
  switch (b.act) {
    case 'coins': { // add (or take with a negative delta), never below zero
      const d = Math.round(+b.delta || 0); if (!d || Math.abs(d) > 1e6) return H.json({ error: 'bad delta' }, 400);
      await db.prepare('INSERT INTO wallets (tg_id, coins, ts) VALUES (?1, MAX(0, ?2), ?3) ON CONFLICT(tg_id) DO UPDATE SET coins = MAX(0, coins + ?2), ts = ?3').bind(id, d, Date.now()).run();
      return H.json({ ok: true, coins: (await one(db, 'SELECT coins FROM wallets WHERE tg_id = ?', id)).coins });
    }
    case 'active': await db.prepare('UPDATE players SET active = ? WHERE tg_id = ?').bind(b.on ? 1 : 0, id).run(); purge(); return H.json({ ok: true });
    case 'rename': {
      const n = String(b.name || '').trim(); if (!/^[\p{L}\p{N} ._-]{2,16}$/u.test(n)) return H.json({ error: 'bad name' }, 400);
      const r = await db.prepare('UPDATE players SET name = ? WHERE tg_id = ?').bind(n, id).run().catch(() => null); if (!r) return H.json({ error: 'name taken' }, 409);
      await db.prepare('UPDATE presence SET name = ? WHERE tg_id = ?').bind(n, id).run().catch(() => {}); purge(); return H.json({ ok: true });
    }
    case 'unhome': await db.prepare('UPDATE players SET home = NULL WHERE tg_id = ?').bind(id).run(); purge(); return H.json({ ok: true });
    case 'nocar': await db.prepare('DELETE FROM cars WHERE tg_id = ?').bind(id).run(); return H.json({ ok: true });
    case 'remove': await db.batch(['players', 'presence', 'cars', 'arrivals'].map(t => db.prepare(`DELETE FROM ${t} WHERE tg_id = ?`).bind(id))); purge(); return H.json({ ok: true });
    case 'message': {
      const text = String(b.text || '').trim().slice(0, 3000); if (!text) return H.json({ error: 'empty' }, 400);
      const r = await H.tg(env, 'sendMessage', { chat_id: id, text }); return H.json({ ok: !!r.ok, error: r.ok ? undefined : r.description });
    }
  }
  return H.json({ error: 'bad act' }, 400);
}

async function chat(env, url) {
  const rep = url.searchParams.get('reported') === '1', before = +url.searchParams.get('before') || 9e15;
  return all(env.DB, `SELECT m.id, m.room, m.text, m.ts, m.hidden, m.from_id, p.name, (SELECT count(*) FROM chat_reports r WHERE r.msg_id = m.id) reports
    FROM chat_messages m LEFT JOIN players p ON p.tg_id = m.from_id
    WHERE m.id < ?2 AND ${rep ? 'm.id IN (SELECT msg_id FROM chat_reports)' : "m.room = 'city'"} ORDER BY m.id DESC LIMIT 100`, rep ? 1 : 0, before);
}

async function broadcast(request, env, H) { // to every player who allowed the bot to write and did not mute it
  const b = await request.json().catch(() => null) || {}, text = String(b.text || '').trim().slice(0, 3000);
  if (!text) return H.json({ error: 'empty' }, 400);
  const rows = await all(env.DB, 'SELECT p.tg_id FROM players p JOIN social_prefs s ON s.tg_id = p.tg_id WHERE p.active = 1 AND s.bot_ok = 1 AND s.mute = 0 LIMIT 400');
  if (b.dry) return H.json({ ok: true, would: rows.length });
  let sent = 0, failed = 0;
  for (const r of rows) { const x = await H.tg(env, 'sendMessage', { chat_id: r.tg_id, text, ...(b.button ? { reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } } : {}) }); x.ok ? sent++ : failed++; }
  return H.json({ ok: true, sent, failed });
}

async function sql(request, env, H) {
  const b = await request.json().catch(() => null) || {}, q = String(b.q || '').trim().replace(/;\s*$/, '');
  if (!q || q.includes(';')) return H.json({ error: 'one statement, please' }, 400);
  const write = !READ_SQL.test(q) || WRITE_WORD.test(q);
  if (write && !b.write) return H.json({ error: 'this changes data: tick «запись»' }, 400);
  try {
    const t = Date.now(), r = await env.DB.prepare(q).all();
    return H.json({ rows: (r.results || []).slice(0, 1000), total: (r.results || []).length, changes: r.meta && r.meta.changes, ms: Date.now() - t });
  } catch (e) { return H.json({ error: String(e && e.message || e) }, 400); }
}

// the New Year motor rally (public/kr/convoy.js): one row, the latest start; every page plays it from that time
let convoyReady = null;
const ensureConvoy = db => convoyReady || (convoyReady = db.prepare('CREATE TABLE IF NOT EXISTS convoy (id INTEGER PRIMARY KEY, start INTEGER NOT NULL, n INTEGER NOT NULL, seed INTEGER NOT NULL, stop INTEGER)').run().catch(e => { convoyReady = null; throw e; }));
export async function convoyState(env) {
  await ensureConvoy(env.DB);
  const r = await env.DB.prepare('SELECT start, n, seed, stop FROM convoy WHERE id = 1').first();
  const now = Date.now();
  if (!r || now - r.start > 40 * 60e3 || (r.stop && now - r.stop > 15e3)) return { start: null, now };
  return { ...r, now };
}
async function convoyAct(request, env, H) {
  const b = await request.json().catch(() => null) || {};
  await ensureConvoy(env.DB);
  if (b.act === 'start') {
    const n = Math.max(4, Math.min(60, Math.round(+b.n || 30))), start = Date.now() + 2000, seed = (Math.random() * 1e9) | 0;
    await env.DB.prepare('INSERT INTO convoy (id, start, n, seed, stop) VALUES (1, ?, ?, ?, NULL) ON CONFLICT(id) DO UPDATE SET start = excluded.start, n = excluded.n, seed = excluded.seed, stop = NULL').bind(start, n, seed).run();
    return H.json(await convoyState(env));
  }
  if (b.act === 'stop') { await env.DB.prepare('UPDATE convoy SET stop = ? WHERE id = 1 AND stop IS NULL').bind(Date.now()).run(); return H.json(await convoyState(env)); }
  return H.json({ error: 'bad act' }, 400);
}

export async function admRoute(request, env, ctx, url, H) {
  if (!(await isAdmin(request, env, H))) return H.json({ error: 'unauthorized' }, 401);
  const p = url.pathname.slice('/api/adm/'.length), M = request.method;
  if (p === 'whoami') return H.json({ ok: true }); // the game asks whether to show its admin button
  if (p === 'stats' && M === 'GET') return H.json(await stats(env));
  if (p === 'players' && M === 'GET') return H.json(await players(env, url));
  if (p === 'player' && M === 'GET') { const r = await player(env, +url.searchParams.get('id')); return r ? H.json(r) : H.json({ error: 'not found' }, 404); }
  if (p === 'act' && M === 'POST') return act(request, env, ctx, H, url);
  if (p === 'chat' && M === 'GET') return H.json(await chat(env, url));
  if (p === 'chat' && M === 'POST') { // hide / show a message
    const b = await request.json().catch(() => null) || {};
    await env.DB.prepare('UPDATE chat_messages SET hidden = ? WHERE id = ?').bind(b.hide ? 1 : 0, +b.id).run();
    if (!b.hide) await env.DB.prepare('DELETE FROM chat_reports WHERE msg_id = ?').bind(+b.id).run();
    return H.json({ ok: true });
  }
  if (p === 'broadcast' && M === 'POST') return broadcast(request, env, H);
  if (p === 'sql' && M === 'POST') return sql(request, env, H);
  if (p === 'convoy' && M === 'POST') return convoyAct(request, env, H);
  if (p === 'convoy' && M === 'GET') return H.json(await convoyState(env));
  if (p === 'purge' && M === 'POST') { await caches.default.delete(new Request(url.origin + '/api/state')); return H.json({ ok: true }); }
  if (p === 'events' && M === 'GET') return H.json(await all(env.DB, 'SELECT id, ts, text FROM events ORDER BY id DESC LIMIT 100'));
  return H.json({ error: 'not found' }, 404);
}
