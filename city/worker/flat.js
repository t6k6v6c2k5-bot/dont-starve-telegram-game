import { flatPlan, applyPatch } from '../public/kr/interior.js';
import { flatBase, flatCost } from '../public/kr/flatbase.js';
import { kyivOffset } from '../public/kr/schedule.js';
import { CAR_MODELS, ensurePresence } from './presence.js';

let ready;
export function ensureFlats(db) {
  return ready ||= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS wallets (tg_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS car_sales (tg_id INTEGER PRIMARY KEY, latest INTEGER NOT NULL, previous INTEGER, oldest INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS shop_sales (tg_id INTEGER NOT NULL, ts INTEGER NOT NULL, food INTEGER NOT NULL, PRIMARY KEY (tg_id, ts))'),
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
  const dealer = path === '/api/car/shop' || path === '/api/car/buy';
  if (!dealer && !get && path !== '/api/flat/save') return json({ error: 'not found' }, 404);
  const owner = guest ? await db.prepare('SELECT tg_id, home FROM players WHERE name = ? AND active = 1').bind(String(b.name)).first() : me;
  if (!owner?.home) return json({ error: 'no home' }, 404);
  await ensureFlats(db);
  const id = owner.tg_id, now = Date.now();
  if (!guest) await db.prepare('INSERT OR IGNORE INTO wallets VALUES (?, 300, ?)').bind(id, now).run();
  const balance = db.prepare('SELECT coins FROM wallets WHERE tg_id = ?').bind(id);
  if (dealer) return carDealer(db, me, b, path, now, balance, json);
  const old = await db.prepare('SELECT patch, month, ts FROM flats WHERE tg_id = ?').bind(id).first();
  const month = old?.month ?? new Date(now + kyivOffset(now) * 60000).getUTCMonth() + 1;
  // Old rows contain bare patches. Mark them for all clients, including
  // thumbnails and visits. Only the stored row selects the generator.
  const stored = old && JSON.parse(old.patch);
  const patch = !old ? {} : stored.layout === 2 ? stored.patch : { ...stored, legacy: true };
  if (guest) return json({ patch, month });
  if (get) return json({ patch, month, coins: (await balance.first()).coins });
  if (old && now - old.ts < 3000) return json({ error: 'too often', retryAfter: 3000 + old.ts - now }, 429);
  if (b.patch?.legacy !== patch.legacy) return json({ error: 'patch' }, 400);
  const data = JSON.stringify(b.patch, (key, value) => key === 'legacy' ? undefined : value);
  if (!data || new TextEncoder().encode(data).length > 8192) return json({ error: 'patch' }, 400);
  const { seed, opts } = flatBase(JSON.parse(me.home), me.name, month, patch);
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
      .bind(id, patch.legacy ? data : JSON.stringify({ layout: 2, patch: b.patch }), month, now),
    balance,
  ]);
  const coins = result.results[0].coins;
  if (!debit.meta.changes) return coins < cost ? json({ error: 'coins', need: cost - coins }, 409) : json({ error: 'stale' }, 409);
  return json({ ok: true, coins, month });
}

const prices = {
  tavria: ['ЗАЗ Таврия', 1200], vaz: ['ВАЗ-2107', 1400], lanos: ['Daewoo Lanos', 1800],
  aveo: ['Chevrolet Aveo', 2200], niva: ['Нива', 2500], logan: ['Renault Logan', 2800],
  octavia: ['Škoda Octavia', 3500], passat: ['VW Passat', 3900], prius: ['Toyota Prius', 4300],
  tucson: ['Hyundai Tucson', 4900],
};
const cols = ['#e8edf2', '#939da8', '#262933', '#c63c43', '#3768bd', '#368568', '#f6b737'];
const models = CAR_MODELS.map(model => {
  const [name, price] = prices[model];
  return { model, name, price, cols };
}).sort((a, b) => a.price - b.price);

async function carDealer(db, me, b, path, now, balance, json) {
  await ensurePresence(db);
  const id = me.tg_id;
  const car = await db.prepare('SELECT model, col FROM cars WHERE tg_id = ?').bind(id).first() || null;
  if (path === '/api/car/shop') return json({ coins: (await balance.first()).coins, car, models });

  const { model, col, x, y, dx, dy } = b;
  const offer = models.find(m => m.model === model);
  if (!offer || !cols.includes(col)) return json({ error: 'offer' }, 400);
  const h = JSON.parse(me.home);
  if (![x, y, dx, dy, h?.ex, h?.ey].every(Number.isFinite) || Math.hypot(x - h.ex, y - h.ey) > 80)
    return json({ error: 'spot' }, 400);
  const len = Math.hypot(dx, dy);
  if (len <= 0.1 || len >= 2) return json({ error: 'spot' }, 400);
  const old = car?.model ?? null;
  if (b.trade !== undefined && b.trade !== old) return json({ error: 'stale' }, 409);
  const cost = offer.price - Math.floor((models.find(m => m.model === old)?.price || 0) * 0.4);
  // Keep only the last three purchases. Driving changes cars.ts independently.
  const [debit, , , result, limits] = await db.batch([
    db.prepare(`UPDATE wallets SET coins = MIN(5000, coins - ?), ts = ? WHERE tg_id = ? AND coins >= ?
      AND EXISTS (SELECT 1 FROM players WHERE tg_id = ? AND active = 1 AND home = ?)
      AND (SELECT model FROM cars WHERE tg_id = ?) IS ?
      AND NOT EXISTS (SELECT 1 FROM car_sales WHERE tg_id = ? AND (latest > ? OR oldest > ?))`)
      .bind(cost, now, id, cost, id, me.home, id, old, id, now - 10000, now - 86400000),
    db.prepare(`INSERT OR REPLACE INTO cars (tg_id, model, col, x, y, dx, dy, ts)
      SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`).bind(id, model, col, x, y, dx / len, dy / len, now),
    db.prepare(`INSERT INTO car_sales (tg_id, latest) SELECT ?, ? WHERE changes() = 1
      ON CONFLICT(tg_id) DO UPDATE SET oldest = previous, previous = latest, latest = excluded.latest`).bind(id, now),
    balance,
    db.prepare('SELECT latest, oldest FROM car_sales WHERE tg_id = ?').bind(id),
  ]);
  const coins = result.results[0].coins;
  if (debit.meta.changes) return json({ ok: true, coins });
  const sale = limits.results[0];
  if (sale?.oldest > now - 86400000) return json({ error: 'daily', retryAfter: sale.oldest + 86400000 - now }, 429);
  if (sale?.latest > now - 10000) return json({ error: 'too often', retryAfter: sale.latest + 10000 - now }, 429);
  return coins < cost ? json({ error: 'coins', need: cost - coins }, 409) : json({ error: 'stale' }, 409);
}
