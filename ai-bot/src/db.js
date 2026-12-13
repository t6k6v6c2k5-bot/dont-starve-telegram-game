import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(path.resolve(config.dbPath)), { recursive: true });
export const db = new DatabaseSync(config.dbPath);

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  banned INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'chat',
  last_project TEXT,
  created_at INTEGER NOT NULL,
  last_request_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS usage (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  chat INTEGER NOT NULL DEFAULT 0,
  image INTEGER NOT NULL DEFAULT 0,
  project INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS history_user ON history(user_id, id);
`);

export function today() {
  // YYYY-MM-DD в часовом поясе бота — лимиты сбрасываются в полночь по этому поясу
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(new Date());
}

const KINDS = new Set(['chat', 'image', 'project']);

export const Users = {
  upsert(from) {
    db.prepare(
      `INSERT INTO users (id, username, first_name, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name`,
    ).run(from.id, from.username ?? null, from.first_name ?? null, Date.now());
    return Users.get(from.id);
  },
  get(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },
  findByUsername(username) {
    return db.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').get(username.replace(/^@/, ''));
  },
  set(id, field, value) {
    const allowed = ['plan', 'banned', 'mode', 'last_project', 'last_request_at'];
    if (!allowed.includes(field)) throw new Error('bad field');
    db.prepare(`UPDATE users SET ${field} = ? WHERE id = ?`).run(value, id);
  },
  count() {
    return db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  },
};

export const Usage = {
  get(userId, day = today()) {
    return (
      db.prepare('SELECT * FROM usage WHERE user_id = ? AND day = ?').get(userId, day) ?? {
        chat: 0, image: 0, project: 0, tokens: 0, cost: 0,
      }
    );
  },
  bump(userId, kind, delta = 1) {
    if (!KINDS.has(kind)) throw new Error('bad kind');
    db.prepare(
      `INSERT INTO usage (user_id, day, ${kind}) VALUES (?, ?, MAX(?, 0))
       ON CONFLICT(user_id, day) DO UPDATE SET ${kind} = MAX(${kind} + ?, 0)`,
    ).run(userId, today(), delta, delta);
  },
  addTokens(userId, tokens, cost) {
    db.prepare(
      `INSERT INTO usage (user_id, day, tokens, cost) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, day) DO UPDATE SET tokens = tokens + excluded.tokens, cost = cost + excluded.cost`,
    ).run(userId, today(), tokens, cost);
  },
  totals(userId) {
    return db
      .prepare(
        `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project,
                COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost FROM usage WHERE user_id = ?`,
      )
      .get(userId);
  },
  globalDay(day = today()) {
    return db
      .prepare(
        `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project,
                COALESCE(SUM(tokens),0) tokens, COALESCE(SUM(cost),0) cost, COUNT(*) users
         FROM usage WHERE day = ?`,
      )
      .get(day);
  },
  topToday(limit = 10) {
    return db
      .prepare(
        `SELECT u.user_id, us.username, us.first_name, u.tokens, u.cost, u.chat, u.image, u.project
         FROM usage u LEFT JOIN users us ON us.id = u.user_id
         WHERE u.day = ? ORDER BY u.cost DESC LIMIT ?`,
      )
      .all(today(), limit);
  },
};

export const History = {
  add(userId, role, content) {
    db.prepare('INSERT INTO history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)').run(
      userId, role, content, Date.now(),
    );
  },
  recent(userId, n) {
    const rows = db
      .prepare('SELECT role, content FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?')
      .all(userId, n)
      .reverse();
    // API требует, чтобы диалог начинался с user
    while (rows.length && rows[0].role !== 'user') rows.shift();
    return rows;
  },
  clear(userId) {
    db.prepare('DELETE FROM history WHERE user_id = ?').run(userId);
  },
};
