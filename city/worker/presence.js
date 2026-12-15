// Mini KR: where the players who walk their character themselves are (public/kr/control.js).
// POST /api/me/pos { initData, x, y, mode: 'walk'|'wait'|'ride', veh: { line, t, dir } }  — every ~5 s while in control
// POST /api/me/pos { initData, off: true }                                               — control ended
// GET  /api/presence -> { players: [{ n, x, y, m, veh, ts, age }] }                       — reported in the last 2 minutes
// Everybody's client draws these players at the reported spot instead of their daily routine; once a player stops
// reporting (closed the app, ended the walk) the row ages out and the routine takes over again.
const W = 28400, H = 42100;            // the map box in metres (build/map/meta.json w, h)
const FRESH = 120e3, KEEP = 600e3;     // shown for 2 min after the last report; rows older than 10 min are deleted
const MIN_GAP = 2000;                  // at most one report per 2 s per player
const MODES = new Set(['walk', 'wait', 'ride']);
let ready = null;
export const ensurePresence = db => ready || (ready = db.prepare('CREATE TABLE IF NOT EXISTS presence (tg_id INTEGER PRIMARY KEY, name TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, mode TEXT NOT NULL, veh TEXT, ts INTEGER NOT NULL)').run()
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS presence_ts ON presence (ts)').run()).catch(e => { ready = null; throw e; }));

const clean = s => String(s == null ? '' : s).replace(/[^\p{L}\p{N} .,'’«»"\-№]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 34);
export function cleanPos(b) {
  if (!b || typeof b !== 'object') return null;
  const x = +b.x, y = +b.y;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > W || y > H) return null;
  const mode = MODES.has(b.mode) ? b.mode : 'walk';
  let veh = null;
  if (mode === 'ride' && b.veh && typeof b.veh === 'object') {
    const t = ['trolley', 'bus', 'mini'].includes(b.veh.t) ? b.veh.t : 'bus';
    veh = { line: clean(b.veh.line).slice(0, 6), t, dir: clean(b.veh.dir) };
  }
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, mode, veh };
}

export async function postPos(request, env, ctx, tgUser, json) {
  const body = await request.json().catch(() => ({}));
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  await ensurePresence(env.DB);
  const now = Date.now();
  if (body.off) { await env.DB.prepare('DELETE FROM presence WHERE tg_id = ?').bind(u.id).run(); return json({ ok: true }); }
  const pos = cleanPos(body);
  if (!pos) return json({ error: 'bad pos' }, 400);
  const pl = await env.DB.prepare('SELECT name FROM players WHERE tg_id = ? AND active = 1 AND home IS NOT NULL').bind(u.id).first();
  if (!pl) return json({ error: 'no player' }, 403);
  const prev = await env.DB.prepare('SELECT x, y, ts FROM presence WHERE tg_id = ?').bind(u.id).first();
  if (prev && now - prev.ts < MIN_GAP) return json({ error: 'too often' }, 429);
  // nobody walks or rides faster than ~25 m/s through town: a jump further than that is cut short to the plausible distance
  if (prev && now - prev.ts < FRESH) {
    const d = Math.hypot(pos.x - prev.x, pos.y - prev.y), lim = 25 * (now - prev.ts) / 1000 + 30;
    if (d > lim) { pos.x = Math.round((prev.x + (pos.x - prev.x) * lim / d) * 10) / 10; pos.y = Math.round((prev.y + (pos.y - prev.y) * lim / d) * 10) / 10; }
  }
  await env.DB.prepare('INSERT INTO presence (tg_id, name, x, y, mode, veh, ts) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(tg_id) DO UPDATE SET name = excluded.name, x = excluded.x, y = excluded.y, mode = excluded.mode, veh = excluded.veh, ts = excluded.ts')
    .bind(u.id, pl.name, pos.x, pos.y, pos.mode, pos.veh ? JSON.stringify(pos.veh) : null, now).run();
  if (Math.random() < 0.05) ctx.waitUntil(env.DB.prepare('DELETE FROM presence WHERE ts < ?').bind(now - KEEP).run());
  return json({ ok: true, x: pos.x, y: pos.y });
}

export async function getPresence(request, env, ctx, json) {
  const url = new URL(request.url), cache = caches.default, key = new Request(url.origin + '/api/presence');
  let res = await cache.match(key);
  if (res) return res;
  await ensurePresence(env.DB);
  const now = Date.now();
  const { results } = await env.DB.prepare('SELECT name, x, y, mode, veh, ts FROM presence WHERE ts > ? ORDER BY ts DESC LIMIT 300').bind(now - FRESH).all();
  const players = (results || []).map(r => ({ n: r.name, x: r.x, y: r.y, m: r.mode, veh: r.veh ? JSON.parse(r.veh) : null, ts: r.ts, age: now - r.ts }));
  res = json({ players, now }, 200, { 'cache-control': 'public, max-age=3' });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
