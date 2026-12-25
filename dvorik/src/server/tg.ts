import { type Env, hmac, hex, safeEq, hub, room } from './env'; import { isCards } from '../shared'; import { fullName } from '../engine/game'; import { tName } from '../engine/table';
export interface TgUser { id: number; name: string; photo: string }
export async function checkInit(init: string, token: string): Promise<TgUser | null> {
  try {
    const p = new URLSearchParams(init), h = p.get('hash') ?? ''; p.delete('hash'); const s = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    if (!safeEq(hex(await hmac(await hmac('WebAppData', token), s)), h)) return null; if (Date.now() / 1000 - +(p.get('auth_date') ?? 0) > 86400) return null;
    const u = JSON.parse(p.get('user') ?? 'null'); return u?.id ? { id: u.id, name: [u.first_name, u.last_name].filter(Boolean).join(' '), photo: /^https:\/\/t\.me\//.test(u.photo_url ?? '') ? u.photo_url : '' } : null;
  } catch { return null; }
}
export async function api(env: Env, method: string, body: any = {}) { const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return (await r.json()) as any; }
export const hookSecret = async (env: Env) => hex(await hmac('dvorik-hook', env.BOT_TOKEN!)).slice(0, 48);
/** Кнопка «Играть» у поля ввода: без chat_id для всех сразу, с ним для одного чата (общая доходит не до всех) */
const menu = (env: Env, origin: string, chat_id?: number) => api(env, 'setChatMenuButton', { chat_id, menu_button: { type: 'web_app', text: 'Играть', web_app: { url: origin } } });
/** Как только появился BOT_TOKEN, бот настраивается сам: вебхук, кнопка меню, команды */
export async function setupBot(env: Env, origin: string): Promise<{ username: string; main: boolean } | null> {
  if (!env.BOT_TOKEN) return null; const me = await api(env, 'getMe'); if (!me.ok) return null;
  await api(env, 'setWebhook', { url: origin + '/tg', secret_token: await hookSecret(env), allowed_updates: ['message'] });
  await menu(env, origin);
  await api(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Открыть Kingside' }] });
  await api(env, 'setMyDescription', { description: 'Шахматы, шашки, дурак, сто одно, косынка и морской бой за одним столом.\n\nИграйте с людьми по всему миру, с друзьями по ссылке или с ботами. Есть мировой рейтинг и задача дня.' });
  await api(env, 'setMyShortDescription', { short_description: 'Шахматы, шашки, карты и морской бой: онлайн, с друзьями и с ботами. Мировой рейтинг.' });
  return { username: me.result.username, main: !!me.result.has_main_web_app };
}
export async function onUpdate(env: Env, u: any, origin: string) {
  const m = u.message, id = m?.chat?.id; if (!id || m.chat.type !== 'private' || !m.text) return; const r = /^\/start\s+r_([a-z0-9]{10})$/.exec(m.text);
  const hi = { chat_id: id, reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: origin } }]] } }, text = 'Это Kingside: шахматы, шашки, карты и морской бой.\n\nИграйте с людьми по всему миру, зовите друзей по ссылке или разомнитесь с ботом. За победы растёт место в мировом рейтинге.';
  const t = r ? await room(env, r[1]).info() : null, by = t?.seats.find((x: any) => x)?.name ?? 'Друг'; if (r && t?.status === 'wait') await hub(env).invite(id, r[1], by, t.rules);
  await menu(env, origin, id).catch(() => 0);
  if (r && !t) await api(env, 'sendMessage', { ...hi, text: 'Этот столик уже убрали. Попросите новую ссылку или сыграйте сами.' });
  else if (r) { const x = await api(env, 'sendMessage', { chat_id: id, text: t!.status === 'wait' ? `${by} зовёт за столик: ${isCards(t!.rules) ? tName(t!.rules) : fullName(t!.rules)}. Партия ждёт вас.` : 'Партия за этим столиком уже идёт или закончилась. Можно посмотреть.', reply_markup: { inline_keyboard: [[{ text: t!.status === 'wait' ? 'Сесть за столик' : 'Открыть столик', web_app: { url: `${origin}/?room=${r[1]}` } }]] } }); if (x.ok) await hub(env).lastMsg(id, x.result.message_id); }
  else if (!(await api(env, 'sendPhoto', { ...hi, photo: origin + '/img/hello.jpg', caption: text })).ok) await api(env, 'sendMessage', { ...hi, text });
}
export async function notify(env: Env, tg: number, text: string, url: string): Promise<any> { if (env.BOT_TOKEN) return api(env, 'sendMessage', { chat_id: tg, text, reply_markup: { inline_keyboard: [[{ text: 'Открыть партию', web_app: { url } }]] } }).catch(() => 0); }
