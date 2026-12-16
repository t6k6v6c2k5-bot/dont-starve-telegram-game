// Mini KR: where the players who walk their character themselves are (public/kr/control.js).
// POST /api/me/pos { initData, x, y, mode: 'walk'|'wait'|'ride', veh: { line, t, dir } }  — every ~5 s while in control
// POST /api/me/pos { initData, off: true }                                               — control ended
// GET  /api/presence -> { players: [{ n, x, y, m, veh, ts, age }] }                       — reported in the last 3 hours
// A player who closed the app or ended the walk is 'away' (or simply stopped reporting): every client then plays the
// same way home from that last spot and time (kr/away.js) — on foot when it is near, else by marshrutka.
// Everybody's client draws these players at the reported spot instead of their daily routine; once a player stops
// reporting (closed the app, ended the walk) the row ages out and the routine takes over again.
// Own cars: a player may have a car (a row in `cars`, given by an admin: POST /api/admin/car). It stands where it was
// parked (in the owner's yard at first); mode 'car' moves it with the driver, { park: true } leaves it there.
// GET /api/presence also lists every car: { cars: [{ n, x, y, dx, dy, model, col, drive }] }.
const W = 28400, H = 42100;            // the map box in metres (build/map/meta.json w, h)
const FRESH = 120e3, KEEP = 3 * 3600e3; // live for 2 min after the last report; the way home from there is played for up to 3 h
const MIN_GAP = 2000;                  // at most one report per 2 s per player
const MODES = new Set(['walk', 'wait', 'ride', 'car', 'away', 'meet']); // meet: only with off — came to the meeting (kr/hangout.js)
export const CAR_MODELS = ['lanos', 'aveo', 'vaz', 'prius', 'octavia', 'passat', 'logan', 'tucson', 'niva', 'tavria'];
let ready = null;
export const ensurePresence = db => ready || (ready = db.prepare('CREATE TABLE IF NOT EXISTS presence (tg_id INTEGER PRIMARY KEY, name TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, mode TEXT NOT NULL, veh TEXT, ts INTEGER NOT NULL)').run()
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS presence_ts ON presence (ts)').run())
  .then(() => db.prepare('CREATE TABLE IF NOT EXISTS outings (tg_id INTEGER NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL)').run())
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS outings_ts ON outings (ts)').run())
  .then(() => db.prepare('CREATE TABLE IF NOT EXISTS cars (tg_id INTEGER PRIMARY KEY, model TEXT NOT NULL, col TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, dx REAL NOT NULL, dy REAL NOT NULL, ts INTEGER NOT NULL)').run())
  .then(() => db.prepare('CREATE TABLE IF NOT EXISTS arrivals (tg_id INTEGER PRIMARY KEY, eta INTEGER NOT NULL, label TEXT, sent INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)').run())
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS arrivals_due ON arrivals (eta) WHERE sent = 0').run())
  .catch(e => { ready = null; throw e; }));

const clean = s => String(s == null ? '' : s).replace(/[^\p{L}\p{N} .,'’«»"\-№]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 34);
export function cleanPos(b) {
  if (!b || typeof b !== 'object') return null;
  const x = b.x, y = b.y;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > W || y > H) return null;
  const mode = MODES.has(b.mode) ? b.mode : 'walk';
  let veh = null;
  if (mode === 'ride' && b.veh && typeof b.veh === 'object') {
    const t = ['trolley', 'bus', 'mini'].includes(b.veh.t) ? b.veh.t : 'bus';
    veh = { line: clean(b.veh.line).slice(0, 6), t, dir: clean(b.veh.dir) };
  }
  let car = null;
  if (mode === 'car') { const dx = +(b.car && b.car.dx), dy = +(b.car && b.car.dy), L = Math.hypot(dx, dy); car = L > 0.1 && L < 2 ? { dx: Math.round(dx / L * 1000) / 1000, dy: Math.round(dy / L * 1000) / 1000 } : { dx: 1, dy: 0 }; }
  // the trail of the last seconds, [x, y, ms ago] (kr/control.js): the others replay it instead of a straight line
  let tr = null;
  if (mode !== 'ride' && Array.isArray(b.tr)) {
    tr = b.tr.slice(-16).filter(q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite) && q[0] >= 0 && q[1] >= 0 && q[0] <= W && q[1] <= H && q[2] >= 0 && q[2] <= 15000 && Math.hypot(q[0] - x, q[1] - y) < 200)
      .map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.round(q[2])]);
    if (!tr.length) tr = null;
  }
  // "Дойти и ждать" (the phone's settings): where the character goes on to when I leave, and waits up to 3 h
  let goal = null;
  if (b.goal && typeof b.goal === 'object') { const gx = +b.goal.x, gy = +b.goal.y; if (Number.isFinite(gx) && Number.isFinite(gy) && gx >= 0 && gy >= 0 && gx <= W && gy <= H && Math.hypot(gx - x, gy - y) < 25000) goal = { x: Math.round(gx * 10) / 10, y: Math.round(gy * 10) / 10, l: clean(b.goal.l) }; }
  const stay = !goal && b.stay === 1 && (mode === 'walk' || mode === 'wait'); // waits on its spot if the app dies without saying goodbye (kr/control.js)
  const v = veh || car || (tr || goal || stay ? {} : null); if (tr) v.tr = tr; if (goal) v.goal = goal; if (stay) v.stay = 1;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, mode, veh: v, goal, park: mode === 'car' && !!b.park };
}

