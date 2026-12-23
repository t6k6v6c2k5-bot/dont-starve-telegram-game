import { DurableObject } from 'cloudflare:workers'; import { type Env, newId, room, isRoomId, hmac, hex } from './env';
import { type AnyRules, type Cat, CATS, catOf, isCards, type Me, type Seat, type SeekInfo, type Stat, type TC, FLAGS } from '../shared';
import { cleanRules, rulesKey, Game, type Rules } from '../engine/game'; import { cardKey, cleanCards, type CardRules } from '../engine/cards'; import { BOTS } from '../engine/bots'; import { api, setupBot, notify, type TgUser } from './tg';
export interface Finish { id: string; rules: AnyRules; players: { uid: string; score: number }[]; rated: boolean; plies: number; start: number; moves: string[]; white: string; black: string; wname: string; bname: string; winner: number; reason: string }
const month = () => new Date().toISOString().slice(0, 7), day = () => new Date().toISOString().slice(0, 10);
export const cleanAny = (r: any): AnyRules | null => cleanRules(r) ?? cleanCards(r);
export const cleanTC = (t: any): TC => (Array.isArray(t) && [1, 3, 5, 10, 15].includes(t[0]) && [0, 2, 3, 5, 10].includes(t[1]) ? [t[0], t[1]] : null);
const cleanName = (s: any) => (typeof s === 'string' ? s : '').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
interface At { uid: string; seek?: { id: string; rules: AnyRules; tc: TC; key: string; r: number; at: number } ; n?: number; w?: number; at?: number; away?: boolean }

