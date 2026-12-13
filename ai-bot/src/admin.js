// Админ-панель на inline-кнопках: сводка, график, пользователи, лента запросов, продажи, рассылка.
import { Payments, Requests, Settings, Usage, Users, today } from './db.js';
import { isVip, planName } from './limits.js';
import { inline } from './telegram.js';
import { PRODUCTS } from './payments.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = (n) => Number(n ?? 0).toLocaleString('ru-RU');
const usd = (n) => '$' + Number(n ?? 0).toFixed(2);
const DAY = 24 * 60 * 60 * 1000;
const KIND_ICON = { chat: '💬', image: '🎨', project: '💻', doc: '📄' };
const PAGE = 8;
const FEED = 10;

const dayAgo = (cfg, n) => new Intl.DateTimeFormat('en-CA', { timeZone: cfg.timezone }).format(new Date(Date.now() - n * DAY));
const name = (u) => (u.username ? '@' + u.username : u.first_name || String(u.id ?? u.user_id));
function ago(ms) {
  if (!ms) return '—';
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'только что';
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
  return `${Math.floor(s / 86400)} дн назад`;
}
const dateStr = (cfg, ms) =>
  ms ? new Intl.DateTimeFormat('ru-RU', { timeZone: cfg.timezone, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ms)) : '—';
const short = (t, n) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

const homeKb = inline([
  [['📈 По дням', 'adm:days'], ['👥 Пользователи', 'adm:users:0']],
  [['💬 Что пишут', 'adm:feed:0'], ['💰 Продажи', 'adm:sales']],
  [['📣 Рассылка', 'adm:bc'], ['🔄 Обновить', 'adm:home']],
]);
const backKb = (extra = []) => inline([...extra, [['⬅️ В админку', 'adm:home']]]);

async function sumSince(env, day) {
  return env.DB.prepare(
    `SELECT COALESCE(SUM(chat),0) chat, COALESCE(SUM(image),0) image, COALESCE(SUM(project),0) project, COALESCE(SUM(doc),0) doc,
            COALESCE(SUM(cost),0) cost, COUNT(DISTINCT user_id) users FROM usage WHERE day >= ?`,
  )
    .bind(day)
    .first();
}

async function viewHome(env, cfg) {
  const now = Date.now();
  const [u, t, w, m, pay, pay7] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) total, SUM(created_at >= ?1) d1, SUM(created_at >= ?2) d7,
              SUM(plan = 'vip' OR vip_until > ?3) vip, SUM(banned = 1) banned FROM users`,
    )
      .bind(now - DAY, now - 7 * DAY, now)
      .first(),
    sumSince(env, today(cfg)),
    sumSince(env, dayAgo(cfg, 6)),
    sumSince(env, dayAgo(cfg, 29)),
    Payments.stats(env, now - DAY),
    Payments.stats(env, now - 7 * DAY),
  ]);
  const line = (x) => `💬 ${fmt(x.chat)} · 🎨 ${fmt(x.image)} · 💻 ${fmt(x.project)} · 📄 ${fmt(x.doc)}`;
  return `👑 <b>Админка ${esc(cfg.botName)}</b>

👥 <b>Пользователи:</b> ${fmt(u.total)}
🆕 Новых: за 24 ч — ${fmt(u.d1)} · за 7 дн — ${fmt(u.d7)}
🔥 Активных: сегодня — ${fmt(t.users)} · 7 дн — ${fmt(w.users)} · 30 дн — ${fmt(m.users)}
💎 VIP: ${fmt(u.vip)} · ⛔ Бан: ${fmt(u.banned)}

📊 <b>Запросы</b>
Сегодня: ${line(t)}
7 дней: ${line(w)}
30 дней: ${line(m)}

