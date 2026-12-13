// Оплата звёздами Telegram (валюта XTR).
import { Payments, Users } from './db.js';
import { inline } from './telegram.js';
import { vipUntilText } from './limits.js';

const DAY = 24 * 60 * 60 * 1000;

// Цены подобраны так, чтобы покупка с запасом покрывала расходы на ИИ (≈ $0.013 выплаты за 1⭐).
export const PRODUCTS = {
  vip30: { title: '💎 VIP на 30 дней', stars: 499, vipDays: 30, button: '💎 VIP 30 дней — 499⭐' },
  vip7: { title: '💎 VIP на 7 дней', stars: 149, vipDays: 7, button: '💎 VIP 7 дней — 149⭐' },
  img20: { title: '🎨 +20 картинок', stars: 149, credit: ['image', 20], button: '🎨 +20 картинок — 149⭐' },
  chat100: { title: '💬 +100 сообщений', stars: 129, credit: ['chat', 100], button: '💬 +100 сообщений — 129⭐' },
  proj3: { title: '💻 +3 сайта / проекта', stars: 249, credit: ['project', 3], button: '💻 +3 сайта — 249⭐' },
  doc5: { title: '📄 +5 документов', stars: 149, credit: ['doc', 5], button: '📄 +5 документов — 149⭐' },
};

const KIND_PACK = { image: 'img20', chat: 'chat100', project: 'proj3', doc: 'doc5' };

function describe(cfg, p) {
  if (p.vipDays) {
    const v = cfg.limits.vip;
    return `Каждый день: ${v.chat} сообщений, ${v.image} картинок, ${v.project} сайтов, ${v.doc} документов. Без очереди при нагрузке. Срок ${p.vipDays} дн.`;
  }
  return 'Пакет не сгорает: тратится, когда закончится бесплатный дневной лимит.';
}

export function shopText(cfg, user) {
  const f = cfg.limits.free;
  const v = cfg.limits.vip;
  const credits = [['💬', user.credits_chat], ['🎨', user.credits_image], ['💻', user.credits_project], ['📄', user.credits_doc]]
    .filter(([, n]) => n > 0)
    .map(([i, n]) => `${i} ${n}`)
    .join('  ');
  const vip = (user.vip_until ?? 0) > Date.now() ? `\n✅ Ваш VIP действует до <b>${vipUntilText(cfg, user)}</b>\n` : '';
  return `⭐ <b>Магазин ${cfg.botName}</b>
${vip}
<b>💎 VIP — в день:</b>
<blockquote>💬 Сообщения — <b>${v.chat}</b>  <i>(бесплатно ${f.chat})</i>
🎨 Картинки — <b>${v.image}</b>  <i>(бесплатно ${f.image})</i>
💻 Сайты — <b>${v.project}</b>  <i>(бесплатно ${f.project})</i>
📄 Документы — <b>${v.doc}</b>  <i>(бесплатно ${f.doc})</i></blockquote>

<b>📦 Пакеты</b> — не сгорают, включаются, когда закончился дневной лимит.
${credits ? `🎒 У вас: ${credits}\n` : ''}
💳 Оплата звёздами Telegram — прямо в чате, без карт.`;
}

export const shopKb = () =>
  inline([['vip30'], ['vip7'], ['img20', 'chat100'], ['proj3', 'doc5']].map((row) => row.map((id) => [PRODUCTS[id].button, `buy_${id}`])));

/** Кнопки под сообщением «лимит исчерпан». */
export const offerKb = (kind) =>
  inline([[[PRODUCTS.vip30.button, 'buy_vip30']], [[PRODUCTS[KIND_PACK[kind] ?? 'img20'].button, `buy_${KIND_PACK[kind] ?? 'img20'}`]], [['⭐ Все варианты', 'shop']]]);

export async function sendInvoice(tg, cfg, chatId, userId, productId) {
  const p = PRODUCTS[productId];
  if (!p) return;
  await tg.call('sendInvoice', {
    chat_id: chatId,
    title: p.title,
    description: describe(cfg, p),
    payload: `${productId}:${userId}`,
    currency: 'XTR',
    prices: [{ label: p.title, amount: p.stars }],
  });
}

export async function handlePreCheckout(tg, q) {
  const [productId] = String(q.invoice_payload).split(':');
  const p = PRODUCTS[productId];
  const ok = Boolean(p) && q.currency === 'XTR' && q.total_amount === p.stars;
  await tg.call('answerPreCheckoutQuery', {
    pre_checkout_query_id: q.id,
    ok,
    ...(ok ? {} : { error_message: 'Товар не найден или цена изменилась. Откройте магазин заново: /shop' }),
  });
}

/** Начислить покупку после успешной оплаты. */
export async function handleSuccessfulPayment(env, cfg, tg, msg) {
  const sp = msg.successful_payment;
  const [productId] = String(sp.invoice_payload).split(':');
  const p = PRODUCTS[productId];
  const userId = msg.from.id;
  const fresh = await Payments.insert(env, { chargeId: sp.telegram_payment_charge_id, userId, product: productId, stars: sp.total_amount });
  if (!fresh) return; // повторная доставка того же платежа

  let text;
  if (p?.vipDays) {
    await Users.extendVip(env, userId, p.vipDays * DAY);
    const user = await Users.get(env, userId);
    text = `🎉 <b>Спасибо!</b> VIP активирован до <b>${vipUntilText(cfg, user)}</b>.\nЛимиты уже увеличены — пользуйтесь!`;
  } else if (p?.credit) {
    await Users.addCredits(env, userId, p.credit[0], p.credit[1]);
    text = `🎉 <b>Спасибо!</b> Начислено: ${p.title}.\nПакет включится, когда закончится дневной лимит.`;
  } else {
    text = '🎉 Оплата получена. Если что-то не начислилось — напишите /paysupport';
  }
  await tg.html(msg.chat.id, text);

  const who = msg.from.username ? '@' + msg.from.username : userId;
  await Promise.allSettled(
    cfg.adminIds.map((a) =>
      tg.html(a, `💰 Покупка: ${p?.title ?? productId} — ${sp.total_amount}⭐ от ${who} (<code>${userId}</code>)\nID платежа: <code>${sp.telegram_payment_charge_id}</code>`),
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
  const p = PRODUCTS[pay.product];
  if (p?.vipDays) await Users.extendVip(env, pay.user_id, -p.vipDays * DAY);
  if (p?.credit) await Users.addCredits(env, pay.user_id, p.credit[0], -p.credit[1]);
  return `✅ Возвращено ${pay.stars}⭐ пользователю ${pay.user_id}, начисление отменено.`;
}

export const PAYSUPPORT = `🛟 <b>Поддержка по оплате</b>

Покупки — это цифровые услуги бота: VIP-доступ и пакеты запросов. Они начисляются сразу после оплаты.
Если что-то не начислилось или списалось по ошибке — напишите администратору бота, указав дату покупки. Мы проверим и вернём звёзды, если услуга не была оказана.`;
