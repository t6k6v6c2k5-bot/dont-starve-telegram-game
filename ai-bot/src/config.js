// Все настройки берутся из переменных окружения (.env или панель хостинга).
const int = (name, def) => {
  const v = process.env[name];
  if (v === undefined || v === '') return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};
const str = (name, def = '') => process.env[name] ?? def;

export const config = {
  botName: str('BOT_NAME', 'NEXUS AI'),
  telegramToken: str('TELEGRAM_BOT_TOKEN'),
  adminIds: str('ADMIN_IDS')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number),

  // Claude
  model: str('CLAUDE_MODEL', 'claude-opus-5-5'),
  chatEffort: str('CHAT_EFFORT', 'low'), // low | medium | high
  codeEffort: str('CODE_EFFORT', 'high'),
  priceInputPerM: int('PRICE_INPUT_PER_M', 4), // $ за 1M входных токенов (Opus 5.5)
  priceOutputPerM: int('PRICE_OUTPUT_PER_M', 20), // $ за 1M выходных токенов

  // Генерация картинок через Cloudflare Workers AI (FLUX). Если не задано — бот рисует SVG через Claude.
  cfAccountId: str('CLOUDFLARE_ACCOUNT_ID'),
  cfApiToken: str('CLOUDFLARE_API_TOKEN'),
  cfImageModel: str('CLOUDFLARE_IMAGE_MODEL', '@cf/black-forest-labs/flux-1-schnell'),

  // Хранилище
  dbPath: str('DB_PATH', './data/bot.db'),
  timezone: str('BOT_TIMEZONE', 'Europe/Moscow'),

  // Лимиты на пользователя в сутки
  limits: {
    free: {
      chat: int('FREE_CHAT_PER_DAY', 30),
      image: int('FREE_IMAGES_PER_DAY', 5),
      project: int('FREE_PROJECTS_PER_DAY', 2),
      tokens: int('FREE_TOKENS_PER_DAY', 80_000),
    },
    vip: {
      chat: int('VIP_CHAT_PER_DAY', 200),
      image: int('VIP_IMAGES_PER_DAY', 30),
      project: int('VIP_PROJECTS_PER_DAY', 10),
      tokens: int('VIP_TOKENS_PER_DAY', 600_000),
    },
  },
  globalTokensPerDay: int('GLOBAL_TOKENS_PER_DAY', 3_000_000), // общий потолок на весь бот
  globalCostPerDayUsd: int('GLOBAL_COST_PER_DAY_USD', 20), // и в долларах
  cooldownSeconds: int('COOLDOWN_SECONDS', 4),
  maxInputChars: int('MAX_INPUT_CHARS', 4000),
  historyMessages: int('HISTORY_MESSAGES', 12), // сколько последних реплик помнить
};

export function assertConfig() {
  const missing = [];
  if (!config.telegramToken) missing.push('TELEGRAM_BOT_TOKEN');
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) missing.push('ANTHROPIC_API_KEY');
  if (missing.length) {
    console.error(`Не заданы переменные окружения: ${missing.join(', ')}. Смотри .env.example`);
    process.exit(1);
  }
}
