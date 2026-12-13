// Оплата звёздами Telegram (валюта XTR).
import { Payments, Sites, Users } from './db.js';
import { inline } from './telegram.js';
import { vipUntilText } from './limits.js';
import { tr } from './i18n.js';

const DAY = 24 * 60 * 60 * 1000;

// Цены подобраны так, чтобы покупка с запасом покрывала расходы на ИИ (≈ $0.013 выплаты за 1⭐).
// host — размещение конкретного сайта навсегда (payload host:<userId>:<siteId>).
export const PRODUCTS = {
  vip30: { stars: 499, vipDays: 30 },
  vip7: { stars: 149, vipDays: 7 },
  img20: { stars: 149, credit: ['image', 20] },
  chat100: { stars: 129, credit: ['chat', 100] },
  proj3: { stars: 249, credit: ['project', 3] },
  doc5: { stars: 149, credit: ['doc', 5] },
  host: { stars: 199, host: true },
};
export const HOST_STARS = PRODUCTS.host.stars;

const title = (lang, id) => tr(lang)(`p_${id}`);
const button = (lang, id) => `${title(lang, id)} — ${PRODUCTS[id].stars}⭐`;
const KIND_PACK = { image: 'img20', chat: 'chat100', project: 'proj3', doc: 'doc5' };

const credits = (user) =>
  [['💬', user.credits_chat], ['🎨', user.credits_image], ['💻', user.credits_project], ['📄', user.credits_doc]]
    .filter(([, n]) => n > 0)
    .map(([i, n]) => `${i} ${n}`)
    .join('  ');

export function shopText(cfg, user) {
  const t = tr(user.lang);
  const vip = (user.vip_until ?? 0) > Date.now() ? t('vip_active', vipUntilText(cfg, user)) : '';
  return t('shop', cfg.botName, cfg.limits.vip, cfg.limits.free, vip, credits(user));
}

export const shopKb = (lang) =>
  inline([['vip30'], ['vip7'], ['img20', 'chat100'], ['proj3', 'doc5']].map((row) => row.map((id) => [button(lang, id), `buy_${id}`])));

/** Кнопки под сообщением «лимит исчерпан». */
export const offerKb = (kind, lang) => {
  const pack = KIND_PACK[kind] ?? 'img20';
  return inline([[[button(lang, 'vip30'), 'buy_vip30']], [[button(lang, pack), `buy_${pack}`]], [[tr(lang)('btn_all_options'), 'shop']]]);
};

export async function sendInvoice(tg, cfg, chatId, user, productId) {
  const p = PRODUCTS[productId];
  if (!p || p.host) return;
  const t = tr(user.lang);
  await tg.call('sendInvoice', {
    chat_id: chatId,
    title: title(user.lang, productId),
    description: p.vipDays ? t('desc_vip', cfg.limits.vip, p.vipDays) : t('desc_pack'),
    payload: `${productId}:${user.id}`,
    currency: 'XTR',
    prices: [{ label: title(user.lang, productId), amount: p.stars }],
  });
}

/** Счёт «Сайт навсегда» для конкретного сайта пользователя. */
export async function sendHostInvoice(env, tg, chatId, user, siteId) {
  const t = tr(user.lang);
  const site = await Sites.meta(env, siteId);
  if (!site || site.user_id !== user.id) return tg.send(chatId, t('host_not_found'));
  if (site.permanent) return tg.send(chatId, t('host_already'));
  const name = site.name || siteId;
  await tg.call('sendInvoice', {
    chat_id: chatId,
    title: title(user.lang, 'host'),
    description: t('desc_host', name).slice(0, 255),
    payload: `host:${user.id}:${siteId}`,
    currency: 'XTR',
    prices: [{ label: title(user.lang, 'host'), amount: PRODUCTS.host.stars }],
  });
}

export async function handlePreCheckout(env, tg, q) {
  const [productId, , siteId] = String(q.invoice_payload).split(':');
  const p = PRODUCTS[productId];
  let ok = Boolean(p) && q.currency === 'XTR' && q.total_amount === p.stars;
  if (ok && p.host) {
    const site = await Sites.meta(env, siteId);
    ok = Boolean(site) && site.user_id === q.from.id && !site.permanent;
  }
  await tg.call('answerPreCheckoutQuery', {
    pre_checkout_query_id: q.id,
    ok,
    ...(ok ? {} : { error_message: tr((await Users.get(env, q.from.id))?.lang)('pay_bad') }),
  });
}

/** Начислить покупку после успешной оплаты. */
export async function handleSuccessfulPayment(env, cfg, tg, msg) {
  const sp = msg.successful_payment;
  const [productId, , siteId] = String(sp.invoice_payload).split(':');
  const p = PRODUCTS[productId];
  const userId = msg.from.id;
  const product = p?.host ? `host:${siteId}` : productId;
  const fresh = await Payments.insert(env, { chargeId: sp.telegram_payment_charge_id, userId, product, stars: sp.total_amount });
  if (!fresh) return; // повторная доставка того же платежа

  const user = await Users.get(env, userId);
  const t = tr(user?.lang);
  let text;
  if (p?.vipDays) {
    await Users.extendVip(env, userId, p.vipDays * DAY);
    text = t('pay_vip', vipUntilText(cfg, await Users.get(env, userId)));
  } else if (p?.credit) {
    await Users.addCredits(env, userId, p.credit[0], p.credit[1]);
    text = t('pay_pack', title(user?.lang, productId));
  } else if (p?.host) {
    await Sites.makePermanent(env, siteId);
    text = t('pay_host', `${cfg.publicUrl}/s/${siteId}/`);
  } else {
    text = t('pay_other');
  }
  await tg.html(msg.chat.id, text);

  const who = msg.from.username ? '@' + msg.from.username : userId;
  const what = p ? title('ru', productId) + (p.host ? ` (${cfg.publicUrl}/s/${siteId}/)` : '') : productId;
  await Promise.allSettled(
    cfg.adminIds.map((a) =>
      tg.html(a, `💰 Покупка: ${what} — ${sp.total_amount}⭐ от ${who} (<code>${userId}</code>)\nID платежа: <code>${sp.telegram_payment_charge_id}</code>`),
    ),
  );
}

/** Админ: вернуть звёзды и отменить начисление. */
export async function adminRefund(env, tg, chargeId) {
  const pay = await Payments.get(env, chargeId);
  if (!pay) return 'Платёж не найден. ID платежа есть в уведомлении о покупке и в /admin.';
  if (pay.refunded) return 'Этот платёж уже возвращён.';
  await tg.call('refundStarPayment', { user_id: pay.user_id, telegram_payment_charge_id: chargeId });
  await Payments.markRefunded(env, chargeId);
  const [id, siteId] = String(pay.product).split(':');
  const p = PRODUCTS[id];
  if (p?.vipDays) await Users.extendVip(env, pay.user_id, -p.vipDays * DAY);
  if (p?.credit) await Users.addCredits(env, pay.user_id, p.credit[0], -p.credit[1]);
  if (p?.host && siteId) await env.DB.prepare('UPDATE sites SET permanent = 0 WHERE id = ?').bind(siteId).run();
  return `✅ Возвращено ${pay.stars}⭐ пользователю ${pay.user_id}, начисление отменено.`;
}
