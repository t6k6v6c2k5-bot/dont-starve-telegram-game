import { type Env, hmac, hex, safeEq, hub } from './env';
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
/** Как только появился BOT_TOKEN, бот настраивается сам: вебхук, кнопка меню, команды */
export async function setupBot(env: Env, origin: string): Promise<{ username: string; main: boolean } | null> {
  if (!env.BOT_TOKEN) return null; const me = await api(env, 'getMe'); if (!me.ok) return null;
  await api(env, 'setWebhook', { url: origin + '/tg', secret_token: await hookSecret(env), allowed_updates: ['message'] });
  await api(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Играть', web_app: { url: origin } } });
  await api(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Открыть дворик' }] });
  await api(env, 'setMyDescription', { description: 'Шахматы, шашки и карты за одним столиком. Играйте с людьми по всему миру, с друзьями по ссылке или с жителями двора.' });
  return { username: me.result.username, main: !!me.result.has_main_web_app };
}
export async function onUpdate(env: Env, u: any, origin: string) {
  const m = u.message, id = m?.chat?.id; if (!id || m.chat.type !== 'private' || !m.text) return; const r = /^\/start\s+r_([a-z0-9]{10})$/.exec(m.text);
  await api(env, 'sendMessage', r ? { chat_id: id, text: 'Вас зовут за столик. Партия ждёт.', reply_markup: { inline_keyboard: [[{ text: 'Сесть за столик', web_app: { url: `${origin}/?room=${r[1]}` } }]] } }
    : { chat_id: id, text: 'Дворик открыт. Шахматы, шашки и карты: с людьми по всему миру, с друзьями по ссылке или с жителями двора.', reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: origin } }]] } });
}
export async function notify(env: Env, tg: number, text: string, url: string) { if (env.BOT_TOKEN) await api(env, 'sendMessage', { chat_id: tg, text, reply_markup: { inline_keyboard: [[{ text: 'Открыть партию', web_app: { url } }]] } }).catch(() => 0); }
