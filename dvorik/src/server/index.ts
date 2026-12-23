import { file, V } from './files'; import { type Env, hub, room, newId, isRoomId, hmac, hex, safeEq } from './env'; import { cleanAny, cleanTC } from './hub'; import { checkInit, hookSecret, onUpdate } from './tg'; import { catOf, isCards } from '../shared';
export { Hub } from './hub'; export { Room } from './room';
let KEY: string | null = null; const key = async (e: Env) => (KEY ??= await hub(e).key());
const sign = async (e: Env, uid: string) => uid + '.' + hex(await hmac(await key(e), uid)).slice(0, 40);
const who = async (e: Env, t: string | null) => { const [u, s] = (t ?? '').split('.'); return u && s && safeEq(hex(await hmac(await key(e), u)).slice(0, 40), s) ? u : null; };
const J = (d: any, st = 200) => new Response(JSON.stringify(d), { status: st, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const u = new URL(req.url), p = u.pathname;
    if (p === '/tg' && req.method === 'POST') { if (!env.BOT_TOKEN || !safeEq(req.headers.get('x-telegram-bot-api-secret-token') ?? '', await hookSecret(env))) return J({}, 403); const b = await req.json().catch(() => null); if (b) ctx.waitUntil(onUpdate(env, b, env.PUBLIC_ORIGIN ?? u.origin)); return J({}); }
    if (!p.startsWith('/api/') && !p.startsWith('/ws/')) return file(req, u);
    const tok = req.headers.get('authorization')?.slice(7) ?? u.searchParams.get('token'), H = hub(env) as any;
    const uid0 = await who(env, tok), ip = req.headers.get('cf-connecting-ip') ?? '', lk = uid0 ?? ip; if (lk && env.RL && !(await env.RL.limit({ key: lk })).success) return J({ error: 'slow' }, 429);
    if (p === '/api/config') return J({ bot: await H.bot(env.PUBLIC_ORIGIN ?? u.origin), country: (req.cf?.country as string) ?? '' });
    const body: any = req.method === 'POST' ? await req.text().then((t) => (t.length > 20000 ? null : JSON.parse(t))).catch(() => null) : null; if (req.method === 'POST' && !body) return J({ error: 'bad' }, 400);
    if (p === '/api/auth' && body) { const tg = env.BOT_TOKEN && body.init ? await checkInit(String(body.init), env.BOT_TOKEN) : null; const uid = await H.login(tg, uid0, body.name, '', ip ? hex(await hmac(await key(env), 'ip' + ip)).slice(0, 20) : ''); if (!uid) return J({ error: 'slow' }, 429); return J({ token: await sign(env, uid), me: await H.me(uid) }); }
    const uid = uid0; if (!uid) return J({ error: 'auth' }, 401);
    if (p === '/ws/hub' || p.startsWith('/ws/room/')) {
      if (req.headers.get('upgrade') !== 'websocket') return J({}, 426); const t = new URL('https://do/'); t.searchParams.set('uid', uid); const r = new Request(t.toString(), req as any) as any; if (p === '/ws/hub') return H.fetch(r); const id = p.slice(9); return isRoomId(id) ? room(env, id).fetch(r) : J({}, 404);
    }
    if (p === '/api/me') { const m = await H.me(uid); return m ? J({ ...m, v: V }) : J({ error: 'auth' }, 401); }
    if (p === '/api/edit' && body) return J(await H.edit(uid, body.name, body.flag));
    if (p === '/api/top') return J(await H.top(u.searchParams.get('kind') ?? 'chess', u.searchParams.get('flag') ?? '', uid));
    if (p === '/api/games') return J(await (H as any).games(uid));
    if (p.startsWith('/api/game/')) { const g = await (H as any).game(p.slice(10)); return g ? J(g) : J({}, 404); }
    if (p.startsWith('/api/room/')) { const id = p.slice(10), r = isRoomId(id) ? await room(env, id).info() : null; return r ? J(r) : J({}, 404); }
    // сетевой журнал клиента: обрывы, задержки, ошибки. Без имён и содержимого партий
    if (p === '/api/net' && body && Array.isArray(body.e)) { for (const x of body.e.slice(0, 40)) console.log(JSON.stringify({ net: String(x?.k).slice(0, 12), u: uid.slice(0, 4), v: String(body.v ?? '').slice(0, 12), ...Object.fromEntries(Object.entries(x?.d ?? {}).slice(0, 8).map(([k, v]) => [k.slice(0, 10), typeof v === 'number' ? v : String(v).slice(0, 240)])), ago: +x?.ago || 0 })); return J({}); }
    if (p === '/api/solo' && body) return J(await H.solo(uid, body));
    if (p === '/api/rooms' && body) {
      const rules = cleanAny(body.rules); if (!rules) return J({ error: 'rules' }, 400); const id = newId(), me = await H.seat(uid, catOf(rules)); let k = 0; if (!isCards(rules)) k = body.color === 1 ? 0 : body.color === -1 ? 1 : Math.random() < .5 ? 0 : 1;
      const seats: any[] = [null, null]; seats[k] = me; await room(env, id).open({ id, rules, tc: isCards(rules) ? null : cleanTC(body.tc), rated: false, count: body.count !== false, seats, host: uid, start: Math.floor(Math.random() * 960) }); return J({ id });
    }
    return J({}, 404);
  },
};