💵 <b>Расход на ИИ</b>: сегодня ${usd(t.cost)} / ${usd(cfg.globalCostPerDayUsd)} · 7 дн ${usd(w.cost)} · 30 дн ${usd(m.cost)}
⭐ <b>Продажи</b>: 24 ч — ${fmt(pay.today)}⭐ · 7 дн — ${fmt(pay7.today)}⭐ · всего — ${fmt(pay.total)}⭐`;
}

async function viewDays(env, cfg) {
  const { results } = await env.DB.prepare(
    `SELECT day, COUNT(*) users, SUM(chat + image + project + doc) req, SUM(cost) cost
     FROM usage WHERE day >= ? GROUP BY day ORDER BY day`,
  )
    .bind(dayAgo(cfg, 13))
    .all();
  const byDay = Object.fromEntries(results.map((r) => [r.day, r]));
  const days = Array.from({ length: 14 }, (_, i) => dayAgo(cfg, 13 - i)).map((d) => byDay[d] ?? { day: d, users: 0, req: 0, cost: 0 });
  const max = Math.max(1, ...days.map((d) => d.req));
  const rows = days.map((d) => {
    const b = '█'.repeat(Math.round((d.req / max) * 10)) || '·';
    return `${d.day.slice(8)}.${d.day.slice(5, 7)} ${b.padEnd(10)} ${String(d.req).padStart(4)} зап · ${String(d.users).padStart(3)} чел · ${usd(d.cost)}`;
  });
  return `📈 <b>Последние 14 дней</b>\n<pre>${esc(rows.join('\n'))}</pre>`;
}

async function viewUsers(env, cfg, page) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM users ORDER BY COALESCE(last_request_at, created_at) DESC LIMIT ? OFFSET ?',
  )
    .bind(PAGE + 1, page * PAGE)
    .all();
  const list = results.slice(0, PAGE);
  const total = await Users.count(env);
  const text =
    `👥 <b>Пользователи</b> (${fmt(total)}), по последней активности — стр. ${page + 1}\n\n` +
    (list
      .map(
        (u, i) =>
          `${page * PAGE + i + 1}. ${u.banned ? '⛔ ' : isVip(u) ? '💎 ' : ''}<b>${esc(name(u))}</b> <code>${u.id}</code> — ${ago(u.last_request_at || u.created_at)}`,
      )
      .join('\n') || 'Пока никого.');
  const kb = list.map((u) => [[`${u.banned ? '⛔' : isVip(u) ? '💎' : '👤'} ${short(name(u), 28)}`, `adm:u:${u.id}`]]);
  const nav = [];
  if (page > 0) nav.push(['◀️', `adm:users:${page - 1}`]);
  if (results.length > PAGE) nav.push(['▶️', `adm:users:${page + 1}`]);
  if (nav.length) kb.push(nav);
  return { text, kb: backKb(kb) };
}

async function viewUser(env, cfg, id) {
  const u = await Users.get(env, id);
  if (!u) return { text: 'Пользователь не найден.', kb: backKb() };
  const [t, d, reqN, stars, last] = await Promise.all([
    Usage.totals(env, id),
    Usage.get(env, cfg, id),
    Requests.count(env, id),
    env.DB.prepare('SELECT COALESCE(SUM(stars),0) s, COUNT(*) n FROM payments WHERE user_id = ? AND refunded = 0').bind(id).first(),
    Requests.feed(env, { userId: id, limit: 5 }),
  ]);
  const lastTxt = last.map((r) => `${KIND_ICON[r.kind] ?? '•'} <i>${esc(short(r.text, 110))}</i> — ${ago(r.created_at)}`).join('\n');
  const text = `👤 <b>${esc(u.first_name ?? '—')}</b>${u.username ? ` (@${esc(u.username)})` : ''}
🆔 <code>${u.id}</code>
🏷 Тариф: <b>${planName(cfg, u, 'ru')}</b>${u.banned ? ' · ⛔ <b>ЗАБАНЕН</b>' : ''}
📅 С нами с ${dateStr(cfg, u.created_at)} · активен ${ago(u.last_request_at)}

📊 Сегодня: 💬 ${fmt(d.chat)} · 🎨 ${fmt(d.image)} · 💻 ${fmt(d.project)} · 📄 ${fmt(d.doc)} · ${usd(d.cost)}
📊 Всего: 💬 ${fmt(t.chat)} · 🎨 ${fmt(t.image)} · 💻 ${fmt(t.project)} · 📄 ${fmt(t.doc)}
💵 Обошёлся в ${usd(t.cost)} · 🔢 ${fmt(t.tokens)} токенов
⭐ Заплатил: ${fmt(stars.s)}⭐ (${fmt(stars.n)} покупок)
🎒 Пакеты: 💬 ${fmt(u.credits_chat)} · 🎨 ${fmt(u.credits_image)} · 💻 ${fmt(u.credits_project)} · 📄 ${fmt(u.credits_doc)}

💬 <b>Последние запросы</b> (всего ${fmt(reqN)}):
${lastTxt || '—'}

