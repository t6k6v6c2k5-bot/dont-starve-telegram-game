// Daily tasks: three a day for each player, picked from the pool by the day and the player, paid in hryvnias into
// the wallet (worker/flat.js). The client keeps the progress (kr/quests.js) and claims a task once it is done; the
// server only checks that the task is one of today's and was not paid yet.
import { kyivOffset } from '../public/kr/schedule.js';

export const QUESTS = {
  walk: { t: 'Пройдись пешком 500 м', r: 25, n: 500 },
  ride: { t: 'Прокатись на троллейбусе, трамвае или маршрутке', r: 30, n: 1 },
  cafe: { t: 'Дойди до любого кафе или кофейни', r: 25, n: 1 },
  shop: { t: 'Купи продукты в АТБ', r: 20, n: 1 },
  home: { t: 'Зайди к себе домой', r: 10, n: 1 },
  chat: { t: 'Напиши что-нибудь в чат города', r: 15, n: 1 },
  tree: { t: 'Дойди до главной ёлки в парке Героев', r: 40, n: 1, season: true },
  drive: { t: 'Проедь 2 км на своей машине', r: 35, n: 2000, car: true },
};
const CAP = 5000;
let ready = null;
function ensure(db) {
  return ready ||= db.prepare('CREATE TABLE IF NOT EXISTS quests_done (tg_id INTEGER NOT NULL, day INTEGER NOT NULL, q TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (tg_id, day, q))').run().catch(e => { ready = null; throw e; });
}
const kyivDay = now => Math.floor((now + kyivOffset(now) * 60000) / 86400000);
function season(now) { const d = new Date(now + kyivOffset(now) * 60000), m = d.getUTCMonth() + 1; return m === 12 || (m === 1 && d.getUTCDate() <= 19); }
export function todays(id, day, hasCar, now) { // three tasks, the same all day for this player
  const pool = Object.keys(QUESTS).filter(k => (!QUESTS[k].season || season(now)) && (!QUESTS[k].car || hasCar));
  let h = (Number(id) * 2654435761 + day * 40503) >>> 0; const out = [];
  while (out.length < 3 && pool.length) { h = (h * 1103515245 + 12345) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
  return out;
}

export async function questRoute(request, env, { json, tgUser }) {
  const b = await request.json().catch(() => null) || {}, db = env.DB;
  const u = await tgUser(b.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const me = await db.prepare('SELECT tg_id FROM players WHERE tg_id = ? AND active = 1 AND home IS NOT NULL').bind(u.id).first();
  if (!me) return json({ error: 'no player' }, 403);
  await ensure(db);
  const now = Date.now(), day = kyivDay(now), id = u.id;
  await db.prepare('INSERT OR IGNORE INTO wallets VALUES (?, 300, ?)').bind(id, now).run();
  const car = await db.prepare('SELECT 1 FROM cars WHERE tg_id = ?').bind(id).first().catch(() => null);
  const list = todays(id, day, !!car, now);
  let paid = null;
  if (b.claim !== undefined) {
    const q = String(b.claim);
    if (!list.includes(q)) return json({ error: 'quest' }, 400);
    const [ins] = await db.batch([
      db.prepare('INSERT OR IGNORE INTO quests_done (tg_id, day, q, ts) VALUES (?, ?, ?, ?)').bind(id, day, q, now),
      db.prepare(`UPDATE wallets SET coins = MIN(${CAP}, coins + ?), ts = ? WHERE tg_id = ? AND changes() = 1`).bind(QUESTS[q].r, now, id),
    ]);
    if (ins.meta.changes) paid = QUESTS[q].r;
  }
  const done = new Set(((await db.prepare('SELECT q FROM quests_done WHERE tg_id = ? AND day = ?').bind(id, day).all()).results || []).map(r => r.q));
  const coins = (await db.prepare('SELECT coins FROM wallets WHERE tg_id = ?').bind(id).first())?.coins ?? 0;
  if (Math.random() < 0.02) await db.prepare('DELETE FROM quests_done WHERE day < ?').bind(day - 3).run();
  return json({ day, coins, paid, quests: list.map(k => ({ id: k, t: QUESTS[k].t, r: QUESTS[k].r, n: QUESTS[k].n, done: done.has(k) })) });
}
