import { Usage, Users } from './db.js';
import { LOCALE, tr } from './i18n.js';

export const isAdmin = (cfg, id) => cfg.adminIds.includes(Number(id));
export const isVip = (user) => user.plan === 'vip' || (user.vip_until ?? 0) > Date.now();

export function limitsFor(cfg, user) {
  if (isAdmin(cfg, user.id)) return { chat: Infinity, image: Infinity, project: Infinity, doc: Infinity, tokens: Infinity };
  return isVip(user) ? cfg.limits.vip : cfg.limits.free;
}

export function vipUntilText(cfg, user, lang = user.lang) {
  if (user.plan === 'vip') return tr(lang)('forever');
  return new Intl.DateTimeFormat(LOCALE[lang] ?? 'uk-UA', { timeZone: cfg.timezone, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(
    new Date(user.vip_until),
  );
}

export function planName(cfg, user, lang = user.lang) {
  const t = tr(lang);
  if (isAdmin(cfg, user.id)) return t('plan_admin');
  if (isVip(user)) return t('plan_vip', vipUntilText(cfg, user, lang));
  return t('plan_free');
}

/**
 * Проверяет лимиты и списывает одно действие.
 * → { ok: true, source: 'daily' | 'credit' } | { ok: false, reason, offer?: kind }
 * Сначала тратится дневной лимит, когда он кончился — купленные пакеты.
 */
export async function reserve(env, cfg, user, kind, { skipCooldown = false } = {}) {
  const t = tr(user.lang);
  if (user.banned) return { ok: false, reason: t('banned') };
  const admin = isAdmin(cfg, user.id);
  const wait = cfg.cooldownSeconds * 1000 - (Date.now() - user.last_request_at);
  if (!admin && !skipCooldown && wait > 0) return { ok: false, reason: t('cooldown', Math.ceil(wait / 1000)) };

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
      reason: t('budget_over'),
      offer: kind,
    };
  }

  let source = null;
  if (dailyLeft) source = 'daily';
  else if (hasCredit && (await Users.useCredit(env, user.id, kind))) source = 'credit';

  if (!source) {
    const why = used.tokens >= lim.tokens ? t('limit_tokens') : t('limit_kind', t(`kind_${kind}`), lim[kind]);
    return { ok: false, reason: why + t('limit_wait'), offer: kind };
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
    reason: tr(user.lang)('limit_kind', tr(user.lang)(`kind_${kind}`), lim[kind]) + tr(user.lang)('limit_go'),
    offer: kind,
  };
}
