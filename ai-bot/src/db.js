// Работа с D1. Все функции принимают env (с биндингом DB) и cfg.
export function today(cfg) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: cfg.timezone }).format(new Date());
}

const KINDS = new Set(['chat', 'image', 'project']);
const USER_FIELDS = new Set(['plan', 'banned', 'mode', 'last_project', 'last_request_at']);

export const Users = {
  async upsert(env, from) {
    return env.DB.prepare(
      `INSERT INTO users (id, username, first_name, created_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name
       RETURNING *`,
    )
      .bind(from.id, from.username ?? null, from.first_name ?? null, Date.now())
      .first();
  },
  get: (env, id) => env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first(),
  findByUsername: (env, name) =>
    env.DB.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').bind(name.replace(/^@/, '')).first(),
  async set(env, id, field, value) {
    if (!USER_FIELDS.has(field)) throw new Error('bad field');
    await env.DB.prepare(`UPDATE users SET ${field} = ? WHERE id = ?`).bind(value, id).run();
  },
  count: async (env) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n,
};

const EMPTY = { chat: 0, image: 0, project: 0, tokens: 0, cost: 0 };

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
              COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost FROM usage WHERE user_id = ?`,
    )
      .bind(userId)
      .first(),
  globalDay: (env, cfg) =>
    env.DB.prepare(
      `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project,
              COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost, COUNT(*) users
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
