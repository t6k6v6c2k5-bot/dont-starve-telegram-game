import { Usage, Users } from './db.js';

export const KIND_LABEL = { chat: 'сообщений', image: 'картинок', project: 'проектов' };

export const isAdmin = (cfg, id) => cfg.adminIds.includes(Number(id));

export function limitsFor(cfg, user) {
  if (isAdmin(cfg, user.id)) return { chat: Infinity, image: Infinity, project: Infinity, tokens: Infinity };
  return cfg.limits[user.plan] ?? cfg.limits.free;
}

export function planName(cfg, user) {
  if (isAdmin(cfg, user.id)) return '👑 Админ (безлимит)';
  return user.plan === 'vip' ? '💎 VIP' : '🆓 Free';
}

/** Проверяет лимиты и списывает одно действие. { ok: true } | { ok: false, reason } */
export async function reserve(env, cfg, user, kind, { skipCooldown = false } = {}) {
  if (user.banned) return { ok: false, reason: '⛔ Доступ к боту для вас закрыт.' };
  const admin = isAdmin(cfg, user.id);
  const wait = cfg.cooldownSeconds * 1000 - (Date.now() - user.last_request_at);
  if (!admin && !skipCooldown && wait > 0) return { ok: false, reason: `🕐 Не так быстро! Подождите ${Math.ceil(wait / 1000)} сек.` };

  const [g, used] = await Promise.all([Usage.globalDay(env, cfg), Usage.get(env, cfg, user.id)]);
  if (!admin && (g.tokens >= cfg.globalTokensPerDay || g.cost >= cfg.globalCostPerDayUsd)) {
    return { ok: false, reason: '🔋 Бот исчерпал дневной бюджет. Возвращайтесь завтра!' };
  }
  const lim = limitsFor(cfg, user);
  if (used.tokens >= lim.tokens) {
    return { ok: false, reason: '📉 Дневной лимит токенов исчерпан. Лимиты обновятся в полночь — загляните в 👤 Кабинет.' };
  }
  if (used[kind] >= lim[kind]) {
    return { ok: false, reason: `📉 Лимит ${KIND_LABEL[kind]} на сегодня исчерпан (${lim[kind]}). Обновится в полночь.` };
  }
  await Promise.all([Usage.bump(env, cfg, user.id, kind, 1), Users.set(env, user.id, 'last_request_at', Date.now())]);
  return { ok: true };
}

export const refund = (env, cfg, userId, kind) => Usage.bump(env, cfg, userId, kind, -1);

export async function recordUsage(env, cfg, userId, usage) {
  if (!usage) return;
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const output = usage.output_tokens ?? 0;
  const cost = (input * cfg.priceInputPerM + output * cfg.priceOutputPerM) / 1_000_000;
  await Usage.addTokens(env, cfg, userId, input + output, cost);
}
