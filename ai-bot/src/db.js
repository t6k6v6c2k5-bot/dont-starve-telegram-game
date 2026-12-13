// Работа с D1. Все функции принимают env (с биндингом DB) и cfg.
export function today(cfg) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: cfg.timezone }).format(new Date());
}

const KINDS = new Set(['chat', 'image', 'project', 'doc']);
const USER_FIELDS = new Set(['plan', 'banned', 'mode', 'last_project', 'last_request_at', 'vip_until', 'last_image', 'brief']);

/** Язык интерфейса по языку Telegram: uk / ru / en. */
export function langOf(code) {
  const c = String(code ?? '').toLowerCase().slice(0, 2);
  return c === 'uk' || c === 'ru' ? c : c ? 'en' : 'uk';
}

export const Users = {
  /** Создать/обновить пользователя. ref — кто пригласил (только для новых). */
  async upsert(env, from, ref = null) {
    const lang = langOf(from.language_code);
    return env.DB.prepare(
      `INSERT INTO users (id, username, first_name, created_at, lang, referred_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name, lang = excluded.lang
       RETURNING *`,
    )
      .bind(from.id, from.username ?? null, from.first_name ?? null, Date.now(), lang, ref && ref !== from.id ? ref : null)
      .first();
  },
  /** Отметить, что за приглашённого уже выдана награда. true — если отметили сейчас (впервые). */
  async markRefRewarded(env, id) {
    const r = await env.DB.prepare('UPDATE users SET ref_rewarded = 1 WHERE id = ? AND ref_rewarded = 0 AND referred_by IS NOT NULL RETURNING referred_by')
      .bind(id)
      .first();
    return r?.referred_by ?? null;
  },
  refCount: async (env, id) =>
    (await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE referred_by = ? AND ref_rewarded = 1').bind(id).first()).n,
  get: (env, id) => env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first(),
  findByUsername: (env, name) =>
    env.DB.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').bind(name.replace(/^@/, '')).first(),
  async set(env, id, field, value) {
    if (!USER_FIELDS.has(field)) throw new Error('bad field');
    await env.DB.prepare(`UPDATE users SET ${field} = ? WHERE id = ?`).bind(value, id).run();
  },
  count: async (env) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n,
  /** Списать 1 купленный кредит. true, если списан. */
  async useCredit(env, id, kind) {
    if (!KINDS.has(kind)) throw new Error('bad kind');
    const r = await env.DB.prepare(`UPDATE users SET credits_${kind} = credits_${kind} - 1 WHERE id = ? AND credits_${kind} > 0 RETURNING id`)
      .bind(id)
      .first();
    return Boolean(r);
  },
  async addCredits(env, id, kind, n) {
    if (!KINDS.has(kind)) throw new Error('bad kind');
    await env.DB.prepare(`UPDATE users SET credits_${kind} = MAX(credits_${kind} + ?, 0) WHERE id = ?`).bind(n, id).run();
  },
  /** Продлить VIP на ms (от текущего срока, если он ещё идёт). Возвращает новый vip_until. */
  async extendVip(env, id, ms) {
    const r = await env.DB.prepare('UPDATE users SET vip_until = MAX(vip_until, ?1) + ?2 WHERE id = ?3 RETURNING vip_until')
      .bind(Date.now(), ms, id)
      .first();
    return r?.vip_until;
  },
};

export const Payments = {
  /** Записать платёж. false — если такой уже был (Telegram прислал повторно). */
  async insert(env, p) {
    const r = await env.DB.prepare(
      'INSERT OR IGNORE INTO payments (charge_id, user_id, product, stars, created_at) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(p.chargeId, p.userId, p.product, p.stars, Date.now())
      .run();
    return r.meta.changes > 0;
  },
  get: (env, chargeId) => env.DB.prepare('SELECT * FROM payments WHERE charge_id = ?').bind(chargeId).first(),
  markRefunded: (env, chargeId) => env.DB.prepare('UPDATE payments SET refunded = 1 WHERE charge_id = ?').bind(chargeId).run(),
  async stats(env, sinceMs) {
    return env.DB.prepare(
      `SELECT COALESCE(SUM(CASE WHEN created_at >= ?1 THEN stars END),0) today, COALESCE(SUM(stars),0) total,
              COUNT(*) count FROM payments WHERE refunded = 0`,
    )
      .bind(sinceMs)
      .first();
  },
  recent: async (env, n = 5) =>
    (await env.DB.prepare('SELECT * FROM payments ORDER BY created_at DESC LIMIT ?').bind(n).all()).results,
};

const EMPTY = { chat: 0, image: 0, project: 0, doc: 0, tokens: 0, cost: 0 };

export const Usage = {
  async get(env, cfg, userId) {
    return (await env.DB.prepare('SELECT * FROM usage WHERE user_id = ? AND day = ?').bind(userId, today(cfg)).first()) ?? { ...EMPTY };
  },
  async bump(env, cfg, userId, kind, delta = 1) {
    if (!KINDS.has(kind)) throw new Error('bad kind');
    await env.DB.prepare(
      `INSERT INTO usage (user_id, day, ${kind}) VALUES (?1, ?2, MAX(?3, 0))
       ON CONFLICT(user_id, day) DO UPDATE SET ${kind} = MAX(${kind} + ?3, 0)`,
    )
      .bind(userId, today(cfg), delta)
      .run();
  },
  async addTokens(env, cfg, userId, tokens, cost) {
    await env.DB.prepare(
      `INSERT INTO usage (user_id, day, tokens, cost) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(user_id, day) DO UPDATE SET tokens = tokens + excluded.tokens, cost = cost + excluded.cost`,
    )
      .bind(userId, today(cfg), tokens, cost)
      .run();
  },
  totals: (env, userId) =>
    env.DB.prepare(
      `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project,
              COALESCE(SUM(doc),0) doc, COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost FROM usage WHERE user_id = ?`,
    )
      .bind(userId)
      .first(),
  globalDay: (env, cfg) =>
    env.DB.prepare(
      `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project,
              COALESCE(SUM(doc),0) doc, COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost, COUNT(*) users
       FROM usage WHERE day = ?`,
    )
      .bind(today(cfg))
      .first(),
  async topToday(env, cfg, limit = 10) {
    const r = await env.DB.prepare(
      `SELECT u.user_id, us.username, us.first_name, u.tokens, u.cost
       FROM usage u LEFT JOIN users us ON us.id = u.user_id
       WHERE u.day = ? ORDER BY u.cost DESC LIMIT ?`,
    )
      .bind(today(cfg), limit)
      .all();
    return r.results;
  },
};

export const History = {
  async add(env, userId, role, content) {
    await env.DB.prepare('INSERT INTO history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)')
      .bind(userId, role, content, Date.now())
      .run();
  },
  async recent(env, userId, n) {
    const { results } = await env.DB.prepare('SELECT role, content FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?')
      .bind(userId, n)
      .all();
    const rows = results.reverse();
    while (rows.length && rows[0].role !== 'user') rows.shift(); // диалог должен начинаться с user
    return rows;
  },
  async clear(env, userId) {
    await env.DB.prepare('DELETE FROM history WHERE user_id = ?').bind(userId).run();
  },
};

/** Журнал всех запросов пользователей — для ленты в админке. */
export const Requests = {
  async log(env, userId, kind, text) {
    await env.DB.prepare('INSERT INTO requests (user_id, kind, text, created_at) VALUES (?, ?, ?, ?)')
      .bind(userId, kind, String(text ?? '').slice(0, 1000), Date.now())
      .run();
  },
  async feed(env, { userId = null, limit = 10, offset = 0 } = {}) {
    const where = userId ? 'WHERE r.user_id = ?1' : 'WHERE ?1 IS NULL';
    const { results } = await env.DB.prepare(
      `SELECT r.*, u.username, u.first_name FROM requests r LEFT JOIN users u ON u.id = r.user_id
       ${where} ORDER BY r.id DESC LIMIT ?2 OFFSET ?3`,
    )
      .bind(userId, limit, offset)
      .all();
    return results;
  },
  count: async (env, userId = null) =>
    (await env.DB.prepare(`SELECT COUNT(*) n FROM requests ${userId ? 'WHERE user_id = ?1' : 'WHERE ?1 IS NULL'}`).bind(userId).first()).n,
};

export const Settings = {
  get: async (env, key) => (await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first())?.value ?? null,
  set: (env, key, value) =>
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind(key, value)
      .run(),
  del: (env, key) => env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(key).run(),
};

/** Превью-хостинг сайтов. */
export const Sites = {
  async save(env, userId, name, files) {
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
    await env.DB.prepare('INSERT INTO sites (id, user_id, name, files, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, userId, name, JSON.stringify(files), Date.now())
      .run();
    return id;
  },
  get: (env, id) => env.DB.prepare('SELECT * FROM sites WHERE id = ?').bind(id).first(),
  meta: (env, id) => env.DB.prepare('SELECT id, user_id, name, permanent, created_at FROM sites WHERE id = ?').bind(id).first(),
  makePermanent: (env, id) => env.DB.prepare('UPDATE sites SET permanent = 1 WHERE id = ?').bind(id).run(),
  latest: (env, userId) => env.DB.prepare('SELECT id, name, permanent, created_at FROM sites WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').bind(userId).first(),
};

/** 📂 Мои работы. data — JSON: картинка { photo, prompt }, документ { files: [{ id, name }] }, сайт { site, zip, memory, name }. */
export const Works = {
  async add(env, userId, kind, title, data) {
    await env.DB.prepare('INSERT INTO works (user_id, kind, title, data, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, kind, String(title).slice(0, 120), JSON.stringify(data), Date.now())
      .run();
    // Храним последние 60 работ на человека
    await env.DB.prepare('DELETE FROM works WHERE user_id = ?1 AND id NOT IN (SELECT id FROM works WHERE user_id = ?1 ORDER BY id DESC LIMIT 60)')
      .bind(userId)
      .run();
  },
  list: async (env, userId, limit, offset) =>
    (await env.DB.prepare('SELECT id, kind, title, created_at FROM works WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?').bind(userId, limit, offset).all()).results,
  count: async (env, userId) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM works WHERE user_id = ?').bind(userId).first()).n,
  get: (env, userId, id) => env.DB.prepare('SELECT * FROM works WHERE user_id = ? AND id = ?').bind(userId, id).first(),
};