export async function postPos(request, env, ctx, tgUser, json) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  await ensurePresence(env.DB);
  const now = Date.now();
  if (body.off) { // gone home: from the spot given (or the last one reported) at this moment
    const pc = body.parked, ok = v => typeof v === 'number' && Number.isFinite(v);
    if (pc && ok(pc.x) && ok(pc.y) && ok(pc.dx) && ok(pc.dy) && Math.abs(pc.dx) <= 1.01 && Math.abs(pc.dy) <= 1.01) { // left while driving: the car stays where it was parked (one request, no race with the 'away' row)
      const prev = await env.DB.prepare('SELECT x, y, ts FROM cars WHERE tg_id = ?').bind(u.id).first();
      if (prev && Math.hypot(pc.x - prev.x, pc.y - prev.y) < 25 * Math.max(1, (now - prev.ts) / 1000) + 30)
        await env.DB.prepare('UPDATE cars SET x = ?, y = ?, dx = ?, dy = ?, ts = ? WHERE tg_id = ?').bind(Math.round(pc.x * 10) / 10, Math.round(pc.y * 10) / 10, pc.dx, pc.dy, now, u.id).run();
    }
    const p = cleanPos(body);
    const from = p && p.mode === 'ride' ? await env.DB.prepare('SELECT x, y FROM presence WHERE tg_id = ?').bind(u.id).first() : p;
    const was = p ? (p.mode === 'away' ? 'walk' : p.mode) : 'walk', goal = p && p.goal;
    if (from) await env.DB.prepare('UPDATE presence SET x = ?, y = ?, mode = ?, veh = ?, ts = ? WHERE tg_id = ?').bind(from.x, from.y, 'away', JSON.stringify(goal ? { was, goal } : { was }), now, u.id).run();
    else await env.DB.prepare('UPDATE presence SET mode = ?, veh = ?, ts = ? WHERE tg_id = ?').bind('away', JSON.stringify({ was: p ? 'ride' : 'walk' }), now, u.id).run();
    await arrival(env.DB, u.id, from && goal ? { x: from.x, y: from.y, goal, was } : null, now);
    return json({ ok: true });
  }
  const pos = cleanPos(body);
  if (!pos) return json({ error: 'bad pos' }, 400);
  if (pos.mode === 'meet' || pos.mode === 'away') pos.mode = 'walk';
  const pl = await env.DB.prepare('SELECT name FROM players WHERE tg_id = ? AND active = 1 AND home IS NOT NULL').bind(u.id).first();
  if (!pl) return json({ error: 'no player' }, 403);
  const prev = await env.DB.prepare('SELECT x, y, ts, veh FROM presence WHERE tg_id = ?').bind(u.id).first();
  if (prev && now - prev.ts < MIN_GAP && !pos.park) return json({ error: 'too often' }, 429);
  let car = null;
  if (pos.mode === 'car') {
    car = await env.DB.prepare('SELECT x, y, ts FROM cars WHERE tg_id = ?').bind(u.id).first();
    if (!car) return json({ error: 'no car' }, 403);
  }
  // nobody walks or rides faster than ~25 m/s through town: a jump further than that is cut short to the plausible distance
  const from = car && (!prev || car.ts > prev.ts) ? car : prev; // getting into the car: it starts from where it stood
  if (from && (now - from.ts < FRESH || car)) { // a car parked long ago: you get in where it stands
    const dt = now - from.ts < FRESH ? now - from.ts : 0, d = Math.hypot(pos.x - from.x, pos.y - from.y), lim = 25 * dt / 1000 + (car ? 12 : 30);
    if (d > lim) { pos.x = Math.round((from.x + (pos.x - from.x) * lim / d) * 10) / 10; pos.y = Math.round((from.y + (pos.y - from.y) * lim / d) * 10) / 10; }
  }
  if (car) await env.DB.prepare('UPDATE cars SET x = ?, y = ?, dx = ?, dy = ?, ts = ? WHERE tg_id = ?').bind(pos.x, pos.y, pos.veh.dx, pos.veh.dy, now, u.id).run();
  if (pos.park) { pos.goal = null; pos.mode = 'walk'; pos.veh = null; } // got out of the car: on foot from here
  await env.DB.prepare('INSERT INTO presence (tg_id, name, x, y, mode, veh, ts) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(tg_id) DO UPDATE SET name = excluded.name, x = excluded.x, y = excluded.y, mode = excluded.mode, veh = excluded.veh, ts = excluded.ts')
    .bind(u.id, pl.name, pos.x, pos.y, pos.mode, pos.veh ? JSON.stringify(pos.veh) : null, now).run();
  if (pos.goal || (prev && prev.veh && prev.veh.includes('"goal"'))) await arrival(env.DB, u.id, pos.goal ? { x: pos.x, y: pos.y, goal: pos.goal, was: pos.mode } : null, now);
  if (Math.random() < 0.05) ctx.waitUntil(env.DB.prepare('DELETE FROM presence WHERE ts < ?').bind(now - KEEP).run());
  return json({ ok: true, x: pos.x, y: pos.y });
}

