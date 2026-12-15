// Mini KR: going to see another player at home (public/kr/visit.js). The guest rings the intercom; the host, if the
// app is open, lets them in or not; then both stand in the host's flat (kr/home.js) and see each other move.
// POST /api/visit/ring   { initData, to }          -> { id } | { error: 'offline' | 'out' | 'busy' | 'no' | ... }
// POST /api/visit/answer { initData, id, yes }     -> { ok }                (the host)
// POST /api/visit/pos    { initData, id, x?, y?, a? } -> { st, me, other: { n, look, x, y, a, age } | null }
// POST /api/visit/end    { initData, id }          -> { ok }                (either: leave / see the guest out)
// The host learns about a ring from the chat poll (worker/chat.js: chatPoll -> pendingRing), every few seconds.
// Nobody is told a house number; a host who ignores the guest (or is ignored) simply "does not answer".
const RING = 60e3, STAY = 3 * 3600e3, ONLINE = 150e3;
let ready = null;
export const ensureVisits = db => ready || (ready = db.prepare('CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY AUTOINCREMENT, guest INTEGER NOT NULL, host INTEGER NOT NULL, st TEXT NOT NULL, ts INTEGER NOT NULL, gx REAL, gy REAL, ga TEXT, gt INTEGER, hx REAL, hy REAL, ha TEXT, ht INTEGER)').run()
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS visits_host ON visits (host, st)').run())
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS visits_guest ON visits (guest, st)').run())
  .catch(e => { ready = null; throw e; }));

const look = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const act = s => String(s == null ? '' : s).replace(/[^\p{L}\p{N}\p{Extended_Pictographic} .,!…-]/gu, '').slice(0, 40);

async function auth(request, env, H) {
  const body = await request.json().catch(() => null) || {};
  const u = await H.tgUser(body.initData, env);
  if (!u) return { err: H.json({ error: 'bad initData' }, 401) };
  const me = await env.DB.prepare('SELECT tg_id, name, look, home FROM players WHERE tg_id = ? AND active = 1').bind(u.id).first();
  if (!me) return { err: H.json({ error: 'no player' }, 403) };
  return { body, me };
}

// the ring waiting for me as a host (for the chat poll), or null
export async function pendingRing(db, id, now) {
  await ensureVisits(db);
  return db.prepare("SELECT v.id, p.name, p.look FROM visits v JOIN players p ON p.tg_id = v.guest WHERE v.host = ? AND v.st = 'ring' AND v.ts > ? ORDER BY v.id DESC LIMIT 1").bind(id, now - RING).first()
    .then(r => r ? { id: r.id, n: r.name, look: look(r.look) } : null);
}