✉️ Ответить: <code>/reply ${u.id} текст</code>`;
  const kb = inline([
    [['💬 Все его запросы', `adm:uf:${id}:0`]],
    [['💎 +30 дней VIP', `adm:vip:${id}`], ['🆓 Снять VIP', `adm:unvip:${id}`]],
    [u.banned ? ['✅ Разбанить', `adm:unban:${id}`] : ['⛔ Забанить', `adm:ban:${id}`]],
    [['⬅️ К списку', 'adm:users:0'], ['🏠 Админка', 'adm:home']],
  ]);
  return { text, kb };
}

async function viewFeed(env, cfg, page, userId = null) {
  const rows = await Requests.feed(env, { userId, limit: FEED + 1, offset: page * FEED });
  const list = rows.slice(0, FEED);
  const head = userId ? `💬 <b>Запросы пользователя</b> <code>${userId}</code>` : '💬 <b>Что пишут</b> — свежие запросы';
  const text =
    `${head} (стр. ${page + 1})\n\n` +
    (list
      .map(
        (r) =>
          `${KIND_ICON[r.kind] ?? '•'} ${userId ? '' : `<b>${esc(short(name(r), 24))}</b> · `}${ago(r.created_at)}\n<i>${esc(short(r.text, 220))}</i>`,
      )
      .join('\n\n') || 'Пока пусто.');
  const base = userId ? `adm:uf:${userId}:` : 'adm:feed:';
  const nav = [];
  if (page > 0) nav.push(['◀️ Новее', base + (page - 1)]);
  if (rows.length > FEED) nav.push(['Старее ▶️', base + (page + 1)]);
  const kb = [];
  if (nav.length) kb.push(nav);
  if (userId) kb.push([['👤 Карточка', `adm:u:${userId}`]]);
  else {
    // быстрые переходы к авторам на странице
    const seen = [...new Map(list.map((r) => [r.user_id, r])).values()].slice(0, 4);
    for (let i = 0; i < seen.length; i += 2) kb.push(seen.slice(i, i + 2).map((r) => [`👤 ${short(name(r), 18)}`, `adm:u:${r.user_id}`]));
  }
  return { text, kb: backKb(kb) };
}

async function viewSales(env, cfg) {
  const now = Date.now();
  const [s, s7, s30, byProduct, recent] = await Promise.all([
    Payments.stats(env, now - DAY),
    Payments.stats(env, now - 7 * DAY),
    Payments.stats(env, now - 30 * DAY),
    env.DB.prepare('SELECT product, COUNT(*) n, SUM(stars) s FROM payments WHERE refunded = 0 GROUP BY product ORDER BY s DESC').all(),
    Payments.recent(env, 8),
  ]);
  const prod = byProduct.results.map((p) => `• ${esc(PRODUCTS[p.product]?.title ?? p.product)} — ${fmt(p.n)} шт · ${fmt(p.s)}⭐`).join('\n');
  const rec = recent
    .map(
      (p) =>
        `• ${dateStr(cfg, p.created_at)} · ${esc(PRODUCTS[p.product]?.title ?? p.product)} · ${p.stars}⭐ · <code>${p.user_id}</code>${p.refunded ? ' (возврат)' : ''}\n  <code>${esc(p.charge_id)}</code>`,
    )
    .join('\n');
  return `💰 <b>Продажи</b>

⭐ 24 ч: ${fmt(s.today)} · 7 дн: ${fmt(s7.today)} · 30 дн: ${fmt(s30.today)} · всего: ${fmt(s.total)} (${fmt(s.count)} покупок)

<b>По товарам:</b>
${prod || '—'}

<b>Последние:</b>
${rec || '—'}