export class Hub extends DurableObject<Env> {
  q: SqlStorage;
  constructor(c: DurableObjectState, e: Env) {
    super(c, e); this.q = c.storage.sql;
    this.q.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, tg INTEGER UNIQUE, name TEXT, photo TEXT DEFAULT '', flag TEXT DEFAULT '', created INTEGER, seen INTEGER);
      CREATE TABLE IF NOT EXISTS stats(uid TEXT, cat TEXT, r REAL, n INTEGER, w INTEGER, l INTEGER, d INTEGER, peak REAL, PRIMARY KEY(uid,cat)); CREATE INDEX IF NOT EXISTS st ON stats(cat, r DESC);
      CREATE TABLE IF NOT EXISTS season(month TEXT, uid TEXT, pts INTEGER, PRIMARY KEY(month,uid)); CREATE INDEX IF NOT EXISTS sp ON season(month, pts DESC);
      CREATE TABLE IF NOT EXISTS caps(day TEXT, uid TEXT, k TEXT, v INTEGER, PRIMARY KEY(day,uid,k));
      CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, cat TEXT, rules TEXT, start INTEGER, moves TEXT, white TEXT, black TEXT, wname TEXT, bname TEXT, winner INTEGER, reason TEXT, at INTEGER); CREATE INDEX IF NOT EXISTS gw ON games(white, at DESC); CREATE INDEX IF NOT EXISTS gb ON games(black, at DESC);
      CREATE TABLE IF NOT EXISTS active(id TEXT, uid TEXT, info TEXT, at INTEGER, PRIMARY KEY(id,uid)); CREATE TABLE IF NOT EXISTS done(id TEXT PRIMARY KEY, delta TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT); CREATE TABLE IF NOT EXISTS solo(id TEXT PRIMARY KEY, uid TEXT, k TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS invite(tg INTEGER PRIMARY KEY, id TEXT, name TEXT, rules TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS pals(uid TEXT, opp TEXT, at INTEGER, PRIMARY KEY(uid,opp)); CREATE TABLE IF NOT EXISTS msgs(tg INTEGER PRIMARY KEY, mid INTEGER);`);
    c.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  one<T = any>(s: string, ...a: any[]): T | undefined { return this.q.exec(s, ...a).toArray()[0] as T; }
  kv(k: string, v?: string) { if (v !== undefined) this.q.exec('INSERT OR REPLACE INTO kv VALUES(?,?)', k, v); return this.one('SELECT v FROM kv WHERE k=?', k)?.v as string | undefined; }
  key() { return this.kv('key') ?? this.kv('key', newId(40))!; }
  async bot(origin: string, fresh = false) {
    const t = this.env.BOT_TOKEN; if (!t) return null; const id = hex(await hmac(origin, t)).slice(0, 16), at = +(this.kv('bot_at') ?? 0);
    if (this.kv('bot_id') !== id || Date.now() - at > 3600e3 || fresh) { const b = await setupBot(this.env, origin).catch(() => null); if (b) { this.kv('bot', JSON.stringify(b)); this.kv('bot_id', id); this.kv('origin', origin); } this.kv('bot_at', '' + Date.now()); }
    // владелец мог включить главное мини-приложение: с ним ссылки открывают столик сразу
    else if (!JSON.parse(this.kv('bot') ?? 'null')?.main && Date.now() - +(this.kv('main_at') ?? 0) > 3e5) { this.kv('main_at', '' + Date.now()); const me = await api(this.env, 'getMe').catch(() => null); if (me?.ok && me.result.has_main_web_app) this.kv('bot', JSON.stringify({ username: me.result.username, main: true })); }
    return this.kv('bot_id') === id ? JSON.parse(this.kv('bot') ?? 'null') : null;
  }
  /** в чате с ботом живёт одна кнопка со столиком: старая ведёт в давно законченную партию */
  async lastMsg(tg: number, mid: number) { const p = this.one('SELECT mid FROM msgs WHERE tg=?', tg)?.mid; this.q.exec('INSERT OR REPLACE INTO msgs VALUES(?,?)', tg, mid); if (p && p !== mid) await api(this.env, 'deleteMessage', { chat_id: tg, message_id: p }).catch(() => 0); }
  /** с кем недавно играли по-дружески: пусть сразу видят, что накрыт или убран новый столик */
  poke(uids: string[]) { for (const u of new Set(uids)) for (const p of this.q.exec('SELECT uid FROM pals WHERE opp=? AND at>?', u, Date.now() - 108e5).toArray()) for (const w of this.ctx.getWebSockets(p.uid as string)) try { w.send('{"t":"invite"}'); } catch {} }
  /** друг пришёл по ссылке через бота: запоминаем столик, какую бы кнопку он потом ни нажал */
  invite(tg: number, id: string, name: string, rules: any) { this.q.exec('INSERT OR REPLACE INTO invite VALUES(?,?,?,?,?)', tg, id, name, JSON.stringify(rules), Date.now()); const u = this.one('SELECT id FROM users WHERE tg=?', tg); if (u) for (const w of this.ctx.getWebSockets(u.id)) try { w.send('{"t":"invite"}'); } catch {} }
  /** tg проверен подписью; uid взят из проверенного токена */
  login(tg: TgUser | null, uid: string | null, name: string, flag: string, ip = ''): string | null {
    const now = Date.now(); let u = tg ? this.one('SELECT id FROM users WHERE tg=?', tg.id) : undefined; if (!u && uid) u = this.one('SELECT id FROM users WHERE id=? AND (tg IS NULL OR ?)', uid, tg ? 0 : 1);
    if (u) { if (tg) this.q.exec('UPDATE users SET tg=?, photo=?, seen=? WHERE id=?', tg.id, tg.photo, now, u.id); else this.q.exec('UPDATE users SET seen=? WHERE id=?', now, u.id); return u.id; }
    if (ip && !tg && !this.capped('ip:' + ip, 'acc', 1, 1000)) return null; const id = newId(12); this.q.exec('INSERT INTO users(id,tg,name,photo,flag,created,seen) VALUES(?,?,?,?,?,?,?)', id, tg?.id ?? null, cleanName(tg?.name || name) || 'Гость ' + (100 + Math.floor(Math.random() * 900)), tg?.photo ?? '', FLAGS.includes(flag) ? flag : '', now, now); return id;
  }
  edit(uid: string, name: any, flag: any) { const n = cleanName(name); if (n.length >= 2) this.q.exec('UPDATE users SET name=? WHERE id=?', n, uid); if (flag === '' || FLAGS.includes(flag)) this.q.exec('UPDATE users SET flag=? WHERE id=?', flag, uid); return this.me(uid); }
  stat(uid: string, cat: Cat): Stat { const s = this.one('SELECT * FROM stats WHERE uid=? AND cat=?', uid, cat) ?? { r: 1200, n: 0, w: 0, l: 0, d: 0, peak: 1200 }; return { r: Math.round(s.r), n: s.n, w: s.w, l: s.l, d: s.d, peak: Math.round(s.peak), place: s.n ? this.one('SELECT count(*) c FROM stats WHERE cat=? AND n>0 AND r>?', cat, s.r)!.c + 1 : 0 }; }
  me(uid: string): Me | null {
    const u = this.one('SELECT * FROM users WHERE id=?', uid); if (!u) return null; const m = month(), p = this.one('SELECT pts FROM season WHERE month=? AND uid=?', m, uid)?.pts ?? 0;
    const active = this.q.exec('SELECT id,info,at FROM active WHERE uid=? ORDER BY at DESC LIMIT 6', uid).toArray().map((x: any) => ({ id: x.id, at: x.at, ...JSON.parse(x.info) }));
    const iv = u.tg ? this.one('SELECT id,name,rules FROM invite WHERE tg=? AND at>? AND NOT EXISTS(SELECT 1 FROM active a WHERE a.id=invite.id AND a.uid=?)', u.tg, Date.now() - 864e5, uid) : undefined;
    const pl = this.one("SELECT a.id,a.info,u.name FROM active a JOIN pals p ON p.opp=a.uid JOIN users u ON u.id=a.uid WHERE p.uid=? AND p.at>? AND a.at>? AND json_extract(a.info,'$.mine')=1 ORDER BY a.at DESC LIMIT 1", uid, Date.now() - 108e5, Date.now() - 108e5);
    return { id: u.id, name: u.name, photo: u.photo, flag: u.flag, tg: !!u.tg, stats: Object.fromEntries(CATS.map((c) => [c, this.stat(uid, c)])) as any, season: { month: m, pts: p, place: p ? this.one('SELECT count(*) c FROM season WHERE month=? AND pts>?', m, p)!.c + 1 : 0, today: this.one("SELECT v FROM caps WHERE day=? AND uid=? AND k='solo'", day(), uid)?.v ?? 0 }, players: 0, active, invite: iv ? { id: iv.id, name: iv.name, rules: JSON.parse(iv.rules) } : null, pal: pl ? { id: pl.id, name: pl.name, rules: JSON.parse(pl.info).rules } : null };
  }
  seat(uid: string, cat: Cat): Seat { const u = this.one('SELECT name,photo,flag FROM users WHERE id=?', uid); return { uid, name: u?.name ?? 'Гость', photo: u?.photo ?? '', flag: u?.flag ?? '', r: this.stat(uid, cat).r }; }
  top(kind: string, flag: string, uid: string) {
    const f = FLAGS.includes(flag) ? flag : ''; const rows = kind === 'season'
      ? this.q.exec(`SELECT u.id,u.name,u.photo,u.flag,s.pts r,0 n FROM season s JOIN users u ON u.id=s.uid WHERE s.month=? AND (?='' OR u.flag=?) ORDER BY s.pts DESC LIMIT 100`, month(), f, f).toArray()
      : this.q.exec(`SELECT u.id,u.name,u.photo,u.flag,round(s.r) r,s.n FROM stats s JOIN users u ON u.id=s.uid WHERE s.cat=? AND s.n>0 AND (?='' OR u.flag=?) ORDER BY s.r DESC LIMIT 100`, CATS.includes(kind as Cat) ? kind : 'chess', f, f).toArray();
    return rows.map((x: any) => { const { id, ...o } = x; return { ...o, me: id === uid }; });
  }
  games(uid: string) { return this.q.exec('SELECT id,cat,rules,wname,bname,winner,reason,at,white=? AS mine FROM games WHERE white=? OR black=? ORDER BY at DESC LIMIT 30', uid, uid, uid).toArray().map((g: any) => ({ ...g, rules: JSON.parse(g.rules) })); }
  game(id: string) { const g = this.one('SELECT id,rules,start,moves,wname,bname,winner,reason FROM games WHERE id=?', id); return g ? { ...g, rules: JSON.parse(g.rules), moves: g.moves ? g.moves.split(' ') : [] } : null; }
  setActive(id: string, l: { uid: string; info: any }[]) { if (l.some((x) => !x.info.mine)) this.q.exec('DELETE FROM invite WHERE id=?', id); for (const x of l) this.q.exec('INSERT OR REPLACE INTO active VALUES(?,?,?,?)', id, x.uid, JSON.stringify(x.info), Date.now()); for (const x of l) if (!x.info.mine) for (const w of this.ctx.getWebSockets(x.uid)) try { w.send(JSON.stringify({ t: 'active', id })); } catch {}
    const f = l.filter((x) => !x.info.mine && x.info.rated === false); for (const a of f) for (const b of f) if (a !== b) this.q.exec('INSERT OR REPLACE INTO pals VALUES(?,?,?)', a.uid, b.uid, Date.now()); this.poke(l.map((x) => x.uid)); }
  /** партии больше нет: у тех, кто сидит в меню, пропадает «Вернуться в партию» */
  dropActive(id: string) { const l = this.q.exec('DELETE FROM active WHERE id=? RETURNING uid', id).toArray(); this.q.exec('DELETE FROM invite WHERE id=?', id); for (const x of l) for (const w of this.ctx.getWebSockets(x.uid as string)) try { w.send(JSON.stringify({ t: 'ended', id })); } catch {} this.poke(l.map((x) => x.uid as string)); }
  addPts(uid: string, n: number) { this.q.exec('INSERT INTO season VALUES(?,?,?) ON CONFLICT(month,uid) DO UPDATE SET pts=pts+excluded.pts', month(), uid, n); }
  capped(uid: string, k: string, n: number, max: number) { const v = this.one('SELECT v FROM caps WHERE day=? AND uid=? AND k=?', day(), uid, k)?.v ?? 0, a = Math.max(0, Math.min(n, max - v)); if (a) this.q.exec('INSERT OR REPLACE INTO caps VALUES(?,?,?,?)', day(), uid, k, v + a); return a; }
  /** итог партии; повторный вызов с тем же id безопасен */
  finish(f: Finish): number[] {
    const old = this.one('SELECT delta FROM done WHERE id=?', f.id); if (old) return JSON.parse(old.delta); const cat = catOf(f.rules); this.dropActive(f.id); let delta = f.players.map(() => 0);
    if (f.rated && f.players.length > 1) {
      const st = f.players.map((p) => this.one('SELECT * FROM stats WHERE uid=? AND cat=?', p.uid, cat) ?? { r: 1200, n: 0, w: 0, l: 0, d: 0, peak: 1200 });
      delta = f.players.map((p, i) => { let e = 0, s = 0; f.players.forEach((q, j) => { if (i === j) return; e += 1 / (1 + 10 ** ((st[j].r - st[i].r) / 400)); s += p.score > q.score ? 1 : p.score < q.score ? 0 : .5; }); return ((st[i].n < 20 ? 40 : 24) / (f.players.length - 1)) * (s - e); });
      const fresh = f.players.map((p, i) => f.players.some((q, j) => j !== i && st[j].n < 10 && !this.one('SELECT tg FROM users WHERE id=?', q.uid)?.tg)), pair = f.players.map((p) => p.uid).sort().join();
      // защита от накрутки: повторы одной пары и победы над новыми гостями ограничены за день
      const again = !this.capped(pair, 'pair-' + cat, 1, 20); delta = delta.map((d, i) => (d <= 0 ? d : again ? 0 : fresh[i] ? this.capped(f.players[i].uid, 'fresh', Math.round(d), 80) : d)); if (again) delta = delta.map(() => 0);
      const mx = Math.max(...f.players.map((p) => p.score)), mn = Math.min(...f.players.map((p) => p.score));
      f.players.forEach((p, i) => { const s = st[i], r = Math.max(100, s.r + delta[i]), w = mx !== mn && p.score === mx ? 1 : 0, l = mx !== mn && p.score === mn ? 1 : 0; delta[i] = Math.round(r) - Math.round(s.r); this.q.exec('INSERT OR REPLACE INTO stats VALUES(?,?,?,?,?,?,?,?)', p.uid, cat, r, s.n + 1, s.w + w, s.l + l, s.d + (w || l ? 0 : 1), Math.max(s.peak, r));
        if (f.plies >= 6) { const opp = f.players.filter((q) => q !== p).map((q) => q.uid).sort().join(); this.addPts(p.uid, this.capped(p.uid, 'online', this.capped(p.uid, 'vs' + opp, w ? 30 : l ? 8 : 15, 120), fresh[i] ? 150 : 400)); } });
    }
    if (f.white && f.moves.length > 1) { this.q.exec('INSERT OR REPLACE INTO games VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', f.id, cat, JSON.stringify(f.rules), f.start, f.moves.join(' '), f.white, f.black, f.wname, f.bname, f.winner, f.reason, Date.now()); }
    this.q.exec('INSERT INTO done VALUES(?,?,?)', f.id, JSON.stringify(delta), Date.now()); this.q.exec('DELETE FROM done WHERE at<?', Date.now() - 864e5 * 3); this.q.exec('DELETE FROM caps WHERE day<?', new Date(Date.now() - 864e5 * 3).toISOString().slice(0, 10)); return delta;
  }
  /** очки сезона за одиночную игру: партия с ботом переигрывается на сервере */
  solo(uid: string, b: any) {
    if (b?.t === 'start') { if (!['bot', 'cards', 'klon'].includes(b.k) || !this.capped(uid, 'start', 1, 300)) return { add: 0 }; const id = newId(12); this.q.exec('DELETE FROM solo WHERE at<?', Date.now() - 864e5 * 14); this.q.exec('INSERT INTO solo VALUES(?,?,?,?)', id, uid, b.k, Date.now()); return { id, add: 0 }; }
    // партия засчитывается один раз и не быстрее, чем её можно сыграть
    if (['bot', 'cards', 'klon'].includes(b?.t)) { const g = typeof b.id === 'string' ? this.one('SELECT at FROM solo WHERE id=? AND uid=? AND k=?', b.id, uid, b.t) : null; if (!g || Date.now() - g.at < { bot: 12e3, cards: 25e3, klon: 40e3 }[b.t as 'bot']) return { add: 0 }; this.q.exec('DELETE FROM solo WHERE id=?', b.id); }
    let n = 0; if (b?.t === 'bot') {
      const rules = cleanRules(b.rules), bot = BOTS.find((x) => x.id === b.bot), me = b.color === -1 ? -1 : 1; if (!rules || !bot || !Array.isArray(b.moves) || b.moves.length > 500 || b.moves.length < 4 || !b.moves.every((x: any) => typeof x === 'string')) return { add: 0 };
      const g = Game.from(rules as Rules, (b.start | 0) || 518, b.moves.map(String)); if (g.moves.length !== b.moves.length || g.result()?.winner !== me) return { add: 0 }; n = b.help ? Math.ceil(bot.pts / 2) : bot.pts; let h = 7; for (const c of b.moves.join()) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; if (!this.capped(uid, 'g' + h, 1, 1)) return { add: 0 };
    } else if (b?.t === 'cards') n = 5; else if (b?.t === 'klon') n = 4; else if (b?.t === 'puzzle') n = 1; else if (b?.t === 'daily') { if (!this.capped(uid, 'daily' + (b.kind === 'chess' ? 1 : 2), 1, 1)) return { add: 0 }; n = 10; }
    const own = b?.t === 'bot' ? n : this.capped(uid, 'free', n, 40), add = this.capped(uid, 'solo', own, 120); if (add) this.addPts(uid, add); return { add };
  }
  async ping(uid: string, text: string, id: string) { if (this.ctx.getWebSockets(uid).some((w) => { const a = w.deserializeAttachment() as At; return w.readyState === 1 && !a?.away && this.awake(w, a); })) return; const u = this.one('SELECT tg FROM users WHERE id=?', uid), o = this.kv('origin'); if (u?.tg && o) { const x = await notify(this.env, u.tg, text, `${o}/?room=${id}`); if (x?.ok) await this.lastMsg(u.tg, x.result.message_id); } }

  // ── лобби ──
  async fetch(req: Request) {
    const uid = new URL(req.url).searchParams.get('uid')!; const p = new WebSocketPair(); if (this.ctx.getWebSockets(uid).length > 8) return new Response('too many', { status: 429 });
    this.ctx.acceptWebSocket(p[1], [uid]); p[1].serializeAttachment({ uid, at: Date.now() } as At); p[1].send(JSON.stringify(this.lobby(uid))); this.soon(); return new Response(null, { status: 101, webSocket: p[0] });
  }
  socks() { return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() as At })).filter((x) => x.a && x.ws.readyState === 1); }
  lobbyBase() { const s = this.socks(); return { online: new Set(s.map((x) => x.a.uid)).size, seeks: s.filter((x) => x.a.seek && this.awake(x.ws, x.a)).slice(0, 30).map((x) => { const k = x.a.seek!, u = this.one('SELECT name,photo,flag FROM users WHERE id=?', x.a.uid); return { uid: x.a.uid, i: { id: k.id, name: u?.name ?? 'Гость', photo: u?.photo ?? '', flag: u?.flag ?? '', r: k.r, rules: k.rules, tc: k.tc } as SeekInfo }; }) }; }
  lobby(uid: string, b = this.lobbyBase()) { return { t: 'lobby', online: b.online, seeks: b.seeks.map((x) => ({ ...x.i, me: x.uid === uid })) }; }
  pend: any = null;
  soon() { if (!this.pend) this.pend = setTimeout(() => { this.pend = null; const base = this.lobbyBase(); for (const { ws, a } of this.socks()) try { ws.send(JSON.stringify(this.lobby(a.uid, base))); } catch {} }, 700); }
  /** телефон мог уснуть вместе с сокетом: такие в подборе не участвуют */
  awake(ws: WebSocket, a: At) { return Math.max(a.at ?? 0, a.w ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0) > Date.now() - 90000; }
  async webSocketMessage(ws: WebSocket, m: string | ArrayBuffer) {
    if (typeof m !== 'string' || m.length > 2000) return; const a = ws.deserializeAttachment() as At, now = Date.now(); if (now - (a.w ?? 0) > 5000) { a.w = now; a.n = 0; } if ((a.n = (a.n ?? 0) + 1) > 30) return ws.close(1008, 'flood'); ws.serializeAttachment(a);
    let d: any; try { d = JSON.parse(m); } catch { return; }
    if (d.t === 'away') { a.away = !!d.v; ws.serializeAttachment(a); return; }
    if (d.t === 'unseek') { delete a.seek; ws.serializeAttachment(a); return this.soon(); }
    if (d.t === 'seek') {
      // связь пропала, пока подбирали соперника: он уже сидит за столом, второй раз искать не нужно
      if (d.ms > 0) { const x = this.q.exec('SELECT id,info FROM active WHERE uid=? AND at>? ORDER BY at DESC', a.uid, now - Math.min(d.ms, 36e5)).toArray().find((x: any) => JSON.parse(x.info).rated); if (x) return ws.send(JSON.stringify({ t: 'match', id: x.id })); }
      const rules = cleanAny(d.rules); if (!rules) return; if (isCards(rules)) rules.players = 2; const tc = isCards(rules) ? null : cleanTC(d.tc) ?? [5, 3], cat = catOf(rules), key = (isCards(rules) ? cardKey(rules) : rulesKey(rules)) + '|' + tc, r = this.stat(a.uid, cat).r;
      for (const s of this.socks()) if (s.ws !== ws && s.a.uid === a.uid && s.a.seek) { delete s.a.seek; s.ws.serializeAttachment(s.a); try { s.ws.send('{"t":"unseek"}'); } catch {} }
      const c = this.socks().filter((x) => x.a.seek?.key === key && x.a.uid !== a.uid && this.awake(x.ws, x.a)).sort((x, y) => Math.abs(x.a.seek!.r - r) - Math.abs(y.a.seek!.r - r))[0]; if (c) return this.pair(ws, a, c.ws, c.a, rules, tc);
      a.seek = { id: newId(), rules, tc, key, r, at: now }; ws.serializeAttachment(a); return this.soon();
    }
    if (d.t === 'join') { const c = this.socks().find((x) => x.a.seek?.id === d.id && x.a.uid !== a.uid && this.awake(x.ws, x.a)); if (!c) { ws.send(JSON.stringify({ t: 'toast', text: 'Этот столик уже занят' })); return this.soon(); } return this.pair(ws, a, c.ws, c.a, c.a.seek!.rules, c.a.seek!.tc); }
  }
  async pair(w1: WebSocket, a1: At, w2: WebSocket, a2: At, rules: AnyRules, tc: TC) {
    delete a1.seek; delete a2.seek; w1.serializeAttachment(a1); w2.serializeAttachment(a2); for (const s of this.socks()) if ((s.a.uid === a1.uid || s.a.uid === a2.uid) && s.a.seek) { delete s.a.seek; s.ws.serializeAttachment(s.a); } const id = newId(), cat = catOf(rules), l = [this.seat(a1.uid, cat), this.seat(a2.uid, cat)]; if (Math.random() < .5) l.reverse();
    try { await room(this.env, id).open({ id, rules, tc, rated: true, seats: l, host: a1.uid, start: Math.floor(Math.random() * 960) }); } catch (e) { console.error('pair', e); for (const w of [w1, w2]) try { w.send(JSON.stringify({ t: 'toast', text: 'Столик не накрылся. Нажмите «Найти соперника» ещё раз', drop: 1 })); } catch {} return this.soon(); } for (const w of [w1, w2]) try { w.send(JSON.stringify({ t: 'match', id })); } catch {} this.soon();
  }
  webSocketClose(ws: WebSocket) { try { ws.close(); } catch {} this.soon(); }
  webSocketError() { this.soon(); }
}
void isRoomId; void (0 as any as CardRules);