export async function visitRoute(request, env, ctx, p, H) {
  await ensureVisits(env.DB);
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, now = Date.now(), me = a.me, b = a.body;
  if (p === '/api/visit/ring') {
    const to = await db.prepare('SELECT tg_id, name, home FROM players WHERE name = ? AND active = 1').bind(String(b.to || '').trim().slice(0, 16)).first();
    if (!to || !to.home || to.tg_id === me.tg_id) return H.json({ error: 'no such player' }, 404);
    const last = await db.prepare('SELECT ts FROM visits WHERE guest = ? ORDER BY id DESC LIMIT 1').bind(me.tg_id).first();
    if (last && now - last.ts < 8e3) return H.json({ error: 'too often' }, 429);
    const day = await db.prepare('SELECT COUNT(*) AS n FROM visits WHERE guest = ? AND ts > ?').bind(me.tg_id, now - 864e5).first();
    if (day && day.n >= 60) return H.json({ error: 'too often' }, 429);
    const said = await db.prepare("SELECT st FROM visits WHERE guest = ? AND host = ? AND st IN ('no', 'missed') AND ts > ? LIMIT 1").bind(me.tg_id, to.tg_id, now - 120e3).first();
    if (said) return H.json({ error: said.st === 'no' ? 'no' : 'offline' }); // just said no / just missed: do not ring again right away
    const ign = await db.prepare('SELECT 1 FROM ignores WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) LIMIT 1').bind(me.tg_id, to.tg_id, to.tg_id, me.tg_id).first().catch(() => null);
    const seen = await db.prepare('SELECT ts FROM chat_seen WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null);
    if (ign || !seen || now - seen.ts > ONLINE) { // not in the app: "дома никого"; a note from the bot, at most every 30 min a pair
      const prev = await db.prepare("SELECT 1 FROM visits WHERE guest = ? AND host = ? AND st = 'missed' AND ts > ? LIMIT 1").bind(me.tg_id, to.tg_id, now - 30 * 60e3).first();
      await db.prepare("INSERT INTO visits (guest, host, st, ts) VALUES (?, ?, 'missed', ?)").bind(me.tg_id, to.tg_id, now).run();
      if (!ign && !prev && env.BOT_TOKEN) ctx.waitUntil((async () => {
        const pr = await db.prepare('SELECT mute, bot_ok FROM social_prefs WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null);
        if (pr && !pr.mute && pr.bot_ok) await H.tg(env, 'sendMessage', { chat_id: to.tg_id, text: `🔔 ${me.name} звонил(а) тебе в домофон, но тебя не было дома.\n\nЗагляни в Mini KR — можно позвать в гости.\nНе присылать уведомления: /mute`, reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } });
      })().catch(() => {}));
      return H.json({ error: 'offline' });
    }
    const pres = await db.prepare('SELECT x, y, mode, ts FROM presence WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null), h = look(to.home);
    if (pres && pres.mode !== 'away' && now - pres.ts < 120e3 && h && Number.isFinite(h.ex) && Math.hypot(pres.x - h.ex, pres.y - h.ey) > 80) return H.json({ error: 'out' }); // out walking in town
    const n = await db.prepare("SELECT COUNT(*) AS n FROM visits WHERE host = ? AND st = 'in' AND ts > ?").bind(to.tg_id, now - STAY).first();
    if (n && n.n >= 4) return H.json({ error: 'busy' }); // a flat holds four guests
    await db.prepare("UPDATE visits SET st = 'gone' WHERE guest = ? AND st IN ('ring', 'in')").bind(me.tg_id).run(); // one visit at a time
    const r = await db.prepare("INSERT INTO visits (guest, host, st, ts) VALUES (?, ?, 'ring', ?)").bind(me.tg_id, to.tg_id, now).run();
    if (Math.random() < 0.05) ctx.waitUntil(db.prepare('DELETE FROM visits WHERE ts < ?').bind(now - 7 * 864e5).run());
    return H.json({ id: r.meta.last_row_id });
  }
  const id = +b.id | 0, v = id ? await db.prepare('SELECT * FROM visits WHERE id = ?').bind(id).first() : null;
  if (!v || (v.guest !== me.tg_id && v.host !== me.tg_id)) return H.json({ error: 'no such visit' }, 404);
  const host = v.host === me.tg_id;
  if (p === '/api/visit/answer') {
    if (!host) return H.json({ error: 'not yours' }, 403);
    if (v.st !== 'ring' || now - v.ts > RING) return H.json({ error: 'too late' }, 409);
    await db.prepare('UPDATE visits SET st = ?, ts = ? WHERE id = ?').bind(b.yes ? 'in' : 'no', now, id).run();
    return H.json({ ok: true });
  }
  if (p === '/api/visit/end') {
    if (v.st === 'ring' || v.st === 'in') await db.prepare("UPDATE visits SET st = 'gone' WHERE id = ?").bind(id).run();
    return H.json({ ok: true });
  }
  if (p === '/api/visit/pos') {
    let st = v.st;
    if (st === 'ring' && now - v.ts > RING) st = 'missed';
    if (st === 'in' && now - v.ts > STAY) st = 'gone';
    const x = +b.x, y = +b.y, ok = Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < 80 && y < 80; // flat cells
    if (st === 'in' && ok) await db.prepare(host ? 'UPDATE visits SET hx = ?, hy = ?, ha = ?, ht = ? WHERE id = ?' : 'UPDATE visits SET gx = ?, gy = ?, ga = ?, gt = ? WHERE id = ?').bind(Math.round(x * 10) / 10, Math.round(y * 10) / 10, act(b.a), now, id).run();
    const oid = host ? v.guest : v.host, o = await db.prepare('SELECT name, look FROM players WHERE tg_id = ?').bind(oid).first();
    const ox = host ? v.gx : v.hx, oy = host ? v.gy : v.hy, ot = host ? v.gt : v.ht;
    return H.json({ st, host, other: o ? { n: o.name, look: look(o.look), x: ox, y: oy, a: host ? v.ga : v.ha, age: ot ? now - ot : null } : null });
  }
  return H.json({ error: 'not found' }, 404);
}