// a place reached on foot during my own walk (kr/cards.js): it cheers the character up, at most once in 20 minutes
export async function postOuting(request, env, ctx, tgUser, json) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  await ensurePresence(env.DB);
  const now = Date.now(), last = await env.DB.prepare('SELECT MAX(ts) AS t FROM outings WHERE tg_id = ?').bind(u.id).first();
  if (last && last.t && now - last.t < 20 * 60e3) return json({ ok: true, counted: false });
  await env.DB.prepare('INSERT INTO outings (tg_id, ts, kind) VALUES (?, ?, ?)').bind(u.id, now, 'card').run();
  if (Math.random() < 0.05) ctx.waitUntil(env.DB.prepare('DELETE FROM outings WHERE ts < ?').bind(now - 3 * 86400e3).run());
  return json({ ok: true, counted: true });
}

export async function getPresence(request, env, ctx, json) {
  const url = new URL(request.url), cache = caches.default, key = new Request(url.origin + '/api/presence');
  let res = await cache.match(key);
  if (res) return res;
  await ensurePresence(env.DB);
  const now = Date.now();
  const { results } = await env.DB.prepare('SELECT p.name, r.x, r.y, r.mode, r.veh, r.ts FROM presence r JOIN players p ON p.tg_id = r.tg_id WHERE r.ts > ? AND p.active = 1 ORDER BY r.ts DESC LIMIT 300').bind(now - KEEP).all();
  const players = (results || []).map(r => ({ n: r.name, x: r.x, y: r.y, m: r.mode, veh: r.veh ? JSON.parse(r.veh) : null, ts: r.ts, age: now - r.ts }));
  const cr = await env.DB.prepare('SELECT p.name, c.model, c.col, c.x, c.y, c.dx, c.dy, c.ts FROM cars c JOIN players p ON p.tg_id = c.tg_id WHERE p.active = 1').all();
  const driving = new Set(players.filter(p => p.m === 'car' && p.age < FRESH).map(p => p.n));
  const cars = (cr.results || []).map(r => ({ n: r.name, model: r.model, col: r.col, x: r.x, y: r.y, dx: r.dx, dy: r.dy, drive: driving.has(r.name), ts: r.ts }));
  res = json({ players, cars, now }, 200, { 'cache-control': 'public, max-age=3' });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// the player's own car (for /api/me), or null
export async function carOf(env, tgId) {
  await ensurePresence(env.DB);
  return env.DB.prepare('SELECT model, col, x, y, dx, dy FROM cars WHERE tg_id = ?').bind(tgId).first();
}
// admin: give a player a car, parked in their yard ({ name, x, y, dx, dy, model?, col? }), or take it ({ name, remove: true })
export async function adminCar(request, env, json) {
  const b = await request.json().catch(() => null) || {};
  await ensurePresence(env.DB);
  const pl = await env.DB.prepare('SELECT tg_id FROM players WHERE name = ?').bind(String(b.name || '')).first();
  if (!pl) return json({ error: 'no such player' }, 404);
  if (b.remove) { await env.DB.prepare('DELETE FROM cars WHERE tg_id = ?').bind(pl.tg_id).run(); return json({ ok: true }); }
  const x = b.x, y = b.y, dx = Number.isFinite(b.dx) ? b.dx : 0, dy = Number.isFinite(b.dy) ? b.dy : 0, L = Math.hypot(dx, dy);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > W || y > H) return json({ error: 'bad pos' }, 400);
  const model = CAR_MODELS.includes(b.model) ? b.model : 'octavia', col = /^#[0-9a-f]{6}$/i.test(b.col || '') ? b.col : '#2b3a55';
  await env.DB.prepare('INSERT INTO cars (tg_id, model, col, x, y, dx, dy, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(tg_id) DO UPDATE SET model = excluded.model, col = excluded.col, x = excluded.x, y = excluded.y, dx = excluded.dx, dy = excluded.dy, ts = excluded.ts')
    .bind(pl.tg_id, model, col, x, y, L ? dx / L : 1, L ? dy / L : 0, Date.now()).run();
  return json({ ok: true });
}

