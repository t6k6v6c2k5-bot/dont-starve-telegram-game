// Mini KR: going to see another player at home (public/kr/visit.js). The guest rings the intercom; the host, if the
// app is open, lets them in or not; then both stand in the host's flat (kr/home.js) and see each other move.
// POST /api/visit/home   { initData, open }        -> { ok }                (own flat, refreshed by chat polls)
// POST /api/visit/invite { initData, to }          -> { ok, id }            (host invites a DM contact)
// POST /api/visit/ring   { initData, to }          -> { id } | { error: 'offline' | 'out' | 'busy' | 'no' | ... }
// POST /api/visit/answer { initData, id, yes }     -> { ok }                (host for rings, guest for invitations)
// POST /api/visit/pos    { initData, id, x?, y?, a?, pose?, act? } -> { st, host, other }
// POST /api/visit/end    { initData, id }          -> { ok }                (either: leave / see the guest out)
// The host learns about a ring from the chat poll (worker/chat.js: chatPoll -> pendingVisits), every few seconds.
// Nobody is told a house number; a host who ignores the guest (or is ignored) simply "does not answer".
const RING = 60e3, STAY = 3 * 3600e3, ONLINE = 150e3;
// Both sides report positions every 1.5 s. Release a flat after an unclean disconnect.
const live = `st = 'in' AND ts > ?5 AND MIN(COALESCE(gt, ts), COALESCE(ht, ts)) > ?6`;
let ready = null;
export const ensureVisits = db => ready || (ready = db.prepare('CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY AUTOINCREMENT, guest INTEGER NOT NULL, host INTEGER NOT NULL, st TEXT NOT NULL, ts INTEGER NOT NULL, gx REAL, gy REAL, ga TEXT, gt INTEGER, hx REAL, hy REAL, ha TEXT, ht INTEGER, sent INTEGER)').run()
  .then(async () => {
    const cols = await db.prepare('PRAGMA table_info(visits)').all();
    if (!cols.results.some(c => c.name === 'sent')) await db.prepare('ALTER TABLE visits ADD COLUMN sent INTEGER').run()
      .catch(e => { if (!/duplicate column/i.test(e.message)) throw e; });
    await db.prepare('CREATE TABLE IF NOT EXISTS flat_hosts (tg_id INTEGER PRIMARY KEY, ts INTEGER NOT NULL)').run();
  })
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS visits_host ON visits (host, st)').run())
  .then(() => db.prepare('CREATE INDEX IF NOT EXISTS visits_guest ON visits (guest, st)').run())
  .catch(e => { ready = null; throw e; }));

const look = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const act = s => typeof s === 'string' ? s.slice(0, 256).replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}\p{Extended_Pictographic} .,!…-]/gu, '').slice(0, 40).replace(/[\uD800-\uDBFF]$/, '') : '';
// Store the extra fields in the existing action columns. Old rows contain plain text.
const activity = b => ({ a: act(b.a), pose: ['stand', 'sit', 'lie', 'shower'].includes(b.pose) ? b.pose : 'stand', act: act(b.act) });

async function auth(request, env, H) {
  const body = await request.json().catch(() => null) || {};
  const u = await H.tgUser(body.initData, env);
  if (!u) return { err: H.json({ error: 'bad initData' }, 401) };
  const me = await env.DB.prepare('SELECT tg_id, name, look, home FROM players WHERE tg_id = ? AND active = 1').bind(u.id).first();
  if (!me) return { err: H.json({ error: 'no player' }, 403) };
  return { body, me };
}

const INVITE = 600e3, HERE = 60e3;
const unblocked = `NOT EXISTS (SELECT 1 FROM ignores WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1))`;
const here = 'EXISTS (SELECT 1 FROM flat_hosts WHERE tg_id = ?1 AND ts > ?8)';
const available = `(SELECT COUNT(*) FROM visits WHERE host = ?1 AND ${live}) < 4
  AND NOT EXISTS (SELECT 1 FROM visits WHERE guest = ?1 AND ((st = 'ring' AND ts > ?4) OR (${live})))`;

