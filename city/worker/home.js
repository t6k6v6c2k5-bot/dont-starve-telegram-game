import { EVENT_GAIN } from '../public/kr/needs.js';

let ready;
export async function homeRoute(request, env, H) {
  const b = await request.json().catch(() => null), u = await H.tgUser(b?.initData, env);
  if (!u) return H.json({ error: 'bad initData' }, 401);
  const db = env.DB, k = b.k, now = Date.now();
  if (typeof k !== 'string' || !Object.hasOwn(EVENT_GAIN, 'home_' + k)) return H.json({ error: 'bad activity' }, 400);
  if (!await db.prepare('SELECT 1 FROM players WHERE tg_id = ? AND active = 1').bind(u.id).first()) return H.json({ error: 'no player' }, 403);
  await ensureHome(db);
  const r = await db.prepare(`INSERT INTO home_acts (tg_id, k, ts) SELECT ?1, ?2, ?3
    WHERE NOT EXISTS (SELECT 1 FROM home_acts WHERE tg_id = ?1 AND k = ?2 AND ts > ?4)
    AND (SELECT COUNT(*) FROM home_acts WHERE tg_id = ?1 AND ts > ?5) < 40`)
    .bind(u.id, k, now, now - (k === 'sleep' ? 10800e3 : 1200e3), now - 864e5).run();
  return r.meta.changes ? H.json({ ok: true }) : H.json({ error: 'too often' }, 429);
}

export function ensureHome(db) {
  return (ready ||= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS home_acts (tg_id INTEGER NOT NULL, k TEXT NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS home_player ON home_acts (tg_id, ts)'),
    db.prepare('CREATE INDEX IF NOT EXISTS home_time ON home_acts (ts)'),
  ]).catch(e => { ready = null; throw e; }));
}
