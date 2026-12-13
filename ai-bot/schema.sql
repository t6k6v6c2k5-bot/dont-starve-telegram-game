CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  banned INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'chat',
  last_project TEXT,
  created_at INTEGER NOT NULL,
  last_request_at INTEGER NOT NULL DEFAULT 0,
  vip_until INTEGER NOT NULL DEFAULT 0,
  credits_chat INTEGER NOT NULL DEFAULT 0,
  credits_image INTEGER NOT NULL DEFAULT 0,
  credits_project INTEGER NOT NULL DEFAULT 0,
  credits_doc INTEGER NOT NULL DEFAULT 0,
  last_image TEXT,
  brief TEXT,
  lang TEXT,
  referred_by INTEGER,
  ref_rewarded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS usage (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  chat INTEGER NOT NULL DEFAULT 0,
  image INTEGER NOT NULL DEFAULT 0,
  project INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  doc INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS usage_day ON usage(day);
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS history_user ON history(user_id, id);
CREATE TABLE IF NOT EXISTS payments (
  charge_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  product TEXT NOT NULL,
  stars INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  refunded INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id);

-- Журнал запросов (лента в админке)
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS requests_user ON requests(user_id, id);

-- Служебные настройки (черновик рассылки и т.п.)
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

-- Бриф проекта: уточняющие вопросы перед сборкой сайта (users.brief, JSON)
-- ALTER TABLE users ADD COLUMN brief TEXT;  -- для существующей базы

-- Превью-хостинг готовых сайтов: /s/<id>/
CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT,
  files TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  permanent INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sites_user ON sites(user_id, created_at);

-- Язык интерфейса (по языку Telegram) и реферальная программа
-- ALTER TABLE users ADD COLUMN lang TEXT;
-- ALTER TABLE users ADD COLUMN referred_by INTEGER;
-- ALTER TABLE users ADD COLUMN ref_rewarded INTEGER NOT NULL DEFAULT 0;
-- Превью сайта навсегда (оплачено)
-- ALTER TABLE sites ADD COLUMN permanent INTEGER NOT NULL DEFAULT 0;

-- 📂 Мои работы: картинки, документы, сайты
CREATE TABLE IF NOT EXISTS works (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS works_user ON works(user_id, id);
