import { DurableObject } from 'cloudflare:workers';
import { makeConfig } from './config.js';
import { History, Requests, Sites, Usage, Users, Works } from './db.js';
import { broadcastStep, draftBroadcast, handleAdminCallback, openAdmin } from './admin.js';
import { isAdmin, limitsFor, planName, refund, reserve } from './limits.js';
import { inline, makeTg } from './telegram.js';
import { LANGS, LOCALE, mainMenu, menuKey, tr } from './i18n.js';
import { ideaAsk, runJob, testImagePipeline } from './jobs.js';
import { genRaster } from './images.js';
import { bannerHtml, sendBanner } from './design.js';
import { EXAMPLES, EXAMPLE_LANGS, clearExamples, examplesFor, getExample, readyCount, replayExample } from './examples.js';
import { hostingGuideHtml, renderArt, screenshots, serveSite } from './sites.js';
import { HOST_STARS, adminRefund, handlePreCheckout, handleSuccessfulPayment, offerKb, sendHostInvoice, sendInvoice, shopKb, shopText } from './payments.js';

const TEXT_EXT = /\.(txt|md|csv|json|js|mjs|ts|tsx|jsx|py|html|css|scss|java|kt|go|rs|c|cpp|h|cs|php|rb|sql|xml|yaml|yml|ini|log|sh|bat)$/i;
const KIND_BY_MODE = { chat: 'chat', image: 'image', project: 'project', doc: 'doc' };
const MODES = new Set(Object.keys(KIND_BY_MODE));
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtN = (lang) => (n) => (Number.isFinite(n) ? Number(n).toLocaleString(LOCALE[lang] ?? 'uk-UA') : '∞');
function bar(used, max, len = 10) {
  if (!Number.isFinite(max)) return '∞';
  const f = Math.min(len, Math.round((used / Math.max(max, 1)) * len));
  return '▰'.repeat(f) + '▱'.repeat(len - f);
}
function untilReset(cfg, t) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  const left = 24 * 60 - (Number(p.hour) * 60 + Number(p.minute));
  return t('hm', Math.floor(left / 60), left % 60);
}
async function hashKey(prefix, token) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prefix + token));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
const webhookSecret = (token) => hashKey('nexus:', token);
// Отдельный ключ для служебных адресов (/setup, /shot, /avatar) — не совпадает с секретом вебхука
const adminKey = (cfg) => (cfg.adminKey ? Promise.resolve(cfg.adminKey) : hashKey('nexus-admin:', cfg.telegramToken));
async function keyOk(cfg, url) {
  return Boolean(cfg.telegramToken) && url.searchParams.get('key') === (await adminKey(cfg));
}
const siteAlive = (cfg, site) => Boolean(site) && (site.permanent || Date.now() - site.created_at < cfg.siteDays * 86400000);
const projName = (user) => {
  try {
    return user.last_project ? JSON.parse(user.last_project).project_name : null;
  } catch {
    return null;
  }
};

// ───────────────────────── Экраны ─────────────────────────
const welcomeKb = (t) =>
  inline([
    [[t('kb_draw'), 'mode_image'], [t('kb_site'), 'mode_project']],
    [[t('kb_doc'), 'mode_doc'], [t('kb_examples'), 'examples']],
    [[t('kb_cabinet'), 'cabinet_new'], [t('kb_vip'), 'shop']],
    [[t('kb_invite'), 'invite']],
  ]);

async function cabinetText(env, cfg, user, lang = user.lang) {
  const t = tr(lang);
  const fmt = fmtN(lang);
  const lim = limitsFor(cfg, user);
  const [u, tot, refs] = await Promise.all([Usage.get(env, cfg, user.id), Usage.totals(env, user.id), Users.refCount(env, user.id)]);
  const proj = projName(user);
  const row = (icon, name, used, max) => `${icon} ${name} <b>${fmt(Math.max(0, max - used))}</b> ${t('of')} ${fmt(max)}\n<code>${bar(used, max, 12)}</code>`;
  const credits = [['💬', user.credits_chat], ['🎨', user.credits_image], ['💻', user.credits_project], ['📄', user.credits_doc]]
    .filter(([, n]) => n > 0)
    .map(([i, n]) => `${i} ${fmt(n)}`)
    .join('  ');
  return `👤 <b>${escHtml(user.first_name ?? t('cab_name'))}</b>${user.username ? ` · @${escHtml(user.username)}` : ''}
<code>ID ${user.id}</code>

🏷 ${t('cab_plan')}: <b>${planName(cfg, user, lang)}</b>
🎛 ${t('cab_mode')}: ${t(`label_${MODES.has(user.mode) ? user.mode : 'chat'}`)}${proj ? `\n📦 ${t('cab_project')}: <b>${escHtml(proj)}</b>` : ''}

${t('cab_left', untilReset(cfg, t))}
<blockquote>${row('💬', t('n_msgs'), u.chat, lim.chat)}
${row('🎨', t('n_images'), u.image, lim.image)}
${row('💻', t('n_sites'), u.project, lim.project)}
${row('📄', t('n_docs'), u.doc, lim.doc)}</blockquote>
${credits ? `🎒 <b>${t('cab_packs')}:</b> ${credits}\n` : ''}${refs ? `${t('cab_friends', refs)}\n` : ''}
📊 ${t('cab_total')}: 💬 ${fmt(tot.chat)} · 🎨 ${fmt(tot.image)} · 💻 ${fmt(tot.project)} · 📄 ${fmt(tot.doc)}`;
}
const cabinetKb = (user) => {
  const t = tr(user.lang);
  return inline([
    [[t('btn_works'), 'works'], [t('kb_invite'), 'invite']],
    [[t('btn_shop_full'), 'shop']],
    [[t('btn_clear'), 'clear_history']],
    ...(user.last_project ? [[[t('btn_forget_project'), 'reset_project']]] : []),
    [[t('btn_refresh'), 'cabinet']],
  ]);
};

