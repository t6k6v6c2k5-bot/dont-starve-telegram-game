CREATE TABLE IF NOT EXISTS residents (
  username   TEXT PRIMARY KEY,
  plot       INTEGER NOT NULL UNIQUE,
  level      INTEGER NOT NULL DEFAULT 1,
  job        TEXT NOT NULL,
  salary     INTEGER NOT NULL,
  coins      INTEGER NOT NULL DEFAULT 0,
  joined_at  INTEGER NOT NULL,
  active     INTEGER NOT NULL DEFAULT 1,
  source     TEXT NOT NULL DEFAULT 'instagram'
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT OR IGNORE INTO meta (key, value) VALUES ('next_plot', 0), ('budget', 0);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, text TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS blocklist (username TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS map_files (path TEXT PRIMARY KEY, type TEXT NOT NULL, body BLOB NOT NULL);
-- players: Telegram users who joined the game channel and made a character (one per account)
CREATE TABLE IF NOT EXISTS players (
  tg_id      INTEGER PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  look       TEXT NOT NULL,
  home       TEXT,
  moved_at   INTEGER NOT NULL DEFAULT 0,
  joined_at  INTEGER NOT NULL,
  checked_at INTEGER NOT NULL DEFAULT 0,
  active     INTEGER NOT NULL DEFAULT 1
);