// "Дойти и ждать": when the character will be there if I leave now (the same pace as kr/away.js: on foot when near,
// else a marshrutka after a wait at the stop). The minute cron (arrivalsCron) tells the player once they are away.
export function arriveIn(x, y, goal, was) {
  const D = Math.hypot(goal.x - x, goal.y - y);
  return 1000 * (D < 12 ? D / 1.3 : D <= 1800 && was !== 'ride' ? D * 1.35 / 1.3 + 4 : (was === 'ride' ? 0 : 190) + D / 7 + 40);
}
async function arrival(db, id, a, now) {
  if (!a || Math.hypot(a.x - a.goal.x, a.y - a.goal.y) < 12) { await db.prepare('DELETE FROM arrivals WHERE tg_id = ?').bind(id).run(); return; }
  const eta = Math.round(now + arriveIn(a.x, a.y, a.goal, a.was));
  await db.prepare('INSERT INTO arrivals (tg_id, eta, label, sent, ts) VALUES (?, ?, ?, 0, ?) ON CONFLICT(tg_id) DO UPDATE SET eta = excluded.eta, label = excluded.label, sent = 0, ts = excluded.ts').bind(id, eta, a.goal.l || '', now).run();
}
// every minute: players whose character has got where it was going while they were away
export async function arrivalsCron(env, tg, appUrl, kyivHM) {
  await ensurePresence(env.DB);
  const now = Date.now();
  const { results } = await env.DB.prepare('SELECT a.tg_id, a.eta, a.label, a.ts FROM arrivals a JOIN presence p ON p.tg_id = a.tg_id JOIN social_prefs s ON s.tg_id = a.tg_id WHERE a.sent = 0 AND a.eta <= ? AND a.ts > ? AND p.ts = a.ts AND p.ts < ? AND s.mute = 0 AND s.bot_ok = 1 LIMIT 50')
    .bind(now, now - KEEP, now - 60e3).all();
  let sent = 0;
  for (const r of results || []) {
    const c = await env.DB.prepare('UPDATE arrivals SET sent = 1 WHERE tg_id = ? AND sent = 0 AND ts = ?').bind(r.tg_id, r.ts).run(); // one message, even if two runs overlap
    if (!c.meta || !c.meta.changes) continue;
    const until = kyivHM(r.ts + KEEP);
    const res = await tg(env, 'sendMessage', { chat_id: r.tg_id, text: `🏁 Ты на месте${r.label ? ': ' + r.label : ''}.\n\nПерсонаж ждёт тебя там до ${until}, потом пойдёт домой.\nНе присылать уведомления: /mute`, reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: appUrl(env) } }]] } });
    if (res && res.ok) sent++;
  }
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM arrivals WHERE ts < ?').bind(now - KEEP).run();
  return sent;
}
