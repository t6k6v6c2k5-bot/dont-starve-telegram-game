import { config } from './config.js';
import { Usage, Users } from './db.js';

const inFlight = new Set(); // один запрос за раз на пользователя

export const KIND_LABEL = { chat: 'сообщений', image: 'картинок', project: 'проектов' };

export function isAdmin(userId) {
  return config.adminIds.includes(Number(userId));
}

export function limitsFor(user) {
  if (isAdmin(user.id)) return { chat: Infinity, image: Infinity, project: Infinity, tokens: Infinity };
  return config.limits[user.plan] ?? config.limits.free;
}

export function planName(user) {
  if (isAdmin(user.id)) return '👑 Админ (безлимит)';
  return user.plan === 'vip' ? '💎 VIP' : '🆓 Free';
}

/**
 * Проверяет лимиты и «бронирует» одно действие. Возвращает { ok: true, release } или { ok: false, reason }.
 * release(success) — вызвать после выполнения; при ошибке списанное действие возвращается.
 */
export function reserve(user, kind, { skipCooldown = false } = {}) {
  if (user.banned) return { ok: false, reason: '⛔ Доступ к боту для вас закрыт.' };
  if (inFlight.has(user.id)) return { ok: false, reason: '⏳ Подождите, я ещё обрабатываю ваш прошлый запрос.' };

  const admin = isAdmin(user.id);
  const wait = config.cooldownSeconds * 1000 - (Date.now() - user.last_request_at);
  if (!admin && !skipCooldown && wait > 0) return { ok: false, reason: `🕐 Не так быстро! Подождите ${Math.ceil(wait / 1000)} сек.` };

  const g = Usage.globalDay();
  if (!admin && (g.tokens >= config.globalTokensPerDay || g.cost >= config.globalCostPerDayUsd)) {
    return { ok: false, reason: '🔋 Бот исчерпал дневной бюджет. Возвращайтесь завтра!' };
  }

  const lim = limitsFor(user);
  const used = Usage.get(user.id);
  if (used.tokens >= lim.tokens) {
    return { ok: false, reason: '📉 Дневной лимит токенов исчерпан. Лимиты обновятся в полночь — загляните в 👤 Кабинет.' };
  }
  if (used[kind] >= lim[kind]) {
    return {
      ok: false,
      reason: `📉 Лимит ${KIND_LABEL[kind]} на сегодня исчерпан (${lim[kind]}). Обновится в полночь.`,
    };
  }

  inFlight.add(user.id);
  Usage.bump(user.id, kind, 1);
  Users.set(user.id, 'last_request_at', Date.now());

  let done = false;
  return {
    ok: true,
    release(success) {
      if (done) return;
      done = true;
      inFlight.delete(user.id);
      if (!success) Usage.bump(user.id, kind, -1);
    },
  };
}

export function recordUsage(userId, usage) {
  if (!usage) return;
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const output = usage.output_tokens ?? 0;
  const cost = (input * config.priceInputPerM + output * config.priceOutputPerM) / 1_000_000;
  Usage.addTokens(userId, input + output, cost);
}
