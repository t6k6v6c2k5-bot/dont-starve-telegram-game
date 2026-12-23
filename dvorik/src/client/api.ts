import type { Me, SeekInfo, AnyRules, TC, BoardMsg, CardMsg } from '../shared'; import { load, store, bump, initData, tgUser, buzz, askWrite, opts } from './tg'; import { useEffect, useRef, useState } from 'preact/hooks'; import { go, toast, nav } from './ui'; import { play } from './sound';
export const S: { me: Me | null; token: string; bot: { username: string; main: boolean } | null; country: string; online: number; seeks: SeekInfo[]; seek: { rules: AnyRules; tc: TC; at: number } | null; off: boolean; slow: boolean } = { me: null, token: load('token', ''), bot: null, country: '', online: 0, seeks: [], seek: null, off: false, slow: false }; let tries = 0;
export async function api<T = any>(p: string, body?: any): Promise<T> { const r = await fetch('/api/' + p, { method: body ? 'POST' : 'GET', headers: { ...(S.token ? { authorization: 'Bearer ' + S.token } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error('' + r.status); return r.json() as any; }
export async function login() { const c = api('config').then((x) => { S.bot = x.bot; S.country = x.country; bump(); }).catch(() => 0); try { const r = await api('auth', { init: initData(), name: tgUser() ? [tgUser().first_name, tgUser().last_name].filter(Boolean).join(' ') : '' }); S.token = r.token; S.me = r.me; store('token', r.token); S.off = S.slow = false; if (tries) setTimeout(takeInvite); tries = 0; lobby(); } catch (e: any) { S.off = true; S.slow = e?.message === '429'; setTimeout(login, [5000, 15000, 60000][Math.min(2, tries++)]); } bump(); await c; }
/** приглашение, с которым человек пришёл через бота: открываем один раз, дальше оно ждёт кнопкой в меню */
export const takeInvite = () => { const v = S.me?.invite; if (!v || load('inv', '') === v.id) return false; store('inv', v.id); if (S.seek || nav.st.length > 1) { toast(`${v.name} зовёт за столик. Приглашение ждёт в меню`); return true; } go('room', { id: v.id }); return true; };
export const refresh = () => api<Me>('me').then((m) => { S.me = m; bump(); takeInvite(); }).catch(() => 0);
/** номер одиночной партии выдаёт сервер: без него победа не даёт очков сезона */
export const soloId = (p: any, k: string) => { if (!p.gid && S.token) api<{ id: string }>('solo', { t: 'start', k }).then((r) => { if (r.id) p.gid = r.id; }).catch(() => 0); };
export const solo = async (b: any) => { try { const r = await api<{ add: number }>('solo', b); if (r.add) refresh(); return r.add; } catch { return 0; } };
const wsUrl = (p: string) => location.origin.replace(/^http/, 'ws') + p + '?token=' + encodeURIComponent(S.token);
// ── лобби ──
let hw: WebSocket | null = null, hwT = 0, hwAt = 0;
export function lobby() { if (hw && hw.readyState < 2) return; const w = (hw = new WebSocket(wsUrl('/ws/hub'))); w.onopen = () => { hwT = 0; S.off = false; hwAt = Date.now(); if (S.seek) w.send(JSON.stringify({ t: 'seek', ...S.seek })); }; w.onmessage = (e) => { hwAt = Date.now(); if (e.data === 'pong') return; const d = JSON.parse(e.data); if (d.t === 'lobby') { S.online = d.online; S.seeks = d.seeks; bump(); } else if (d.t === 'toast') { if (d.drop) S.seek = null; toast(d.text); } else if (d.t === 'active') { refresh(); const r = nav.st[nav.st.length - 1]; if (!S.seek && !(r.n === 'room' && r.p?.id === d.id)) toast('Партия началась, вас ждут'); } else if (d.t === 'invite') refresh(); else if (d.t === 'unseek') { S.seek = null; bump(); } else if (d.t === 'match') { S.seek = null; play('start'); buzz('win'); toast('Соперник найден'); go('room', { id: d.id }); } }; w.onclose = () => { if (hw === w) { hw = null; S.online = 0; if (hwT > 1) S.off = true; bump(); setTimeout(lobby, Math.min(15000, 800 * 2 ** hwT++)); } }; }
setInterval(() => { if (hw?.readyState !== 1) return; if (Date.now() - hwAt > 70000) { const w = hw; hw = null; w.close(); lobby(); } else hw.send('ping'); }, 25000); document.addEventListener('visibilitychange', () => { if (hw?.readyState === 1) hw.send(JSON.stringify({ t: 'away', v: document.hidden })); if (!document.hidden && S.token) { if (Date.now() - hwAt > 40000 && hw) { const w = hw; hw = null; w.close(); } lobby(); refresh(); } }); window.addEventListener('online', () => { if (S.me) { S.off = false; lobby(); bump(); } else login(); }); window.addEventListener('offline', () => { S.off = true; bump(); });
const tell = (d: any) => { if (hw?.readyState === 1) hw.send(JSON.stringify(d)); else { toast('Нет связи, пробуем подключиться'); lobby(); } };
export const seek = (rules: AnyRules, tc: TC) => { S.seek = { rules, tc, at: Date.now() }; tell({ t: 'seek', rules, tc }); bump(); }; export const unseek = () => { S.seek = null; tell({ t: 'unseek' }); bump(); }; export const joinSeek = (id: string) => { S.seek = null; tell({ t: 'join', id }); bump(); };
export const inviteUrl = (id: string) => S.bot ? `https://t.me/${S.bot.username}?${S.bot.main ? 'startapp' : 'start'}=r_${id}` : `${location.origin}/?room=${id}`;
// ── комната ──
/** Живая связь со столом. Тишина дольше 10 с считается обрывом; ход, который сервер не подтвердил, уходит заново после подключения */
export function useRoom(id: string) {
  const [msg, set] = useState<BoardMsg | CardMsg | null>(null), [state, setSt] = useState<'on' | 'off' | 'none'>('off'), [react, setR] = useState<{ seat: number; x: string; k: number } | null>(null), [busy, setBusy] = useState(false);
  const w = useRef<WebSocket | null>(null), got = useRef(0), heard = useRef(0), pend = useRef<{ id: string; n: number; at: number } | null>(null), cur = useRef<BoardMsg | CardMsg | null>(null);
  useEffect(() => {
    let dead = false, n = 0, tm: any, first = true;
    const open = () => {
      clearTimeout(tm); const old = w.current; const s = (w.current = new WebSocket(wsUrl('/ws/room/' + id))); heard.current = Date.now(); let fresh = true; try { old?.close(); } catch {}
      s.onopen = () => { n = 0; heard.current = Date.now(); setSt('on'); if (document.hidden) s.send('{"t":"away","v":true}'); };
      s.onmessage = (e) => {
        if (w.current !== s) return; heard.current = Date.now(); if (e.data === 'pong') return; const d = JSON.parse(e.data); if (d.t === 'nogame') { dead = true; setSt('none'); return; } if (d.t === 'react') { if (!opts.mute) setR({ ...d, k: Date.now() }); return; } if (d.t === 'note') return toast(d.text);
        const p = pend.current; if (d.t === 'board' && p) { if (d.status !== 'play' || d.moves.length !== p.n || (!fresh && Date.now() - p.at > 5000)) { pend.current = null; setBusy(false); } else { if (fresh && !first) { p.at = Date.now(); s.send(JSON.stringify({ t: 'move', id: p.id, n: p.n })); } d.moves = [...d.moves, p.id]; } }
        fresh = first = false; got.current = performance.now(); cur.current = d; set(d);
      };
      s.onclose = () => { if (dead || w.current !== s) return; setSt('off'); tm = setTimeout(open, Math.min(8000, 500 * 2 ** n++)); };
    }; open();
    const tick = () => { if (dead) return; const q = Date.now() - heard.current, s = w.current; if (q > 10000 && (s?.readyState ?? 3) < 2) { setSt('off'); open(); } else if (s?.readyState === 1 && q > 4000) s.send('ping'); const p = pend.current; setBusy(!!p && Date.now() - p.at > 1500); }, pg = setInterval(tick, 2000);
    const vis = () => { if (dead) return; if (w.current?.readyState === 1) w.current.send(JSON.stringify({ t: 'away', v: document.hidden })); if (!document.hidden && ((w.current?.readyState ?? 3) > 1 || Date.now() - heard.current > 8000)) open(); }, net = () => { if (!dead) open(); }, drop = () => setSt('off');
    document.addEventListener('visibilitychange', vis); window.addEventListener('online', net); window.addEventListener('offline', drop);
    return () => { const c = cur.current; if (c?.t === 'cards' && c.status === 'play' && c.you >= 0 && w.current?.readyState === 1) w.current.send('{"t":"auto"}'); dead = true; clearInterval(pg); clearTimeout(tm); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', net); window.removeEventListener('offline', drop); w.current?.close(); setTimeout(refresh, 250); };
  }, [id]);
  useEffect(() => { if (msg?.status === 'play' && msg.you >= 0) refresh(); if (msg?.status === 'over' && msg.you >= 0) askWrite(); }, [msg?.status]);
  useEffect(() => { if (!react) return; const t = setTimeout(() => setR(null), 2600); return () => clearTimeout(t); }, [react]);
  return { msg, state, react, busy, got: got.current, send: (d: any) => { if (d.t === 'move') pend.current = { id: d.id, n: d.n, at: Date.now() }; if (w.current?.readyState === 1) w.current.send(JSON.stringify(d)); else if (d.t !== 'move') toast('Связь потеряна, подключаемся'); } };
}