// ───────────────────────── 🎁 Рефералы ─────────────────────────
const refLink = (cfg, id) => `https://t.me/${cfg.botUsername || 'nexuse_ai_bot'}?start=ref_${id}`;
async function sendInvite(env, cfg, tg, chatId, user) {
  const t = tr(user.lang);
  const link = refLink(cfg, user.id);
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('share_text', cfg.botName))}`;
  return tg.html(chatId, t('invite', link, await Users.refCount(env, user.id), cfg.refBonus), { reply_markup: inline([[[t('btn_share'), { url: share }]]]) });
}
/** Награда за приглашённого — после его первой успешной задачи. */
async function rewardReferral(env, cfg, tg, user) {
  if (!user.referred_by || user.ref_rewarded) return;
  const inviterId = await Users.markRefRewarded(env, user.id);
  if (!inviterId) return;
  const inviter = await Users.get(env, inviterId);
  const b = cfg.refBonus;
  await Users.addCredits(env, user.id, 'image', b.friendImage);
  await tg.html(user.id, tr(user.lang)('ref_welcome', b)).catch(() => {});
  if (!inviter || inviter.banned) return;
  await Users.addCredits(env, inviterId, 'image', b.image);
  await Users.addCredits(env, inviterId, 'project', b.project);
  await tg.html(inviterId, tr(inviter.lang)('ref_reward', b)).catch(() => {});
}

// ───────────────────────── 📂 Мои работы ─────────────────────────
const WORKS_PAGE = 8;
const WORK_ICON = { image: '🎨', doc: '📄', site: '💻' };
async function worksList(env, user, offset = 0) {
  const t = tr(user.lang);
  const [total, items] = await Promise.all([Works.count(env, user.id), Works.list(env, user.id, WORKS_PAGE, offset)]);
  if (!total) return { text: t('works_empty'), extra: {} };
  const date = (ms) => new Intl.DateTimeFormat(LOCALE[user.lang] ?? 'uk-UA', { day: 'numeric', month: 'short' }).format(new Date(ms));
  const rows = items.map((w) => [[`${WORK_ICON[w.kind] ?? '📎'} ${w.title.slice(0, 40)} · ${date(w.created_at)}`, `w:${w.id}`]]);
  const nav = [];
  if (offset > 0) nav.push([t('works_prev'), `wp:${Math.max(0, offset - WORKS_PAGE)}`]);
  if (offset + WORKS_PAGE < total) nav.push([t('works_next'), `wp:${offset + WORKS_PAGE}`]);
  return { text: `${t('works_title', total)}\n${t('works_hint')}`, extra: { reply_markup: inline([...rows, ...(nav.length ? [nav] : [])]) } };
}
async function sendWorks(env, tg, chatId, user, offset = 0, editMsgId = null) {
  const { text, extra } = await worksList(env, user, offset);
  if (editMsgId) return tg.edit(chatId, editMsgId, text, { parse_mode: 'HTML', ...extra });
  return tg.html(chatId, text, extra);
}
const workData = (w) => {
  try {
    return JSON.parse(w.data);
  } catch {
    return {};
  }
};
async function openWork(env, cfg, tg, chatId, user, id) {
  const t = tr(user.lang);
  const w = await Works.get(env, user.id, id);
  if (!w) return tg.send(chatId, t('works_gone'));
  const d = workData(w);
  if (w.kind === 'image') {
    return tg.call('sendPhoto', {
      chat_id: chatId,
      photo: d.photo,
      caption: `🖼 <b>${escHtml(w.title)}</b>`,
      parse_mode: 'HTML',
      reply_markup: inline([[[t('btn_edit_image'), `wi:${w.id}`]], [[t('btn_redo'), `wr:${w.id}`]]]),
    });
  }
  if (w.kind === 'doc') {
    for (const f of (d.files ?? []).slice(0, 5)) await tg.call('sendDocument', { chat_id: chatId, document: f.id, caption: `📄 ${f.name}` });
    return;
  }
  // сайт / проект
  const site = d.site ? await Sites.meta(env, d.site) : null;
  const alive = siteAlive(cfg, site);
  const url = alive ? `${cfg.publicUrl}/s/${d.site}/` : null;
  const rows = [
    ...(url ? [[[t('btn_open_site'), { url }]]] : []),
    ...(url && !site.permanent ? [[[t('btn_host_forever', HOST_STARS), `host_buy:${d.site}`]]] : []),
    ...(d.memory ? [[[t('btn_edit_project'), `we:${w.id}`]]] : []),
    ...(d.site ? [[[t('btn_how_host'), 'host_help']]] : []),
  ];
  const caption = t('works_site', w.title, url, Boolean(site?.permanent), cfg.siteDays);
  if (d.zip) return tg.call('sendDocument', { chat_id: chatId, document: d.zip, caption, parse_mode: 'HTML', reply_markup: inline(rows) });
  return tg.html(chatId, caption, { reply_markup: inline(rows) });
}

// ───────────────────────── Обработка апдейтов ─────────────────────────
async function enqueue(env, cfg, tg, user, chatId, kind, payload) {
  const t = tr(user.lang);
  if (!cfg.anthropicKey) return tg.send(chatId, t('not_ready'));
  const r = await reserve(env, cfg, user, kind);
  if (!r.ok) return tg.send(chatId, r.reason, r.offer ? { reply_markup: offerKb(r.offer, user.lang) } : {});
  const stub = env.AGENT.get(env.AGENT.idFromName(String(user.id)));
  const { jobKind, ...rest } = payload;
  let accepted;
  try {
    accepted = await stub.enqueue({ ...rest, kind: jobKind ?? kind, userId: user.id, chatId, source: r.source });
  } catch (e) {
    console.error('enqueue error', e);
    await refund(env, cfg, user.id, kind, r.source);
    return tg.send(chatId, t('server_fail'));
  }
  if (!accepted) {
    await refund(env, cfg, user.id, kind, r.source);
    return tg.send(chatId, t('busy'));
  }
  const label = payload.photoFileId ? '[фото] ' : payload.file ? `[файл ${payload.file.name}] ` : '';
  if (!payload.go) await Requests.log(env, user.id, jobKind === 'brief' ? (payload.target ?? 'project') : kind, label + (payload.text ?? '')).catch((e) => console.error('log', e));
  await rewardReferral(env, cfg, tg, user).catch((e) => console.error('ref', e));
}

/** Собрать недостающие примеры по очереди (результаты приходят в чат chatId). */
async function startExampleBuild(env, chatId, lang = 'ru') {
  const queue = [];
  for (let i = 0; i < EXAMPLES.length; i++) if (!(await getExample(env, i, lang))) queue.push(i);
  if (!queue.length) return `✅ Все примеры (${lang}) уже готовы.`;
  const [first, ...rest] = queue;
  const ex = examplesFor(lang)[first];
  const stub = env.AGENT.get(env.AGENT.idFromName(String(chatId)));
  const ok = await stub.enqueue({ userId: chatId, chatId, kind: ex[1], text: ex[2], example: first, lang, buildQueue: rest, source: null });
  return ok
    ? `🛠 Собираю готовые примеры (${lang}, ${queue.length} шт.) — по очереди, 15–25 минут. Результаты придут сюда, после этого пользователи будут видеть их мгновенно.`
    : '⏳ Сначала дождитесь окончания текущей задачи.';
}

async function resolveTarget(env, arg) {
  if (!arg) return null;
  return /^\d+$/.test(arg) ? Users.get(env, Number(arg)) : Users.findByUsername(env, arg);
}

async function handleAdmin(env, cfg, tg, chatId, cmd, arg) {
  if (cmd === 'admin' || cmd === 'stats') return openAdmin(env, cfg, tg, chatId);
  const actions = {
    vip: ['plan', 'vip', '💎 VIP выдан:'],
    unvip: ['plan', 'free', '🆓 Тариф Free (VIP снят):'],
    ban: ['banned', 1, '⛔ Забанен:'],
    unban: ['banned', 0, '✅ Разбанен:'],
  };
  if (cmd === 'examples') {
    const [sub, l] = arg.split(/\s+/);
    const lang = EXAMPLE_LANGS.includes(l) ? l : 'ru';
    if (sub === 'reset') {
      await clearExamples(env, lang);
      return tg.send(chatId, `🗑 Готовые примеры (${lang}) удалены. /examples build ${lang} — собрать заново.`);
    }
    if (sub === 'build') return tg.send(chatId, await startExampleBuild(env, chatId, lang));
    const counts = await Promise.all(EXAMPLE_LANGS.map(async (x) => `${x}: ${await readyCount(env, x)}/${EXAMPLES.length}`));
    return tg.html(chatId, `💡 <b>Примеры:</b> ${counts.join(' · ')}\n\n/examples build uk|ru|en — собрать недостающие\n/examples reset uk|ru|en — удалить`);
  }
  if (cmd === 'delsite') {
    if (!/^[a-z0-9]{6,16}$/.test(arg)) return tg.send(chatId, 'Использование: /delsite <id> (из ссылки /s/<id>/)');
    await env.DB.prepare('DELETE FROM sites WHERE id = ?').bind(arg).run();
    return tg.send(chatId, '🗑 Превью удалено.');
  }
  if (cmd === 'forever') {
    if (!/^[a-z0-9]{6,16}$/.test(arg)) return tg.send(chatId, 'Использование: /forever <id сайта> — разместить навсегда бесплатно');
    await Sites.makePermanent(env, arg);
    return tg.send(chatId, `♾ Сайт ${cfg.publicUrl}/s/${arg}/ теперь работает навсегда.`);
  }
  if (cmd === 'refund') {
    if (!arg) return tg.send(chatId, 'Использование: /refund <id платежа> (есть в /admin)');
    try {
      return tg.send(chatId, await adminRefund(env, tg, arg));
    } catch (e) {
      return tg.send(chatId, `⚠️ ${e.message}`);
    }
  }
  if (cmd === 'reply') {
    const [to, ...words] = arg.split(/\s+/);
    if (!/^\d+$/.test(to ?? '') || !words.length) return tg.send(chatId, 'Использование: /reply <id> <текст>');
    try {
      const u = await Users.get(env, Number(to));
      await tg.html(Number(to), `${tr(u?.lang)('support_reply')}\n${escHtml(words.join(' '))}`);
    } catch (e) {
      return tg.send(chatId, `⚠️ Не доставлено: ${String(e.message).slice(0, 200)}`);
    }
    return tg.send(chatId, '✅ Отправлено.');
  }
  let target = await resolveTarget(env, arg);
  if (cmd === 'user') {
    if (!target) return tg.send(chatId, 'Использование: /user <id или @username>');
    return tg.html(chatId, (await cabinetText(env, cfg, target, 'ru')) + `\n🌐 Язык: ${target.lang ?? '—'}\n⛔ Бан: ${target.banned ? 'да' : 'нет'}`);
  }
  const a = actions[cmd];
  if (!a) return false;
  // /vip <id> <дней> — VIP на срок
  const [who, days] = arg.split(/\s+/);
  if (cmd === 'vip' && /^\d+$/.test(days ?? '')) {
    const t = await resolveTarget(env, who);
    if (!t) return tg.send(chatId, 'Пользователь не найден (он должен хоть раз написать боту).');
    const until = await Users.extendVip(env, t.id, Number(days) * 86400000);
    return tg.send(chatId, `💎 VIP на ${days} дн. выдан: ${t.username ? '@' + t.username : t.id} (до ${new Date(until).toLocaleDateString('uk-UA', { timeZone: cfg.timezone })})`);
  }
  if (who !== arg) target = await resolveTarget(env, who);
  if (!target) return tg.send(chatId, `Использование: /${cmd} <id или @username> (пользователь должен хоть раз написать боту)`);
  await Users.set(env, target.id, a[0], a[1]);
  if (cmd === 'unvip') await Users.set(env, target.id, 'vip_until', 0); // и купленный VIP тоже
  return tg.send(chatId, `${a[2]} ${target.username ? '@' + target.username : target.id}`);
}

async function showExamples(tg, chatId, t, lang) {
  return tg.html(chatId, t('ex_list'), { reply_markup: inline(examplesFor(lang).map(([title], i) => [[title, `ex_${i}`]])) });
}

async function handleCallback(env, cfg, tg, cq) {
  const user = await Users.upsert(env, cq.from);
  const t = tr(user.lang);
  const menu = mainMenu(user.lang);
  if (user.banned && !isAdmin(cfg, user.id)) return tg.answer(cq.id, t('banned_short'));
  const chatId = cq.message?.chat.id;
  const msgId = cq.message?.message_id;
  const data = cq.data ?? '';
  const refreshCabinet = async () => {
    const u = await Users.get(env, user.id);
    await tg.edit(chatId, msgId, await cabinetText(env, cfg, u), { parse_mode: 'HTML', reply_markup: cabinetKb(u) });
  };
  if (data.startsWith('adm:')) {
    if (!isAdmin(cfg, user.id)) return tg.answer(cq.id, 'Нет доступа');
    return handleAdminCallback(env, cfg, tg, cq);
  }
  if (data.startsWith('ex_')) {
    const i = Number(data.slice(3));
    const ex = examplesFor(user.lang)[i];
    await tg.answer(cq.id);
    if (!ex) return;
    await tg.html(chatId, `${t('ex_req')}\n<blockquote>${escHtml(ex[2])}</blockquote>`);
    const saved = await getExample(env, i, user.lang, true);
    if (saved) {
      await tg.action(chatId, 'typing');
      await replayExample(tg, chatId, saved);
      await Users.set(env, user.id, 'mode', KIND_BY_MODE[ex[1]] ?? 'chat');
      return tg.html(chatId, t('ex_after'), { reply_markup: inline([[[t('ex_other'), 'examples']]]) });
    }
    // Ещё не готов — выполняем по-настоящему и запоминаем для всех
    return enqueue(env, cfg, tg, user, chatId, ex[1], { text: ex[2], example: i, lang: user.lang });
  }
  if (data.startsWith('buy_')) {
    await tg.answer(cq.id);
    return sendInvoice(tg, cfg, chatId, user, data.slice(4));
  }
  if (data.startsWith('host_buy:')) {
    await tg.answer(cq.id);
    return sendHostInvoice(env, tg, chatId, user, data.slice(9));
  }
  if (data.startsWith('wp:')) {
    await tg.answer(cq.id);
    return sendWorks(env, tg, chatId, user, Math.max(0, Number(data.slice(3)) || 0), msgId);
  }
  if (/^w[ire]?:\d+$/.test(data)) {
    const [op, idStr] = data.split(':');
    const w = await Works.get(env, user.id, Number(idStr));
    await tg.answer(cq.id);
    if (!w) return tg.send(chatId, t('works_gone'));
    const d = workData(w);
    if (op === 'w') return openWork(env, cfg, tg, chatId, user, w.id);
    if (op === 'wi' && d.photo) {
      // ✏️ Сделать эту картинку «последней» — следующая правка изменит её
      await Users.set(env, user.id, 'last_image', JSON.stringify({ text: d.prompt ?? w.title, photo: null, result: d.photo, at: Date.now() }));
      await Users.set(env, user.id, 'brief', null);
      await Users.set(env, user.id, 'mode', 'image');
      return tg.send(chatId, t('edit_image_prompt'), { reply_markup: menu });
    }
    if (op === 'wr' && d.prompt) return enqueue(env, cfg, tg, user, chatId, 'image', { text: d.prompt, redo: true });
    if (op === 'we') {
      if (!d.memory) return tg.send(chatId, t('works_no_memory'));
      await Users.set(env, user.id, 'last_project', d.memory);
      await Users.set(env, user.id, 'brief', null);
      await Users.set(env, user.id, 'mode', 'project');
      return tg.html(chatId, t('works_opened_project', w.title), { reply_markup: menu });
    }
    return;
  }
  switch (data) {
    case 'shop':
      await tg.answer(cq.id);
      return tg.html(chatId, shopText(cfg, user), { reply_markup: shopKb(user.lang) });
    case 'works':
      await tg.answer(cq.id);
      return sendWorks(env, tg, chatId, user);
    case 'invite':
      await tg.answer(cq.id);
      return sendInvite(env, cfg, tg, chatId, user);
    case 'redo_image': {
      await tg.answer(cq.id, t('redo_ans'));
      if (!user.last_image) return tg.send(chatId, t('redo_none'));
      let last;
      try {
        last = JSON.parse(user.last_image);
      } catch {
        last = { text: user.last_image }; // старый формат
      }
      return enqueue(env, cfg, tg, user, chatId, 'image', { text: last.text, redo: true, ...(last.photo ? { photoFileId: last.photo } : {}) });
    }
    case 'mode_image':
    case 'mode_project':
    case 'mode_doc':
    case 'mode_chat': {
      const mode = data.slice(5);
      await Users.set(env, user.id, 'mode', mode);
      await tg.answer(cq.id, t(`label_${mode}`));
      return tg.html(chatId, t(`mode_${mode}`), { reply_markup: menu });
    }
    case 'examples':
      await tg.answer(cq.id);
      return showExamples(tg, chatId, t, user.lang);
    case 'cabinet_new': {
      await tg.answer(cq.id);
      const u = await Users.get(env, user.id);
      return tg.html(chatId, await cabinetText(env, cfg, u), { reply_markup: cabinetKb(u) });
    }
    case 'cabinet':
      await refreshCabinet();
      return tg.answer(cq.id, t('updated'));
    case 'clear_history':
      await History.clear(env, user.id);
      return tg.answer(cq.id, t('cleared'));
    case 'reset_project':
      await Users.set(env, user.id, 'last_project', null);
      await refreshCabinet();
      return tg.answer(cq.id, t('done'));
    case 'brief_go':
    case 'idea_go':
      await tg.answer(cq.id, t('start_go'));
      return enqueue(env, cfg, tg, user, chatId, 'chat', { text: '', jobKind: 'brief', go: true });
    case 'idea_reset': {
      let kind = 'project';
      try {
        kind = JSON.parse(user.brief ?? 'null')?.kind ?? KIND_BY_MODE[user.mode] ?? 'project';
      } catch {}
      await Users.set(env, user.id, 'brief', null);
      await tg.answer(cq.id, t('restart_ans'));
      return tg.send(chatId, ideaAsk(t, kind));
    }
    case 'edit_project':
      await Users.set(env, user.id, 'mode', 'project');
      await tg.answer(cq.id, t('edit_mode_ans'));
      return tg.send(chatId, t('edit_prompt'), { reply_markup: menu });
    case 'host_help': {
      await tg.answer(cq.id);
      const site = await Sites.latest(env, user.id);
      const url = siteAlive(cfg, site) ? `${cfg.publicUrl}/s/${site.id}/` : null;
      return tg.html(chatId, hostingGuideHtml(user.lang, url, cfg.siteDays, cfg.support, Boolean(site?.permanent)), {
        ...(url && !site.permanent ? { reply_markup: inline([[[t('btn_host_forever', HOST_STARS), `host_buy:${site.id}`]]]) } : {}),
      });
    }
    case 'new_project':
      await Users.set(env, user.id, 'brief', null);
      await Users.set(env, user.id, 'last_project', null);
      await Users.set(env, user.id, 'mode', 'project');
      await tg.answer(cq.id, t('done'));
      return tg.send(chatId, t('new_project_prompt'));
    default:
      return tg.answer(cq.id);
  }
}

async function handleMessage(env, cfg, tg, msg) {
  const chatId = msg.chat.id;
  // /start ref_<id> — пришёл по приглашению (засчитывается только новым пользователям)
  const refMatch = typeof msg.text === 'string' ? msg.text.match(/^\/start\s+ref_(\d{1,15})\b/) : null;
  const user = await Users.upsert(env, msg.from, refMatch ? Number(refMatch[1]) : null);
  const t = tr(user.lang);
  const menu = mainMenu(user.lang);
  const admin = isAdmin(cfg, user.id);
  if (user.banned && !admin) return tg.send(chatId, t('banned'));

  if (msg.document) {
    const d = msg.document;
    const name = d.file_name ?? 'file';
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || t('cap_file');
    const isPdf = d.mime_type === 'application/pdf' || /\.pdf$/i.test(name);
    const isText = (d.mime_type ?? '').startsWith('text/') || TEXT_EXT.test(name);
    const isImage = (d.mime_type ?? '').startsWith('image/') && /^image\/(jpeg|png|webp)$/.test(d.mime_type);
    if (isImage && (d.file_size ?? 0) <= 10 * 1024 * 1024) {
      // Картинка, отправленная «файлом», — обрабатываем как фото
      const photoCaption = msg.caption ?? '';
      if (user.mode === 'image') {
        return enqueue(env, cfg, tg, user, chatId, 'image', { text: photoCaption.slice(0, cfg.maxInputChars) || t('cap_restyle'), photoFileId: d.file_id });
      }
      return enqueue(env, cfg, tg, user, chatId, 'chat', { text: photoCaption.slice(0, cfg.maxInputChars) || t('cap_photo'), photoFileId: d.file_id });
    }
    if (!isPdf && !isText) return tg.send(chatId, t('file_unsupported'));
    if ((d.file_size ?? 0) > (isPdf ? 15 : 1) * 1024 * 1024) return tg.send(chatId, t('file_big', isPdf));
    return enqueue(env, cfg, tg, user, chatId, 'chat', { text: caption, file: { id: d.file_id, name, kind: isPdf ? 'pdf' : 'text' } });
  }
  if (msg.photo && user.mode === 'image') {
    // Режим картинок: фото — основа для изменения («сделай в стиле аниме», «добавь шляпу»)
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || t('cap_restyle');
    return enqueue(env, cfg, tg, user, chatId, 'image', { text: caption, photoFileId: msg.photo.at(-1).file_id });
  }
  if (msg.photo) {
    const caption = (msg.caption ?? '').slice(0, cfg.maxInputChars) || t('cap_photo');
    return enqueue(env, cfg, tg, user, chatId, 'chat', { text: caption, photoFileId: msg.photo.at(-1).file_id });
  }
  const voice = msg.voice ?? msg.audio ?? msg.video_note;
  if (voice) {
    if ((voice.duration ?? 0) > 180) return tg.send(chatId, t('voice_long'));
    if ((voice.file_size ?? 0) > 20 * 1024 * 1024) return tg.send(chatId, t('voice_big'));
    return routeByMode(env, cfg, tg, user, chatId, { text: '', voiceFileId: voice.file_id });
  }
  if (msg.sticker) return tg.send(chatId, t('sticker', msg.sticker.emoji ?? '🙂'));
  if (msg.video || msg.animation) return tg.send(chatId, t('video'));
  if (typeof msg.text !== 'string') return tg.send(chatId, t('not_text'));
  const text = msg.text.trim();

  if (text.startsWith('/')) {
    const [rawCmd, ...rest] = text.slice(1).split(/\s+/);
    const cmd = rawCmd.split('@')[0].toLowerCase();
    const arg = rest.join(' ').trim();
    if (cmd === 'start') {
      await Users.set(env, user.id, 'mode', 'chat');
      const caption = t('welcome', msg.from.first_name, cfg.botName);
      const ok = await sendBanner(env, cfg, tg, chatId, caption, { reply_markup: welcomeKb(t) }, user.lang).catch(() => false);
      if (!ok) await tg.html(chatId, caption, { reply_markup: welcomeKb(t) });
      return tg.html(chatId, t('menu_hint'), { reply_markup: menu });
    }
    if (cmd === 'help') return tg.html(chatId, t('help', cfg.support), { reply_markup: menu });
    if (cmd === 'new') {
      await History.clear(env, user.id);
      await Users.set(env, user.id, 'brief', null);
      return tg.send(chatId, t('cleared_long'));
    }
    if (cmd === 'menu') return tg.html(chatId, t('menu_hint'), { reply_markup: menu });
    if (cmd === 'cabinet' || cmd === 'profile' || cmd === 'me' || cmd === 'balance') return tg.html(chatId, await cabinetText(env, cfg, user), { reply_markup: cabinetKb(user) });
    if (cmd === 'works' || cmd === 'my' || cmd === 'history') return sendWorks(env, tg, chatId, user);
    if (cmd === 'invite' || cmd === 'ref' || cmd === 'referral') return sendInvite(env, cfg, tg, chatId, user);
    if (cmd === 'examples' && !admin) return showExamples(tg, chatId, t, user.lang);
    if (cmd === 'id') return tg.html(chatId, t('your_id', user.id));
    if (cmd === 'shop' || cmd === 'vip_buy' || cmd === 'buy' || (cmd === 'vip' && !admin)) return tg.html(chatId, shopText(cfg, user), { reply_markup: shopKb(user.lang) });
    if (cmd === 'paysupport' || cmd === 'support' || cmd === 'terms') {
      if (!arg) return tg.html(chatId, `${t('paysupport')}\n\n${t('ps_how', cfg.support)}`);
      for (const a of cfg.adminIds) {
        await tg
          .html(a, `🛟 Поддержка от ${user.username ? '@' + escHtml(user.username) : escHtml(user.first_name)} (<code>${user.id}</code>, ${user.lang}):\n${escHtml(arg)}`)
          .catch(() => {});
      }
      return tg.send(chatId, t('ps_sent'));
    }
    if (admin && cmd === 'broadcast') return draftBroadcast(env, cfg, tg, chatId, text.replace(/^\/\S+\s*/, '').trim());
    if (admin && (await handleAdmin(env, cfg, tg, chatId, cmd, arg)) !== false) return;
    return tg.send(chatId, t('unknown_cmd'));
  }

  const lim = limitsFor(cfg, user);
  const fmt = fmtN(user.lang);
  switch (menuKey(text)) {
    case 'btn_help':
      return tg.html(chatId, t('help', cfg.support), { reply_markup: menu });
    case 'btn_cabinet':
      return tg.html(chatId, await cabinetText(env, cfg, user), { reply_markup: cabinetKb(user) });
    case 'btn_works':
      return sendWorks(env, tg, chatId, user);
    case 'btn_chat':
      await Users.set(env, user.id, 'mode', 'chat');
      return tg.html(chatId, t('mode_chat'));
    case 'btn_doc': {
      await Users.set(env, user.id, 'mode', 'doc');
      const u = await Usage.get(env, cfg, user.id);
      const exs = examplesFor(user.lang);
      return tg.html(chatId, `${t('mode_doc')}\n${t('left_today', fmt(Math.max(0, lim.doc - u.doc)))}`, {
        reply_markup: inline([[[t('ex_doc_pptx'), `ex_${exs.findIndex((e) => e[0].startsWith('📊'))}`], [t('ex_doc_xlsx'), `ex_${exs.findIndex((e) => e[0].startsWith('📈'))}`]]]),
      });
    }
    case 'btn_image': {
      await Users.set(env, user.id, 'mode', 'image');
      const u = await Usage.get(env, cfg, user.id);
      return tg.html(chatId, `${t('mode_image')}\n${t('left_today', fmt(Math.max(0, lim.image - u.image)))}`);
    }
    case 'btn_project': {
      await Users.set(env, user.id, 'mode', 'project');
      const u = await Usage.get(env, cfg, user.id);
      const proj = projName(user);
      return tg.html(
        chatId,
        `${t('mode_project')}\n` + (proj ? `${t('project_open', proj)}\n` : '') + t('left_today', fmt(Math.max(0, lim.project - u.project))),
        proj ? { reply_markup: inline([[[t('btn_new_project'), 'new_project']]]) } : {},
      );
    }
  }

  if (text.length > cfg.maxInputChars) return tg.send(chatId, t('too_long', text.length, cfg.maxInputChars));
  return routeByMode(env, cfg, tg, user, chatId, { text });
}

/** Отправить запрос в работу согласно текущему режиму пользователя. */
function routeByMode(env, cfg, tg, user, chatId, payload) {
  const kind = KIND_BY_MODE[user.mode] ?? 'chat';
  // 💡 Сначала формируем идею (стоит как одно сообщение чата), работа — по кнопке «Делаем».
  // Без вложений: правка открытого проекта, фото и файлы идут сразу в работу.
  let active = false; // идея уже обсуждается (например, карточка пришла из чата) — продолжаем её, а не правим старый проект
  try {
    const b = JSON.parse(user.brief ?? 'null');
    active = b?.kind === kind && Date.now() - (b.updatedAt ?? 0) < 24 * 60 * 60 * 1000;
  } catch {}
  const idea = !payload.photoFileId && !payload.file && (kind === 'doc' || kind === 'image' || (kind === 'project' && (!user.last_project || active)));
  if (idea) return enqueue(env, cfg, tg, user, chatId, 'chat', { ...payload, jobKind: 'brief', target: kind });
  return enqueue(env, cfg, tg, user, chatId, kind, payload);
}

async function handleUpdate(env, cfg, update) {
  const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
  if (update.callback_query) return handleCallback(env, cfg, tg, update.callback_query);
  if (update.pre_checkout_query) return handlePreCheckout(env, tg, update.pre_checkout_query);
  const msg = update.message;
  if (!msg?.from || msg.chat.type !== 'private') return; // работаем только в личке
  if (msg.successful_payment) return handleSuccessfulPayment(env, cfg, tg, msg);
  return handleMessage(env, cfg, tg, msg);
}

// ───────────────────────── Точки входа ─────────────────────────
export default {
  async fetch(request, env) {
    const cfg = makeConfig(env);
    const url = new URL(request.url);

    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (!cfg.telegramToken) return new Response('no token', { status: 503 });
      if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await webhookSecret(cfg.telegramToken))) {
        return new Response('forbidden', { status: 403 });
      }
      try {
        await handleUpdate(env, cfg, await request.json());
      } catch (err) {
        console.error('update error', err);
      }
      return new Response('ok');
    }

    if (url.pathname.startsWith('/s/') && request.method === 'GET') {
      return (await serveSite(env, cfg, url.pathname)) ?? new Response('not found', { status: 404 });
    }

    if (url.pathname === '/setup') {
      if (cfg.telegramToken && !(await keyOk(cfg, url))) return new Response('forbidden', { status: 403 });
      if (!cfg.telegramToken) return Response.json({ ok: false, error: 'Добавьте секрет TELEGRAM_BOT_TOKEN' }, { status: 400 });
      const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
      const me = await tg.call('getMe');
      await tg.call('setWebhook', {
        url: `${url.origin}/webhook`,
        secret_token: await webhookSecret(cfg.telegramToken),
        allowed_updates: ['message', 'callback_query', 'pre_checkout_query'],
        drop_pending_updates: false, // не теряем платежи, пришедшие во время настройки
        max_connections: 40,
      });
      // Команды и описание бота — на языке пользователя (uk / ru / en, остальным — английский)
      const COMMANDS = ['start', 'works', 'cabinet', 'invite', 'shop', 'new', 'help', 'paysupport'];
      const branding = [];
      for (const lang of [null, ...LANGS]) {
        const t = tr(lang ?? 'en');
        const code = lang ? { language_code: lang } : {};
        branding.push(
          ...(await Promise.allSettled([
            tg.call('setMyCommands', { commands: COMMANDS.map((c) => ({ command: c, description: t(`cmd_${c}`) })), ...code }),
            tg.call('setMyShortDescription', { short_description: t('bot_short'), ...code }),
            tg.call('setMyDescription', { description: t('bot_desc', cfg.botName), ...code }),
          ])),
        );
      }
      await tg.call('setChatMenuButton', { menu_button: { type: 'commands' } });
      // Имя бота (ошибки не критичны: Telegram ограничивает частоту смены имени)
      branding.push(...(await Promise.allSettled([me.first_name === `⚡ ${cfg.botName}` ? null : tg.call('setMyName', { name: `⚡ ${cfg.botName}` })])));
      return Response.json({
        ok: true,
        bot: `@${me.username}`,
        webhook: `${url.origin}/webhook`,
        admins: cfg.adminIds.length,
        ai_connected: Boolean(cfg.anthropicKey),
        branding: branding.map((b) => (b.status === 'fulfilled' ? 'ok' : String(b.reason?.message))),
      });
    }

    // Генерация аватарки через FLUX (только для владельца: ключ = секрет вебхука)
    // Проверка скриншотов (только с секретным ключом): /shot?key=...&id=<site id>
    if (url.pathname === '/shot' && (await keyOk(cfg, url))) {
      if (url.searchParams.get('examples') === 'build') {
        const chat = cfg.adminIds[0];
        const text = await startExampleBuild(env, chat, url.searchParams.get('lang') || 'ru');
        await makeTg(cfg.telegramToken, cfg.telegramRoot).send(chat, text).catch(() => {});
        return new Response(text);
      }
      if (url.searchParams.get('examples') === 'status') return new Response(`${await readyCount(env, url.searchParams.get('lang') || 'ru')}/${EXAMPLES.length}`);
      if (url.searchParams.get('banner')) {
        const img = await renderArt(env, { html: bannerHtml(cfg.botName, url.searchParams.get('lang') || 'ru'), width: 1280, height: 640 });
        return img ? new Response(img, { headers: { 'content-type': 'image/jpeg' } }) : new Response('render failed', { status: 500 });
      }
      if (url.searchParams.get('pipe')) {
        const t0 = Date.now();
        const r = await testImagePipeline(env, cfg, url.searchParams.get('pipe'));
        const meta = { ms: Date.now() - t0, technique: r.plan.technique, prompt: r.plan.prompt.slice(0, 300), note: r.note, log: r.log, out: r.usages.reduce((a, u) => a + (u?.output_tokens ?? 0), 0), in: r.usages.reduce((a, u) => a + (u?.input_tokens ?? 0), 0) };
        return new Response(r.image, { headers: { 'content-type': 'image/jpeg', 'x-meta': encodeURIComponent(JSON.stringify(meta)) } });
      }
      if (url.searchParams.get('gen')) {
        const t0 = Date.now();
        const cfg2 = url.searchParams.get('model') ? { ...cfg, rasterModel: url.searchParams.get('model') } : cfg;
        const img = await genRaster(env, cfg2, url.searchParams.get('gen'), url.searchParams.get('aspect') || 'square');
        return new Response(img, { headers: { 'content-type': 'image/jpeg', 'x-ms': String(Date.now() - t0) } });
      }
      if (url.searchParams.get('art')) {
        const html = `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Russo+One&display=swap" rel="stylesheet"><style>html,body{margin:0;width:800px;height:800px;background:radial-gradient(#1e3a8a,#020617);display:grid;place-items:center;font:64px 'Russo One';color:#f59e0b}</style><svg width="300" height="300"><circle cx="150" cy="150" r="120" fill="#f59e0b"/></svg><div>Тест NEXUS</div>`;
        const img = await renderArt(env, { width: 800, height: 800, html });
        return img ? new Response(img, { headers: { 'content-type': 'image/jpeg' } }) : new Response('render failed', { status: 500 });
      }
      const shots = await screenshots(env, `${cfg.publicUrl}/s/${url.searchParams.get('id')}/`);
      const one = shots[url.searchParams.get('m') ? 1 : 0];
      return one ? new Response(one.bytes, { headers: { 'content-type': 'image/jpeg' } }) : new Response('no screenshot (see logs)', { status: 500 });
    }

    if (url.pathname === '/avatar' && (await keyOk(cfg, url))) {
      const prompt =
        url.searchParams.get('prompt') ||
        'app icon logo, glowing electric blue and violet neon lightning bolt inside a futuristic AI core sphere, dark deep space background, sleek, minimal, centered, high detail, 3d render';
      const out = await env.AI.run(cfg.imageModel, { prompt, steps: 8 });
      const bytes = Uint8Array.from(atob(out.image), (c) => c.charCodeAt(0));
      if (url.searchParams.get('apply') === '1') {
        const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
        const form = new FormData();
        form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
        form.append('avatar', new Blob([bytes], { type: 'image/jpeg' }), 'avatar.jpg');
        const r = await fetch(`${cfg.telegramRoot}/bot${cfg.telegramToken}/setMyProfilePhoto`, { method: 'POST', body: form });
        return Response.json(await r.json());
      }
      return new Response(bytes, { headers: { 'content-type': 'image/jpeg' } });
    }

    return new Response(`⚡ ${cfg.botName} работает.`, {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};

/**
 * Durable Object на каждого пользователя: очередь из одной задачи.
 * Задача запускается в alarm() — там можно работать до 15 минут (сборка проекта не обрывается),
 * а второй запрос, пока идёт первый, вежливо отклоняется.
 */
export class UserAgent extends DurableObject {
  async enqueue(job) {
    const busyUntil = (await this.ctx.storage.get('busyUntil')) ?? 0;
    if (busyUntil > Date.now()) return false;
    const stale = await this.ctx.storage.get('job');
    if (stale?.startedAt) await this.interrupted(stale); // прошлую задачу оборвали — вернём попытку
    await this.ctx.storage.put({ job, busyUntil: Date.now() + 16 * 60 * 1000 });
    await this.ctx.storage.setAlarm(Date.now());
    return true;
  }

  async startBroadcast({ text, adminChat }) {
    if (await this.ctx.storage.get('bc')) return false;
    await this.ctx.storage.put('bc', { text, adminChat, cursor: 0, ok: 0, fail: 0 });
    await this.ctx.storage.setAlarm(Date.now());
    return true;
  }

  async alarm() {
    const bc = await this.ctx.storage.get('bc');
    if (bc) {
      const cfg = makeConfig(this.env);
      let next = null;
      try {
        next = await broadcastStep(this.env, makeTg(cfg.telegramToken, cfg.telegramRoot), bc);
      } catch (err) {
        console.error('broadcast error', err);
        next = bc; // повторим этот шаг
      }
      if (next) {
        await this.ctx.storage.put('bc', next);
        await this.ctx.storage.setAlarm(Date.now() + 1000);
      } else await this.ctx.storage.delete('bc');
      return;
    }
    const job = await this.ctx.storage.get('job');
    if (!job) return this.ctx.storage.delete('busyUntil');
    if (job.startedAt) {
      // Задачу уже запускали и её оборвали (деплой, перезапуск) — не повторяем, а возвращаем попытку
      await this.interrupted(job);
      await this.ctx.storage.delete(['job', 'busyUntil']);
      return;
    }
    await this.ctx.storage.put('job', { ...job, startedAt: Date.now() });
    try {
      await runJob(this.env, makeConfig(this.env), job);
    } catch (err) {
      console.error('job error', err);
    } finally {
      await this.ctx.storage.delete(['job', 'busyUntil']);
    }
    // Сборка примеров админом: следующий по очереди
    if (job.buildQueue?.length) {
      const [next, ...rest] = job.buildQueue;
      const ex = examplesFor(job.lang ?? 'ru')[next];
      await this.enqueue({ userId: job.userId, chatId: job.chatId, kind: ex[1], text: ex[2], example: next, lang: job.lang, buildQueue: rest, source: null });
    } else if (job.buildQueue) {
      const cfg = makeConfig(this.env);
      await makeTg(cfg.telegramToken, cfg.telegramRoot).send(job.chatId, `✅ Сборка примеров (${job.lang ?? 'ru'}) завершена: готово ${await readyCount(this.env, job.lang ?? 'ru')} из ${EXAMPLES.length}.`).catch(() => {});
    }
  }

  async interrupted(job) {
    const cfg = makeConfig(this.env);
    try {
      await refund(this.env, cfg, job.userId, job.kind === 'brief' ? 'chat' : job.kind, job.source);
      const lang = job.lang ?? (await Users.get(this.env, job.userId))?.lang;
      await makeTg(cfg.telegramToken, cfg.telegramRoot).send(job.chatId, tr(lang)('interrupted'));
    } catch (e) {
      console.error('interrupted notify', e);
    }
  }
}