export async function pendingVisits(db, id, now, atHome) {
  await ensureVisits(db);
  const queries = [
    db.prepare("SELECT v.id, v.ts, p.name, p.look FROM visits v JOIN players p ON p.tg_id = v.guest WHERE v.host = ? AND v.st = 'ring' AND v.ts > ? ORDER BY v.id DESC LIMIT 1").bind(id, now - RING),
    db.prepare(`SELECT v.id, v.ts, p.name, p.look FROM visits v JOIN players p ON p.tg_id = v.host
      WHERE v.guest = ?1 AND v.st = 'invited' AND v.ts > ?2 AND p.active = 1
      AND NOT EXISTS (SELECT 1 FROM ignores WHERE (from_id = ?1 AND to_id = v.host) OR (from_id = v.host AND to_id = ?1))
      ORDER BY v.id DESC LIMIT 1`).bind(id, now - INVITE),
  ];
  if (atHome) queries.push(
    db.prepare("SELECT v.id, p.name, p.look FROM visits v JOIN players p ON p.tg_id = v.guest WHERE v.host = ? AND v.sent IS NOT NULL AND v.st = 'in' AND v.ht IS NULL AND v.ts > ? LIMIT 4").bind(id, now - ONLINE),
    db.prepare('UPDATE flat_hosts SET ts = ? WHERE tg_id = ? AND ts < ?').bind(now, id, now - 15e3),
  );
  const [rings, inv, arrivals] = await db.batch(queries), r = inv.results[0], bell = rings.results[0];
  const person = p => ({ id: p.id, n: p.name, look: look(p.look) });
  return { ring: bell ? { ...person(bell), left: bell.ts + RING - now } : null, invite: r ? { ...person(r), left: r.ts + INVITE - now } : null, arrivals: arrivals?.results.map(person) };
}

async function invite(db, me, to, now, env, ctx, H) {
  const player = await db.prepare('SELECT tg_id FROM players WHERE name = ? AND active = 1').bind(String(to || '').trim().slice(0, 16)).first();
  const host = me.tg_id, guest = player?.tg_id;
  if (!guest || guest === host || !me.home) return H.json({ error: 'unavailable' }, 403);
  // Keep the original send time even after acceptance resets the visit clock.
  const r = await db.prepare(`INSERT INTO visits (host, guest, st, ts, sent) SELECT ?1, ?2, 'invited', ?3, ?3
    WHERE ${here} AND ${available} AND ${unblocked}
    AND EXISTS (SELECT 1 FROM chat_messages WHERE hidden = 0 AND ts > ?9
      AND ((from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)))
    AND NOT EXISTS (SELECT 1 FROM visits WHERE host = ?1 AND guest = ?2 AND ((st = 'invited' AND ts > ?7) OR (${live})))
    AND (SELECT COUNT(*) FROM visits WHERE host = ?1 AND sent > ?10) < 6`)
    .bind(host, guest, now, now - RING, now - STAY, now - ONLINE, now - INVITE, now - HERE, now - 60 * 864e5, now - 3600e3).run();
  if (!r.meta.changes) {
    const rate = await db.prepare('SELECT COUNT(*) AS n FROM visits WHERE host = ? AND sent > ?').bind(host, now - 3600e3).first();
    return rate.n >= 6 ? H.json({ error: 'too often' }, 429) : H.json({ error: 'unavailable' }, 409);
  }
  const id = r.meta.last_row_id;
  if (env.BOT_TOKEN) ctx.waitUntil((async () => {
    const ok = await db.prepare(`SELECT 1 FROM social_prefs WHERE tg_id = ? AND bot_ok = 1 AND mute = 0
      AND NOT EXISTS (SELECT 1 FROM visits WHERE host = ? AND guest = ? AND sent > ? AND id < ?)`)
      .bind(guest, host, guest, now - 1800e3, id).first();
    if (ok) await H.tg(env, 'sendMessage', { chat_id: guest, text: `🏠 ${me.name} зовёт тебя в гости`,
      reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } });
  })().catch(() => {}));
  return H.json({ id, ok: true });
}

