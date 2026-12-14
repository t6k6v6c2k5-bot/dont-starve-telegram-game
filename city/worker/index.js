// Pixel Kryvyi Rih (Cloudflare Worker + D1): serves the game from public/ (bundled into
// static.gen.js by tools/build-static.mjs), the map files from D1 (/map/*), the /api/* endpoints
// and the hourly economy cron. Map data © OpenStreetMap contributors (ODbL).
import STATIC from './static.gen.js';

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
  const [rows, budget, events] = await Promise.all([
    db.prepare('SELECT username, plot, level, job, coins, joined_at, active FROM residents ORDER BY plot').all(),
    getMeta(db, 'budget'),
    db.prepare('SELECT ts, text FROM events ORDER BY id DESC LIMIT 20').all(),
  ]);
  const residents = rows.results.map(r => ({ u: r.username, p: r.plot, l: r.level, j: r.job, c: r.coins, t: r.joined_at, a: r.active }));
  return {
    pop: residents.filter(r => r.a).length,
    budget,
    residents,
    events: events.results.map(e => [e.ts, e.text]),
    jobs: Object.fromEntries(Object.entries(JOBS).map(([k, j]) => [k, j.title])),
  };
}

// body: { followers: [...] } full list (people missing from it move out),
//    or { add: [...], remove: [...] } for partial updates
async function sync(request, env) {
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: 'bad json' }, 400);
  const clean = list => [...new Set((list || []).map(u => String(u).trim().toLowerCase().replace(/^@/, '')).filter(u => USERNAME.test(u)))];
  const full = Array.isArray(body.followers);
  const incoming = clean(full ? body.followers : body.add);
  const removed = clean(body.remove);
  const db = env.DB;

  const existing = new Map((await db.prepare('SELECT username, active FROM residents').all()).results.map(r => [r.username, r.active]));
  const blocked = new Set((await db.prepare('SELECT username FROM blocklist').all()).results.map(r => r.username));
  let nextPlot = await getMeta(db, 'next_plot');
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
      stmts.push(db.prepare('UPDATE residents SET active = 1 WHERE username = ?').bind(u));
      events.push(`@${u} вернулся(лась) домой`);
    }
  }
  const leaving = full ? [...existing].filter(([u, a]) => a && !incoming.includes(u)).map(([u]) => u) : removed.filter(u => existing.get(u));
  for (const u of leaving) stmts.push(db.prepare('UPDATE residents SET active = 0 WHERE username = ?').bind(u));
  stmts.push(db.prepare("UPDATE meta SET value = ? WHERE key = 'next_plot'").bind(nextPlot));

  for (let i = 0; i < stmts.length; i += 90) await db.batch(stmts.slice(i, i + 90));

  if (newcomers.length > 3) events.push(`В город переехали ${newcomers.length} новых жителей`);
  for (const u of newcomers.slice(-3)) events.push(`@${u} переехал(а) в город`);
  if (leaving.length) events.push(leaving.length === 1 ? `@${leaving[0]} уехал(а) из города` : `${leaving.length} жителей уехали из города`);
  await addEvents(db, events);
  return json({ ok: true, added: newcomers.length, left: leaving.length, total: population - leaving.length });
}

// remove a resident completely and never add them again (for "remove me" requests)
async function removeResident(request, env) {
  const { username } = await request.json().catch(() => ({}));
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
  const ready = await db.prepare(`SELECT username, level FROM residents WHERE active = 1 AND level < 6 AND coins + salary - salary / 10 >= ${costCase} ORDER BY coins DESC LIMIT 10`).all();
  await db.batch([
    db.prepare('UPDATE residents SET coins = coins + salary - salary / 10 WHERE active = 1'),
    db.prepare("UPDATE meta SET value = value + ? WHERE key = 'budget'").bind(tax.t),
    db.prepare(`UPDATE residents SET coins = coins - ${costCase}, level = level + 1 WHERE active = 1 AND level < 6 AND coins >= ${costCase}`),
    db.prepare('DELETE FROM events WHERE id < (SELECT COALESCE(MAX(id), 0) - 300 FROM events)'),
  ]);
  await addEvents(db, ready.results.slice(0, 5).map(r => `@${r.username} сделал(а) ремонт: квартира уровня ${r.level + 1}`));
}

// ---------------------------------------------------------------- map files in D1
const MAP_TYPES = { json: 'application/json; charset=utf-8', webp: 'image/webp' };
const MAP_PATH = /^[a-z0-9_\/.-]{1,80}$/;
async function serveMap(request, url, env, ctx) {
  const path = url.pathname.slice(5);
  if (!MAP_PATH.test(path) || path.includes('..')) return new Response('Not found', { status: 404 });
  const cache = caches.default, key = new Request(url.toString());
  let res = await cache.match(key);
  if (res) return res;
  const row = await env.DB.prepare('SELECT type, body FROM map_files WHERE path = ?').bind(path).first();
  if (!row) return new Response('Not found', { status: 404 });
  const versioned = url.searchParams.has('v') || path.startsWith('r/');
  res = new Response(new Uint8Array(row.body), { headers: {
    'content-type': row.type, 'access-control-allow-origin': '*',
    'cache-control': path === 'meta.json' ? 'public, max-age=120' : versioned ? 'public, max-age=604800' : 'public, max-age=3600',
  } });
  ctx.waitUntil(cache.put(key, res.clone()));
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

const decoded = new Map();
function serveStatic(request, url) {
  let path = url.pathname === '/' ? '/index.html' : url.pathname;
  const f = STATIC[path] || (!path.includes('.') ? STATIC['/index.html'] : null);
  if (!f) return new Response('Not found', { status: 404 });
  const headers = { 'content-type': f.type, etag: f.etag, 'cache-control': path.startsWith('/assets/') ? 'public, max-age=86400' : 'public, max-age=60' };
  if (request.headers.get('if-none-match') === f.etag) return new Response(null, { status: 304, headers });
  let body = f.text;
  if (body == null) {
    body = decoded.get(path);
    if (!body) { body = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)); decoded.set(path, body); }
  }
  return new Response(body, { headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT' } });
    try {
      if (url.pathname === '/api/state' && request.method === 'GET') {
        const cache = caches.default, key = new Request(url.origin + '/api/state');
        let res = await cache.match(key);
        if (!res) {
          res = json(await state(env), 200, { 'cache-control': 'public, max-age=30' });
          ctx.waitUntil(cache.put(key, res.clone()));
        }
        return res;
      }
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
        return removeResident(request, env);
      }
      if (url.pathname === '/api/admin/economy' && request.method === 'POST') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        await economy(env);
        return json({ ok: true });
      }
      if (url.pathname.startsWith('/api/admin/map/') && request.method === 'PUT') {
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        return putMap(request, url, env);
      }
      if (url.pathname === '/api/admin/gen' && request.method === 'POST') { // art generation via Workers AI (admin only)
        if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
        if (!env.AI) return json({ error: 'no AI binding' }, 500);
        const { model, input } = await request.json();
        try {
          const out = await env.AI.run(model, input);
          if (out instanceof ReadableStream) return new Response(out, { headers: { 'content-type': 'image/png' } });
          return json(out);
        } catch (e) { return json({ error: String(e && e.message || e) }, 500); }
      }
      if (url.pathname.startsWith('/map/') && request.method === 'GET') return serveMap(request, url, env, ctx);
      if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
      return serveStatic(request, url);
    } catch (e) {
      console.error(e);
      return json({ error: 'server error' }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(economy(env));
  },
};
