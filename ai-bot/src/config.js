// Настройки берутся из переменных воркера (wrangler.jsonc → vars, секреты — через dashboard / wrangler secret).
export function makeConfig(env) {
  const int = (name, def) => {
    const v = env[name];
    if (v === undefined || v === '') return def;
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
  };
  const str = (name, def = '') => (env[name] ?? def) + '';
  return {
    botName: str('BOT_NAME', 'NEXUS AI'),
    botUsername: str('BOT_USERNAME', '').replace(/^@/, ''),
    // 🎁 Рефералы: другу-пригласившему и новичку (начисляются пакетами, не сгорают)
    refBonus: { image: int('REF_BONUS_IMAGES', 10), project: int('REF_BONUS_SITES', 1), friendImage: int('REF_FRIEND_IMAGES', 3) },
    support: str('SUPPORT_USERNAME', '').replace(/^@/, ''),
    adminKey: str('ADMIN_KEY'),
    publicUrl: str('PUBLIC_URL', '').replace(/\/$/, ''),
    siteDays: int('SITE_PREVIEW_DAYS', 30),
    telegramToken: str('TELEGRAM_BOT_TOKEN'),
    anthropicKey: str('ANTHROPIC_API_KEY'),
    anthropicBaseUrl: str('ANTHROPIC_API_BASE') || undefined, // для тестов
    telegramRoot: str('TELEGRAM_API_ROOT', 'https://api.telegram.org'), // для тестов
    adminIds: str('ADMIN_IDS').split(',').map((s) => s.trim()).filter(Boolean).map(Number),

    model: str('CLAUDE_MODEL', 'claude-opus-5-5'),
    chatEffort: str('CHAT_EFFORT', 'low'),
    codeEffort: str('CODE_EFFORT', 'medium'),
    priceInputPerM: int('PRICE_INPUT_PER_M', 4),
    priceOutputPerM: int('PRICE_OUTPUT_PER_M', 20),

    artEffort: str('ART_EFFORT', 'medium'),
    rasterModel: str('RASTER_MODEL', '@cf/black-forest-labs/flux-2-klein-9b'),
    sttModel: str('STT_MODEL', '@cf/openai/whisper-large-v3-turbo'),
    imageModel: str('IMAGE_MODEL', '@cf/black-forest-labs/flux-1-schnell'),
    timezone: str('BOT_TIMEZONE', 'Europe/Kyiv'),

    limits: {
      free: {
        chat: int('FREE_CHAT_PER_DAY', 30),
        image: int('FREE_IMAGES_PER_DAY', 5),
        project: int('FREE_PROJECTS_PER_DAY', 2),
        doc: int('FREE_DOCS_PER_DAY', 2),
        tokens: int('FREE_TOKENS_PER_DAY', 80000),
      },
      vip: {
        chat: int('VIP_CHAT_PER_DAY', 200),
        image: int('VIP_IMAGES_PER_DAY', 20),
        project: int('VIP_PROJECTS_PER_DAY', 10),
        doc: int('VIP_DOCS_PER_DAY', 5),
        tokens: int('VIP_TOKENS_PER_DAY', 600000),
      },
    },
    globalTokensPerDay: int('GLOBAL_TOKENS_PER_DAY', 3000000),
    globalCostPerDayUsd: int('GLOBAL_COST_PER_DAY_USD', 20),
    cooldownSeconds: int('COOLDOWN_SECONDS', 4),
    maxInputChars: int('MAX_INPUT_CHARS', 4096),
    historyMessages: int('HISTORY_MESSAGES', 12),
    webSearchUsd: 0.01, // цена одного веб-поиска
    criticEnabled: str('CRITIC', 'on') !== 'off',
    projectFixThreshold: int('CRITIC_FIX_BELOW', 8), // исправлять проект, если оценка критика ниже
    imageRedoThreshold: int('CRITIC_IMAGE_REDO_BELOW', 7),
  };
}