async function accept(db, v, now, H) {
  if (v.st === 'gone') return H.json({ error: 'out' }, 409);
  if (v.st !== 'invited' || v.ts <= now - INVITE) return H.json({ error: 'too late' }, 409);
  const r = await db.prepare(`UPDATE visits SET st = 'in', ts = ?3 WHERE id = ?7 AND st = 'invited'
    AND ${here} AND ${available} AND ${unblocked}
    AND EXISTS (SELECT 1 FROM players WHERE tg_id = ?1 AND active = 1 AND home IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM visits WHERE guest = ?2 AND ((st = 'ring' AND ts > ?4) OR (${live})))
    AND NOT EXISTS (SELECT 1 FROM visits WHERE host = ?2 AND ${live})`)
    .bind(v.host, v.guest, now, now - RING, now - STAY, now - ONLINE, v.id, now - HERE).run();
  if (r.meta.changes) return H.json({ ok: true });
  const home = await db.prepare('SELECT 1 FROM flat_hosts WHERE tg_id = ? AND ts > ?').bind(v.host, now - HERE).first();
  return H.json({ error: home ? 'busy' : 'out' }, 409);
}

export async function visitRoute(request, env, ctx, p, H) {
  await ensureVisits(env.DB);
  const a = await auth(request, env, H); if (a.err) return a.err;
  const db = env.DB, now = Date.now(), me = a.me, b = a.body;
  if (p === '/api/visit/home') {
    if (!me.home) return H.json({ error: 'no home' }, 403);
    if (b.open === true) await db.prepare('INSERT OR REPLACE INTO flat_hosts (tg_id, ts) VALUES (?, ?)').bind(me.tg_id, now).run();
    else await db.batch([
      db.prepare('DELETE FROM flat_hosts WHERE tg_id = ?').bind(me.tg_id),
      db.prepare("UPDATE visits SET st = 'gone' WHERE host = ? AND st IN ('invited', 'in')").bind(me.tg_id),
    ]);
    return H.json({ ok: true });
  }
  if (p === '/api/visit/invite') return invite(db, me, b.to, now, env, ctx, H);
  if (p === '/api/visit/ring') {
    const to = await db.prepare('SELECT tg_id, name, home FROM players WHERE name = ? AND active = 1').bind(String(b.to || '').trim().slice(0, 16)).first();
    if (!to || !to.home || to.tg_id === me.tg_id) return H.json({ error: 'no such player' }, 404);
    const last = await db.prepare('SELECT ts FROM visits WHERE guest = ? AND sent IS NULL ORDER BY id DESC LIMIT 1').bind(me.tg_id).first();
    if (last && now - last.ts < 8e3) return H.json({ error: 'too often' }, 429);
    const day = await db.prepare('SELECT COUNT(*) AS n FROM visits WHERE guest = ? AND sent IS NULL AND ts > ?').bind(me.tg_id, now - 864e5).first();
    if (day && day.n >= 60) return H.json({ error: 'too often' }, 429);
    const said = await db.prepare("SELECT st FROM visits WHERE guest = ? AND host = ? AND st IN ('no', 'missed') AND ts > ? LIMIT 1").bind(me.tg_id, to.tg_id, now - 120e3).first();
    if (said) return H.json({ error: said.st === 'no' ? 'no' : 'offline' }); // just said no / just missed: do not ring again right away
    const ign = await db.prepare('SELECT 1 FROM ignores WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) LIMIT 1').bind(me.tg_id, to.tg_id, to.tg_id, me.tg_id).first().catch(() => null);
    const seen = await db.prepare('SELECT ts FROM chat_seen WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null);
    if (ign || !seen || now - seen.ts > ONLINE) { // not in the app: "дома никого"; a note from the bot, at most every 30 min a pair
      const [prev] = await db.batch([
        db.prepare("SELECT 1 FROM visits WHERE guest = ? AND host = ? AND st = 'missed' AND ts > ? LIMIT 1").bind(me.tg_id, to.tg_id, now - 30 * 60e3),
        db.prepare("INSERT INTO visits (guest, host, st, ts) VALUES (?, ?, 'missed', ?)").bind(me.tg_id, to.tg_id, now),
      ]);
      if (!ign && !prev.results.length && env.BOT_TOKEN) ctx.waitUntil((async () => {
        const pr = await db.prepare('SELECT mute, bot_ok FROM social_prefs WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null);
        if (pr && !pr.mute && pr.bot_ok) await H.tg(env, 'sendMessage', { chat_id: to.tg_id, text: `🔔 ${me.name} звонил(а) тебе в домофон, но тебя не было дома.\n\nЗагляни в Mini KR — можно позвать в гости.\nНе присылать уведомления: /mute`, reply_markup: { inline_keyboard: [[{ text: '🏙 Открыть город', web_app: { url: H.appUrl(env) } }]] } });
      })().catch(() => {}));
      return H.json({ error: 'offline' });
    }
    const pres = await db.prepare('SELECT x, y, mode, ts FROM presence WHERE tg_id = ?').bind(to.tg_id).first().catch(() => null), h = look(to.home);
    if (pres && pres.mode !== 'away' && now - pres.ts < 120e3 && h && Number.isFinite(h.ex) && Math.hypot(pres.x - h.ex, pres.y - h.ey) > 80) return H.json({ error: 'out' }); // out walking in town
    // Check both roles in the same statement as the transition.
    const r = await db.prepare(`INSERT INTO visits (guest, host, st, ts) SELECT ?1, ?2, 'ring', ?3
      WHERE NOT EXISTS (SELECT 1 FROM visits WHERE guest IN (?1, ?2) AND ((st = 'ring' AND ts > ?4) OR (${live})))
      AND NOT EXISTS (SELECT 1 FROM visits WHERE host = ?1 AND ${live})
      AND (SELECT COUNT(*) FROM visits WHERE host = ?2 AND ${live}) < 4`)
      .bind(me.tg_id, to.tg_id, now, now - RING, now - STAY, now - ONLINE).run();
    if (!r.meta.changes) return H.json({ error: 'busy' });
    return H.json({ id: r.meta.last_row_id });
  }
  const id = +b.id | 0, v = id ? await db.prepare('SELECT * FROM visits WHERE id = ?').bind(id).first() : null;
  if (!v || (v.guest !== me.tg_id && v.host !== me.tg_id)) return H.json({ error: 'no such visit' }, 404);
  const host = v.host === me.tg_id;
  if (p === '/api/visit/answer') {
    if (!host && v.sent != null) {
      if (b.yes) return accept(db, v, now, H);
      await db.prepare("UPDATE visits SET st = 'declined' WHERE id = ? AND st = 'invited'").bind(id).run();
      return H.json({ ok: true });
    }
    if (!host) return H.json({ error: 'not yours' }, 403);
    const r = await db.prepare(`UPDATE visits SET st = ?1, ts = ?2 WHERE id = ?3 AND st = 'ring' AND ts > ?4
      AND (?1 = 'no' OR ((SELECT COUNT(*) FROM visits WHERE host = ?7 AND ${live}) < 4
        AND NOT EXISTS (SELECT 1 FROM visits WHERE guest = ?7 AND ((st = 'ring' AND ts > ?4) OR (${live})))))`)
      .bind(b.yes ? 'in' : 'no', now, id, now - RING, now - STAY, now - ONLINE, me.tg_id).run();
    if (!r.meta.changes) return H.json({ error: 'too late' }, 409);
    return H.json({ ok: true });
  }
  if (p === '/api/visit/end') {
    if (v.st === 'ring' || v.st === 'in') await db.prepare("UPDATE visits SET st = 'gone' WHERE id = ? AND st IN ('ring', 'in')").bind(id).run();
    return H.json({ ok: true });
  }
  if (p === '/api/visit/pos') {
    let st = v.st;
    if (st === 'ring' && now - v.ts >= RING) st = 'missed';
    if (st === 'in' && (now - v.ts >= STAY || now - Math.min(v.gt ?? v.ts, v.ht ?? v.ts) >= ONLINE)) st = 'gone';
    const x = +b.x, y = +b.y, ok = Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < 80 && y < 80; // flat cells
    if (st === 'in' && ok) await db.prepare(host ? 'UPDATE visits SET hx = ?, hy = ?, ha = ?, ht = ? WHERE id = ?' : 'UPDATE visits SET gx = ?, gy = ?, ga = ?, gt = ? WHERE id = ?').bind(Math.round(x * 10) / 10, Math.round(y * 10) / 10, JSON.stringify(activity(b)), now, id).run();
    const oid = host ? v.guest : v.host, o = await db.prepare('SELECT name, look FROM players WHERE tg_id = ?').bind(oid).first();
    const ox = host ? v.gx : v.hx, oy = host ? v.gy : v.hy, ot = host ? v.gt : v.ht;
    const raw = host ? v.ga : v.ha;
    return H.json({ st, host, other: o ? { n: o.name, look: look(o.look), x: ox, y: oy, ...activity(look(raw) || { a: raw }), age: ot ? now - ot : null } : null });
  }
  return H.json({ error: 'not found' }, 404);
}
