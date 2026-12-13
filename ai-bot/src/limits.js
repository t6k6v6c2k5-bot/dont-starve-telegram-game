import { Usage, Users } from './db.js';

export const KIND_LABEL = { chat: 'сообщений', image: 'картинок', project: 'проектов', doc: 'документов' };

export const isAdmin = (cfg, id) => cfg.adminIds.includes(Number(id));
export const isVip = (user) => user.plan === 'vip' || (user.vip_until ?? 0) > Date.now();

export function limitsFor(cfg, user) {
  if (isAdmin(cfg, user.id)) return { chat: Infinity, image: Infinity, project: Infinity, doc: Infinity, tokens: Infinity };
  return isVip(user) ? cfg.limits.vip : cfg.limits.free;
}

export function vipUntilText(cfg, user) {
  if (user.plan === 'vip') return 'навсегда';
  return new Intl.DateTimeFormat('ru-RU', { timeZone: cfg.timezone, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(
    new Date(user.vip_until),
  );
}

export function planName(cfg, user) {
  if (isAdmin(cfg, user.id)) return '👑 Админ (безлимит)';
  if (isVip(user)) return `💎 VIP (до ${vipUntilText(cfg, user)})`;
  return '🆓 Free';
}

/**
 * Проверяет лимиты и списывает одно действие.
 * → { ok: true, source: 'daily' | 'credit' } | { ok: false, reason, offer?: kind }
 * Сначала тратится дневной лимит, когда он кончился — купленные пакеты.
 */
export async function reserve(env, cfg, user, kind, { skipCooldown = false } = {}) {
  if (user.banned) return { ok: false, reason: '⛔ Доступ к боту для вас закрыт.' };
  const admin = isAdmin(cfg, user.id);
  const wait = cfg.cooldownSeconds * 1000 - (Date.now() - user.last_request_at);
  if (!admin && !skipCooldown && wait > 0) return { ok: false, reason: `🕐 Не так быстро! Подождите ${Math.ceil(wait / 1000)} сек.` };

  const [g, used] = await Promise.all([Usage.globalDay(env, cfg), Usage.get(env, cfg, user.id)]);
  const lim = limitsFor(cfg, user);
  const dailyLeft = used[kind] < lim[kind] && used.tokens < lim.tokens;
  const hasCredit = (user[`credits_${kind}`] ?? 0) > 0;
  const paying = isVip(user) || hasCredit;

  // Общий дневной бюджет защищает от бесплатных пользователей; платящих не останавливаем
  const budgetOver = g.tokens >= cfg.globalTokensPerDay || g.cost >= cfg.globalCostPerDayUsd;
  if (!admin && !paying && budgetOver) {
    return {
      ok: false,
      reason: '🔋 Бесплатный лимит бота на сегодня закончился — возвращайтесь завтра.\nИли возьмите ⭐ VIP / пакет — для них ограничения нет.',
      offer: kind,
    };
  }

  let source = null;
  if (dailyLeft) source = 'daily';
  else if (hasCredit && (await Users.useCredit(env, user.id, kind))) source = 'credit';

  if (!source) {
    const why =
      used.tokens >= lim.tokens
        ? '📉 Дневной лимит токенов исчерпан.'
        : `📉 Лимит ${KIND_LABEL[kind]} на сегодня исчерпан (${lim[kind]}).`;
    return { ok: false, reason: `${why} Обновится в полночь.\n\n⭐ Не хотите ждать? Возьмите VIP или пакет — это пара кликов.`, offer: kind };
  }

  await Promise.all([Usage.bump(env, cfg, user.id, kind, 1), Users.set(env, user.id, 'last_request_at', Date.now())]);
  return { ok: true, source };
}

/** Вернуть попытку, если запрос упал. */
export async function refund(env, cfg, userId, kind, source = 'daily') {
  await Usage.bump(env, cfg, userId, kind, -1);
  if (source === 'credit') await Users.addCredits(env, userId, kind, 1);
}

export async function recordUsage(env, cfg, userId, usage) {
  if (!usage) return;
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const output = usage.output_tokens ?? 0;
  const searches = (usage.server_tool_use?.web_search_requests ?? 0);
  const cost = (input * cfg.priceInputPerM + output * cfg.priceOutputPerM) / 1_000_000 + searches * cfg.webSearchUsd;
  await Usage.addTokens(env, cfg, userId, input + output, cost);
}

/** Проверка без списания: будет ли доступно действие (для брифа перед проектом). */
export async function canReserve(env, cfg, user, kind) {
  if (isAdmin(cfg, user.id)) return { ok: true };
  const used = await Usage.get(env, cfg, user.id);
  const lim = limitsFor(cfg, user);
  if ((used[kind] < lim[kind] && used.tokens < lim.tokens) || (user[`credits_${kind}`] ?? 0) > 0) return { ok: true };
  return {
    ok: false,
    reason: `📉 Лимит ${KIND_LABEL[kind]} на сегодня исчерпан (${lim[kind]}). Обновится в полночь.\n\n⭐ Возьмите пакет или VIP — и сразу продолжим.`,
    offer: kind,
  };
}
