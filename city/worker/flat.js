import { flatPlan, applyPatch } from '../public/kr/interior.js';
import { flatBase, flatCost } from '../public/kr/flatbase.js';
import { kyivOffset } from '../public/kr/schedule.js';

let ready;
function ensureFlats(db) {
  return ready ||= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS wallets (tg_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS flats (tg_id INTEGER PRIMARY KEY, patch TEXT NOT NULL, month INTEGER NOT NULL, ts INTEGER NOT NULL)'),
  ]).catch(e => { ready = null; throw e; });
}

export async function salary(db) {
  await ensureFlats(db);
  await db.prepare(`INSERT INTO wallets (tg_id, coins, ts)
    SELECT tg_id, 312, ? FROM players WHERE active = 1 AND home IS NOT NULL
    ON CONFLICT(tg_id) DO UPDATE SET coins = MIN(5000, coins + 12), ts = excluded.ts WHERE coins < 5000`).bind(Date.now()).run();
}

export async function flatRoute(request, env, path, { json, tgUser }) {
  const b = await request.json().catch(() => null) || {}, db = env.DB;
  const u = await tgUser(b.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const me = await db.prepare('SELECT tg_id, name, home FROM players WHERE tg_id = ? AND active = 1').bind(u.id).first();
  if (!me) return json({ error: 'no player' }, 403);
  const get = path === '/api/flat/get', guest = get && b.name !== undefined;
  if (!get && path !== '/api/flat/save') return json({ error: 'not found' }, 404);
  const owner = guest ? await db.prepare('SELECT tg_id, home FROM players WHERE name = ? AND active = 1').bind(String(b.name)).first() : me;
  if (!owner?.home) return json({ error: 'no home' }, 404);
  await ensureFlats(db);
  const id = owner.tg_id, now = Date.now();
  const old = await db.prepare('SELECT patch, month, ts FROM flats WHERE tg_id = ?').bind(id).first();
  const month = old?.month ?? new Date(now + kyivOffset(now) * 60000).getUTCMonth() + 1;
  const patch = old ? JSON.parse(old.patch) : {};
  if (guest) return json({ patch, month });
  await db.prepare('INSERT OR IGNORE INTO wallets VALUES (?, 300, ?)').bind(id, now).run();
  const balance = db.prepare('SELECT coins FROM wallets WHERE tg_id = ?').bind(id);
  if (get) return json({ patch, month, coins: (await balance.first()).coins });
  if (old && now - old.ts < 3000) return json({ error: 'too often', retryAfter: 3000 + old.ts - now }, 429);
  const data = JSON.stringify(b.patch);
  if (!data || new TextEncoder().encode(data).length > 8192) return json({ error: 'patch' }, 400);
  const { seed, opts } = flatBase(JSON.parse(me.home), me.name, month);
  if (b.base?.seed !== seed || Object.keys(opts).some(k => b.base.opts?.[k] !== opts[k])) return json({ error: 'base' }, 409);
  const plan = flatPlan(seed, opts);
  if (!applyPatch(plan, b.patch) || b.patch.add?.some(([code]) => code === 'mail' || code === 'radiator')) return json({ error: 'patch' }, 400);
  const cost = flatCost(plan, patch, b.patch);
  // One transaction. Only the debit that saw the priced revision can publish its patch.
  const [debit, , result] = await db.batch([
    db.prepare(`UPDATE wallets SET coins = MIN(5000, coins - ?), ts = ? WHERE tg_id = ? AND coins >= ?
      AND COALESCE((SELECT ts FROM flats WHERE tg_id = ?), 0) = ?
      AND EXISTS (SELECT 1 FROM players WHERE tg_id = ? AND active = 1 AND home = ? AND name = ? COLLATE BINARY)`)
      .bind(cost, now, id, cost, id, old?.ts ?? 0, id, me.home, me.name),
    db.prepare(`INSERT OR REPLACE INTO flats (tg_id, patch, month, ts) SELECT ?, ?, ?, ? WHERE changes() = 1`)
      .bind(id, data, month, now),
    balance,
  ]);
  const coins = result.results[0].coins;
  if (!debit.meta.changes) return coins < cost ? json({ error: 'coins', need: cost - coins }, 409) : json({ error: 'stale' }, 409);
  return json({ ok: true, coins, month });
}
