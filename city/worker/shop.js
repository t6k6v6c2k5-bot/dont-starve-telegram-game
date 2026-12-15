import { ensureFlats } from './flat.js';
import { GOODS, MAX_ITEMS } from '../public/kr/groceries.js';

const catalog = new Map(GOODS.map(g => [g.id, g]));
const GAP = 10000, DAY = 86400000;

export async function shopRoute(request, env, { json, tgUser }) {
  const b = await request.json().catch(() => null) || {}, db = env.DB;
  const u = await tgUser(b.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const id = u.id, now = Date.now();
  const me = await db.prepare('SELECT home FROM players WHERE tg_id = ? AND active = 1').bind(id).first();
  if (!me) return json({ error: 'no player' }, 403);
  if (!me.home) return json({ error: 'no home' }, 404);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > MAX_ITEMS) return json({ error: 'items' }, 400);
  let cost = 0, food = 0;
  for (const key of b.items) {
    const g = catalog.get(key);
    if (!g) return json({ error: 'items' }, 400);
    cost += g.price;
    if (!g.household) food = 1;
  }
  await ensureFlats(db);
  // The sale doubles as a needs event. Only a successful debit can create it.
  const [, , debit, , balance, limits] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO wallets VALUES (?, 300, ?)').bind(id, now),
    db.prepare('DELETE FROM shop_sales WHERE tg_id = ? AND ts <= ?').bind(id, now - 25 * 3600e3),
    db.prepare(`UPDATE wallets SET coins = coins - ?, ts = ? WHERE tg_id = ? AND coins >= ?
      AND EXISTS (SELECT 1 FROM players WHERE tg_id = ? AND active = 1 AND home = ?)
      AND (SELECT COUNT(*) FROM shop_sales WHERE tg_id = ? AND ts > ?) < 3
      AND NOT EXISTS (SELECT 1 FROM shop_sales WHERE tg_id = ? AND ts > ?)`)
      .bind(cost, now, id, cost, id, me.home, id, now - DAY, id, now - GAP),
    db.prepare('INSERT INTO shop_sales SELECT ?, ?, ? WHERE changes() = 1').bind(id, now, food),
    db.prepare('SELECT coins FROM wallets WHERE tg_id = ?').bind(id),
    db.prepare('SELECT ts FROM shop_sales WHERE tg_id = ? AND ts > ? ORDER BY ts DESC').bind(id, now - DAY),
  ]);
  const coins = balance.results[0].coins, sales = limits.results;
  if (debit.meta.changes) return json({ ok: true, coins });
  if (sales.length >= 3) return json({ error: 'daily', retryAfter: sales[2].ts + DAY - now }, 429);
  if (sales[0]?.ts > now - GAP) return json({ error: 'too often', retryAfter: sales[0].ts + GAP - now }, 429);
  return coins < cost ? json({ error: 'coins', need: cost - coins }, 409) : json({ error: 'stale' }, 409);
}
