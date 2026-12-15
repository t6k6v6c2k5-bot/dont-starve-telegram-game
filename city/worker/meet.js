// Mini KR: players live their day on their own (public/kr/schedule.js, the same pure schedule the clients draw).
// Every 15 minutes the cron looks at who was at the same place at the same time (the ATB, a bus stop, a kiosk,
// a yard bench, their own yard) and, now and then, records a greeting between them — as a poke of kind meet_*
// in the social tables, with a bot message to both: "Встреча у АТБ, пр. Металургів: Оля машет тебе 👋".
// Places come from the player's own client (POST /api/me/pois), computed from the map around their home.
import { kyivTime, presence, meetKind, meetWhere, POI_RE } from '../public/kr/schedule.js';

const MAX_POIS = 10;
// [{ id, n }] from the client -> clean list (or null)
export function cleanPois(list) {
  if (!Array.isArray(list)) return null;
  const out = [], seen = new Set();
  for (const p of list.slice(0, MAX_POIS * 2)) {
    const id = p && String(p.id || '');
    if (!POI_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, n: String(p.n || '').replace(/[^\p{L}\p{N} .,'’«»"()\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40) });
    if (out.length >= MAX_POIS) break;
  }
  return out;
}

// POST { initData, pois } — the places near my home
export async function savePois(request, env, ctx, url, tgUser, json) {
  const body = await request.json().catch(() => null) || {};
  const u = await tgUser(body.initData, env);
  if (!u) return json({ error: 'bad initData' }, 401);
  const pois = cleanPois(body.pois);
  if (!pois) return json({ error: 'bad pois' }, 400);
  const r = await env.DB.prepare('UPDATE players SET pois = ? WHERE tg_id = ? AND home IS NOT NULL').bind(JSON.stringify(pois), u.id).run();
  if (!r.meta || !r.meta.changes) return json({ error: 'no player' }, 403);
  ctx.waitUntil(caches.default.delete(new Request(url.origin + '/api/state')));
  return json({ ok: true, pois });
}

export const MEET_TEXT = { meet_wave: 'машет тебе 👋', meet_snowball: 'кидает в тебя снежок ❄️', meet_coffee: 'угощает тебя кофе ☕' };
const homeIdOf = h => h && h.ti != null ? h.ti + '_' + h.tj + ':' + h.bi : '';
const PER_PLACE = 6, PER_RUN = 60, BACK = 2 * 3600e3;

// the cron: meetings since the last run. notify(env, toId, fromName, kind, now, where) sends the bot message.
// -> { players, windows, meetings, ms }
export async function encounters(env, notify, now = Date.now()) {
  const db = env.DB, t0 = Date.now();
  await db.prepare('CREATE TABLE IF NOT EXISTS meets (a INTEGER NOT NULL, b INTEGER NOT NULL, day INTEGER NOT NULL, PRIMARY KEY (a, b, day))').run();
  const last = await db.prepare("SELECT value FROM meta WHERE key = 'meet_t'").first().catch(() => null);
  const from = Math.max(last ? last.value : now - 15 * 60e3, now - BACK);
  const [rows, ign] = await Promise.all([
    db.prepare('SELECT tg_id, name, home, pois FROM players WHERE active = 1 AND home IS NOT NULL AND pois IS NOT NULL').all(),
    db.prepare('SELECT from_id, to_id FROM ignores').all().catch(() => ({ results: [] })),
  ]);
  const hidden = new Set(ign.results.map(r => r.from_id + ':' + r.to_id));
  // who was where: places -> people with their windows (the meeting counts in the run in which it starts)
  const at = new Map(); let windows = 0;
  for (const r of rows.results) {
    let home, pois; try { home = JSON.parse(r.home); pois = JSON.parse(r.pois); } catch { continue; }
    for (const w of presence(r.name, pois, homeIdOf(home), from - 30 * 60e3, now)) {
      windows++;
      const k = w.dest.id + '|' + w.day + '|' + w.slot;
      const l = at.get(k) || []; if (l.length < PER_PLACE) l.push({ r, w }); at.set(k, l);
    }
  }
  const out = [];
  for (const l of at.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (out.length >= PER_RUN) break;
    const A = l[i], B = l[j], s0 = Math.max(A.w.a0, B.w.a0), s1 = Math.min(A.w.a1, B.w.a1);
    if (s1 <= s0 || s0 < from || s0 >= now) continue; // no overlap, or not in this run
    if (hidden.has(A.r.tg_id + ':' + B.r.tg_id) || hidden.has(B.r.tg_id + ':' + A.r.tg_id)) continue; // hidden players never meet
    const kind = meetKind(A.r.name, B.r.name, A.w.day, A.w.slot);
    if (!kind) continue;
    out.push({ A: A.r, B: B.r, kind, day: A.w.day, where: meetWhere(A.w.dest.n ? A.w.dest : B.w.dest), ts: Math.round(s0) });
  }
  let meetings = 0;
  for (const m of out) {
    const [a, b] = m.A.tg_id < m.B.tg_id ? [m.A.tg_id, m.B.tg_id] : [m.B.tg_id, m.A.tg_id];
    const ins = await db.prepare('INSERT OR IGNORE INTO meets (a, b, day) VALUES (?, ?, ?)').bind(a, b, m.day).run();
    if (!ins.meta || !ins.meta.changes) continue; // these two already met today
    meetings++;
    const kindB = m.kind === 'meet_snowball' ? 'meet_snowball' : 'meet_wave'; // the other one answers in kind
    await db.batch([
      db.prepare('INSERT INTO pokes (from_id, to_id, kind, ts, seen) VALUES (?, ?, ?, ?, 0)').bind(m.A.tg_id, m.B.tg_id, m.kind, m.ts),
      db.prepare('INSERT INTO pokes (from_id, to_id, kind, ts, seen) VALUES (?, ?, ?, ?, 0)').bind(m.B.tg_id, m.A.tg_id, kindB, m.ts + 1),
    ]);
    if (notify) { await notify(env, m.B.tg_id, m.A.name, m.kind, now, m.where); await notify(env, m.A.tg_id, m.B.name, kindB, now, m.where); }
  }
  await db.prepare("INSERT INTO meta (key, value) VALUES ('meet_t', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(now).run();
  await db.prepare('DELETE FROM meets WHERE day < ?').bind(kyivTime(now).day - 3).run();
  return { players: rows.results.length, windows, meetings, ms: Date.now() - t0 };
}