↩️ Возврат: <code>/refund id_платежа</code>`;
}

async function viewBroadcast(env) {
  const draft = await Settings.get(env, 'broadcast_draft');
  const n = (await env.DB.prepare('SELECT COUNT(*) n FROM users WHERE banned = 0').first()).n;
  if (!draft)
    return {
      text: `📣 <b>Рассылка</b>\n\nОтправьте команду:\n<code>/broadcast текст сообщения</code>\n\nПотом я покажу превью и попрошу подтвердить. Получателей: ${fmt(n)}.`,
      kb: backKb(),
    };
  return {
    text: `📣 <b>Превью рассылки</b> — получат ${fmt(n)} чел.:\n\n${esc(draft)}`,
    kb: inline([[['✅ Отправить всем', 'adm:bcgo'], ['❌ Отмена', 'adm:bcno']], [['⬅️ В админку', 'adm:home']]]),
  };
}

/** /admin — открыть панель новым сообщением. */
export async function openAdmin(env, cfg, tg, chatId) {
  return tg.html(chatId, await viewHome(env, cfg), { reply_markup: homeKb });
}

/** /broadcast <текст> — сохранить черновик и показать превью. */
export async function draftBroadcast(env, cfg, tg, chatId, text) {
  if (!text) return tg.html(chatId, 'Использование: <code>/broadcast текст</code> (можно в несколько строк)');
  await Settings.set(env, 'broadcast_draft', text.slice(0, 3500));
  const v = await viewBroadcast(env);
  return tg.html(chatId, v.text, { reply_markup: v.kb });
}

/** Обработка нажатий adm:* (вызывать только для админов). */
export async function handleAdminCallback(env, cfg, tg, cq) {
  const chatId = cq.message?.chat.id;
  const msgId = cq.message?.message_id;
  const [, action, a, b] = cq.data.split(':');
  const show = async (text, kb) => {
    await tg.edit(chatId, msgId, text, { parse_mode: 'HTML', reply_markup: kb, link_preview_options: { is_disabled: true } });
    return tg.answer(cq.id);
  };
  const userAction = async (fn, note) => {
    const id = Number(a);
    await fn(id);
    await tg.answer(cq.id, note);
    const v = await viewUser(env, cfg, id);
    return tg.edit(chatId, msgId, v.text, { parse_mode: 'HTML', reply_markup: v.kb });
  };
  switch (action) {
    case 'home':
      return show(await viewHome(env, cfg), homeKb);
    case 'days':
      return show(await viewDays(env, cfg), backKb([[['🔄 Обновить', 'adm:days']]]));
    case 'users': {
      const v = await viewUsers(env, cfg, Number(a) || 0);
      return show(v.text, v.kb);
    }
    case 'u': {
      const v = await viewUser(env, cfg, Number(a));
      return show(v.text, v.kb);
    }
    case 'feed': {
      const v = await viewFeed(env, cfg, Number(a) || 0);
      return show(v.text, v.kb);
    }
    case 'uf': {
      const v = await viewFeed(env, cfg, Number(b) || 0, Number(a));
      return show(v.text, v.kb);
    }
    case 'sales':
      return show(await viewSales(env, cfg), backKb());
    case 'vip':
      return userAction((id) => Users.extendVip(env, id, 30 * DAY), '💎 +30 дней VIP');
    case 'unvip':
      return userAction(async (id) => {
        await Users.set(env, id, 'plan', 'free');
        await Users.set(env, id, 'vip_until', 0);
      }, '🆓 VIP снят');
    case 'ban':
      return userAction((id) => Users.set(env, id, 'banned', 1), '⛔ Забанен');
    case 'unban':
      return userAction((id) => Users.set(env, id, 'banned', 0), '✅ Разбанен');
    case 'bc': {
      const v = await viewBroadcast(env);
      return show(v.text, v.kb);
    }
    case 'bcno':
      await Settings.del(env, 'broadcast_draft');
      return show('❌ Рассылка отменена.', backKb());
    case 'bcgo': {
      const text = await Settings.get(env, 'broadcast_draft');
      if (!text) return show('Черновика нет — отправьте /broadcast текст', backKb());
      await Settings.del(env, 'broadcast_draft');
      const stub = env.AGENT.get(env.AGENT.idFromName('__broadcast__'));
      const ok = await stub.startBroadcast({ text, adminChat: chatId });
      return show(ok ? '🚀 Рассылка запущена. Пришлю отчёт, когда закончу.' : '⏳ Предыдущая рассылка ещё идёт.', backKb());
    }
    default:
      return tg.answer(cq.id);
  }
}

/**
 * Один шаг рассылки (вызывается из alarm Durable Object). Возвращает новое состояние или null, если всё.
 * state: { text, adminChat, cursor, ok, fail }
 */
export async function broadcastStep(env, tg, state, batch = 150) {
  const { results } = await env.DB.prepare('SELECT id FROM users WHERE banned = 0 AND id > ? ORDER BY id LIMIT ?')
    .bind(state.cursor, batch)
    .all();
  for (const { id } of results) {
    try {
      await tg.send(id, state.text);
      state.ok++;
    } catch (e) {
      const wait = Number(String(e.message).match(/retry after (\d+)/i)?.[1] ?? 0);
      if (wait) {
        // лимит Telegram — ждём и пробуем ещё раз, это не блокировка
        await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000));
        try {
          await tg.send(id, state.text);
          state.ok++;
        } catch {
          state.fail++;
        }
      } else state.fail++;
    }
    state.cursor = id;
    await new Promise((r) => setTimeout(r, 40)); // ~25 сообщений/с — в рамках лимитов Telegram
  }
  if (results.length < batch) {
    await tg
      .html(state.adminChat, `📣 <b>Рассылка завершена</b>\n✅ Доставлено: ${fmt(state.ok)}\n🚫 Не доставлено (заблокировали бота): ${fmt(state.fail)}`)
      .catch(() => {});
    return null;
  }
  return state;
}
