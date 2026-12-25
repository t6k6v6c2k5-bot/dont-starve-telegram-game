import { DurableObject } from 'cloudflare:workers'; import { type Env, hub, newId, room } from './env';
import { type AnyRules, type BoardMsg, type CardMsg, catOf, isCards, type Seat, type TC, REACTS, PHRASES } from '../shared';
import { Game, type Rules } from '../engine/game'; import { laying, secure } from '../engine/cards'; import { tActs, tBot, tDo, tNew, tOver, tPlaces, type TState, tView, tWait } from '../engine/table'; import { BOTS } from '../engine/bots';
export interface Open { id: string; rules: AnyRules; tc: TC; rated: boolean; seats: (Seat | null)[]; host: string; start: number; count?: boolean }
interface St { id: string; rules: AnyRules; tc: TC; rated: boolean; host: string; start: number; seats: (Seat | null)[]; status: 'wait' | 'play' | 'over'; at: number;
  moves: string[]; clock: [number, number]; last: number; result: BoardMsg['result']; draw: number; back: number; again: boolean[]; next: string | null; delta: number[] | null; gone: number[]; reported: boolean;
  cards: TState | null; due: number; botAt: number; miss: number[]; ready?: boolean[]; drawAt?: number[]; backAt?: number[]; turnAt?: number; pinged?: boolean[]; out?: boolean[]; ack?: number[]; count?: boolean }
const cr = new Uint32Array(1), crand = () => crypto.getRandomValues(cr)[0] / 4294967296; secure.f = crand;
const TURN = 30000, /** расставить корабли */ SET = 90000, OFF = 10000, ROUND = 12000, EMPTY = 120000,  WEEK = 7 * 864e5;
const empty = (): Seat => ({ uid: null, name: '', photo: '', flag: '', r: 0 });

export class Room extends DurableObject<Env> {
  s: St | null = null; g: Game | null = null;
  constructor(c: DurableObjectState, e: Env) { super(c, e); c.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); c.blockConcurrencyWhile(async () => { this.s = (await c.storage.get<St>('s')) ?? null; }); }
  get game() { return (this.g ??= Game.from(this.s!.rules as Rules, this.s!.start, this.s!.moves)); }
  async open(o: Open) {
    if (this.s) return; const n = isCards(o.rules) ? o.rules.players : 2, seats = Array.from({ length: n }, (_, i) => o.seats[i] ?? null), b = (o.tc?.[0] ?? 0) * 60000;
    this.s = { id: o.id, rules: o.rules, tc: o.tc, rated: o.rated, count: !o.rated && !!o.count, host: o.host, start: o.start, seats, status: 'wait', at: Date.now(), moves: [], clock: [b, b], last: 0, result: null, draw: -1, back: -1, again: seats.map(() => false), next: null, delta: null, gone: seats.map(() => 0), reported: false, cards: null, due: 0, botAt: 0, miss: seats.map(() => 0) };
    if (seats.every(Boolean)) await this.begin(); else await hub(this.env).setActive(o.id, [{ uid: o.host, info: { rules: o.rules, opp: '', mine: true } }]).catch(() => {}); await this.save();
  }
  async info() { const s = this.s; return s ? { id: s.id, rules: s.rules, tc: s.tc, status: s.status, seats: s.seats.map((x) => x && { name: x.name, photo: x.photo, r: x.r, flag: x.flag }) } : null; }
  async begin() {
    const s = this.s!; s.status = 'play'; s.last = Date.now(); s.pinged = s.seats.map((x) => !this.here(x?.uid ?? null)); this.note('begin'); if (isCards(s.rules)) { s.cards = tNew(s.rules, crand); this.timer(); } await this.save();
    const mine = s.seats.filter((x) => x?.uid).map((x) => ({ uid: x!.uid!, info: { rules: s.rules, opp: s.seats.filter((y) => y && y !== x).map((y) => y!.name).join(', '), mine: false, rated: s.rated } })); await hub(this.env).setActive(s.id, mine).catch((e: any) => console.error('active', e));
  }
  async save() { const s = this.s!; await this.ctx.storage.put('s', s); const t = this.nextAlarm(); if (t) await this.ctx.storage.setAlarm(Math.max(Date.now() + 5, t)); else await this.ctx.storage.deleteAlarm(); }
  nextAlarm() {
    const s = this.s!; if (s.status === 'over') return s.reported ? s.at + WEEK : Date.now() + 4000; if (s.status === 'wait') return s.at + 864e5; const l: number[] = [];
    if (s.cards) { if (s.botAt) l.push(s.botAt); if (s.due) l.push(s.due); const e = this.emptyAt(); if (e) l.push(e); return Math.min(...l, Date.now() + 36e5); }
    if (s.tc) return s.moves.length < 2 ? s.last + this.first() : s.last + s.clock[this.turnSeat()] + 40; return s.last + WEEK;
  }
  /** сколько ждём первых ходов: в подборе минуту, друга дольше */
  first() { return this.s!.rated ? 60000 : 600000; }
  turnSeat() { return this.game.turn > 0 ? 0 : 1; }
  async alarm() {
    const s = this.s; if (!s) return; const now = Date.now();
    if (s.status === 'over') { if (!s.reported) { await this.report(); this.cast(); await this.save(); } else if (now > s.at + WEEK) { await this.ctx.storage.deleteAll(); this.s = null; } return; }
    if (s.status === 'wait') { if (now < s.at + 864e5) return this.save(); for (const w of this.ctx.getWebSockets()) w.close(4004, 'gone'); await hub(this.env).dropActive(s.id).catch(() => {}); await this.ctx.storage.deleteAll(); this.s = null; return; }
    if (s.cards) { const e = this.emptyAt(); if (e && now >= e) return this.clear(); await this.cardTick(now); this.cast(); return this.save(); }
    if (s.tc && s.moves.length < 2) { if (now >= s.last + this.first()) await this.end(0, 'aborted'); }
    else if (s.tc) { const t = this.turnSeat(); if (s.clock[t] - (now - s.last) <= 0) { s.clock[t] = 0; const w = t ? 1 : -1; await (this.game.canWin(w) ? this.end(w, 'time') : this.end(0, 'timedraw')); } }
    else if (now >= s.last + WEEK) await this.end(this.turnSeat() ? 1 : -1, 'left'); this.cast(); await this.save();
  }
  async end(winner: 1 | -1 | 0, reason: string) { const s = this.s!; if (s.status === 'over') return; s.status = 'over'; s.result = { winner, reason }; s.at = Date.now(); s.draw = s.back = -1; await this.report(); }
  async report() {
    const s = this.s!, cd = s.cards;
    try {
      if (cd) {
        const pl = tPlaces(cd), sc = (i: number) => -pl.findIndex((p) => p.includes(i)); const ps = s.seats.map((x, i) => ({ uid: x?.uid ?? '', score: sc(i) })); const rated = s.seats.every((x) => x?.uid) && (s.rated || (!!s.count && !s.seats.some((x) => x!.auto)));
        s.delta = await hub(this.env).finish({ id: s.id, rules: s.rules, players: ps, rated, plies: 10, start: 0, moves: [], white: '', black: '', wname: '', bname: '', winner: 0, reason: '' });
      } else {
        const r = s.result!, [w, b] = s.seats as Seat[], ab = r.reason === 'aborted';
        s.delta = await hub(this.env).finish({ id: s.id, rules: s.rules, players: [{ uid: w?.uid ?? '', score: r.winner }, { uid: b?.uid ?? '', score: -r.winner }], rated: (s.rated || !!s.count) && !ab, plies: s.moves.length, start: s.start, moves: ab ? [] : s.moves, white: w?.uid ?? '', black: b?.uid ?? '', wname: w?.name ?? '', bname: b?.name ?? '', winner: r.winner, reason: r.reason });
      } s.reported = true; this.note('end', { why: s.result?.reason ?? '', n: s.moves.length, count: !!s.count, delta: String(s.delta) }); if (!s.rated && !s.count) s.delta = null;
    } catch (e) { console.error('report', e); }
  }
  // ── сокеты ──
  async fetch(req: Request) {
    const u = new URL(req.url), uid = u.searchParams.get('uid')!; const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1], [uid]); p[1].serializeAttachment({ uid, w: Date.now() });
    if (!this.s) { p[1].send(JSON.stringify({ t: 'nogame' })); p[1].close(4004, 'gone'); return new Response(null, { status: 101, webSocket: p[0] }); }
    const i = this.seatOf(uid); if (i >= 0 && this.s.pinged) this.s.pinged[i] = false; if (i >= 0 && this.s.out?.[i]) { this.s.out[i] = false; await this.save(); } if (i >= 0 && this.s.gone[i]) { this.s.gone[i] = 0; await this.save(); } if (i >= 0 && this.s.cards && this.s.status === 'play' && this.s.seats[i]!.auto) { this.back(i); await this.save(); p[1].send(JSON.stringify({ t: 'note', text: 'Пока вас не было, играл бот. Вы снова в игре' })); } this.cast(); return new Response(null, { status: 101, webSocket: p[0] });
  }
  /** за дружеским столом не осталось людей: 0 — кто-то ещё здесь, иначе время, когда партию можно убрать */
  emptyAt() { const s = this.s!; if (s.rated || !s.cards || s.status !== 'play') return 0; let t = 1; for (let i = 0; i < s.seats.length; i++) { const u = s.seats[i]?.uid; if (!u) continue; if (this.online(u)) return 0; if (!s.out?.[i]) t = Math.max(t, (s.gone[i] || s.turnAt || s.at) + EMPTY); } return t; }
  /** все вышли: партия закрыта, в меню больше не висит, рейтинг не меняется */
  async clear() { const s = this.s!; this.note('end', { why: 'empty' }); this.s = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); await hub(this.env).dropActive(s.id).catch(() => {}); }
  note(ev: string, d: any = {}) { const s = this.s!; console.log(JSON.stringify({ room: s.id, ev, kind: catOf(s.rules), rated: s.rated, here: s.seats.map((x) => (x?.bot ? 'b' : this.here(x?.uid ?? null) ? 1 : 0)).join(''), ...d })); }
  /** человек снова играет сам; чужие часы и готовность к новому кону не трогаем */
  back(i: number) { const s = this.s!, c = s.cards!; s.seats[i]!.auto = false; s.miss[i] = 0; if ((c.phase as any) !== 'round' && tWait(c).includes(i)) this.timer(); }
  seatOf(uid: string) { return this.s!.seats.findIndex((x) => x?.uid === uid); }
  online(uid: string | null) { return !!uid && this.ctx.getWebSockets(uid).some((w) => w.readyState === 1); }
  /** смотрит ли человек на стол прямо сейчас: свёрнутое приложение не в счёт */
  here(uid: string | null) { return !!uid && this.ctx.getWebSockets(uid).some((w) => { const a = w.deserializeAttachment() as any; return w.readyState === 1 && !a?.away && Math.max(a?.w ?? 0, this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() ?? 0) > Date.now() - 30000; }); }
  seatsOut(): Seat[] { return this.s!.seats.map((x) => (x ? { ...x, uid: x.uid ? 'u' : null, on: x.bot ? true : this.online(x.uid) } : empty())); }
  msg(uid: string): BoardMsg | CardMsg {
    const s = this.s!, you = this.seatOf(uid), now = Date.now(); const base = { id: s.id, rated: s.rated, count: !!s.count, seats: this.seatsOut(), you, status: s.status, again: s.again, next: s.next, delta: s.delta };
    if (isCards(s.rules)) return { t: 'cards', ...base, rules: s.rules, host: s.host === uid, view: s.cards ? tView(s.cards, you) : null, left: s.due && (s.rated || (s.cards?.phase as any) === 'round') ? Math.max(0, s.due - now) : 0, idle: this.idle(you), ack: s.ack?.[you] ?? 0, ready: s.ready ?? [], places: s.cards && s.status === 'over' ? tPlaces(s.cards) : null };
    const c: [number, number] = [...s.clock], tick = s.status === 'play' && !!s.tc && s.moves.length >= 2; if (tick) { const t = this.turnSeat(); c[t] = Math.max(0, c[t] - (now - s.last)); }
    return { t: 'board', ...base, rules: s.rules as Rules, start: s.start, tc: s.tc, moves: s.moves, clock: c, now, ticking: tick, result: s.result, draw: s.draw, back: s.back, gone: s.gone.map((g, k) => (g && !this.online(s.seats[k]?.uid ?? null) ? Math.max(1, now - g) : 0)), drawIn: [0, 1].map((k) => Math.max(0, (s.drawAt?.[k] ?? -99) + 10 - s.moves.length)) };
  }
  cast() { for (const w of this.ctx.getWebSockets()) this.sendTo(w); }
  sendTo(w: WebSocket) { const a = w.deserializeAttachment() as any; if (a && w.readyState === 1) try { w.send(JSON.stringify(this.msg(a.uid))); } catch {} }
  async webSocketClose(ws: WebSocket) { try { ws.close(); } catch {} await this.left(ws); }
  async webSocketError(ws: WebSocket) { await this.left(ws); }
  async left(ws: WebSocket) { const a = ws.deserializeAttachment() as any; if (!this.s || !a) return; const i = this.seatOf(a.uid); if (i < 0) return; if (!this.ctx.getWebSockets(a.uid).some((w) => w !== ws && w.readyState === 1)) { this.s.gone[i] = Date.now(); if (this.s.status === 'over' && this.s.again.some(Boolean)) await this.again(-1); if (this.s.cards && this.s.status === 'play' && this.s.due) { if (this.s.rated && tWait(this.s.cards).includes(i)) this.s.due = Math.min(this.s.due, Date.now() + OFF); else if ((this.s.cards.phase as any) === 'round') await this.allReady(); } const e = this.emptyAt(); if (e && Date.now() >= e) return this.clear(); await this.save(); this.cast(); } }
  async webSocketMessage(ws: WebSocket, m: string | ArrayBuffer): Promise<void> {
    const s = this.s; if (!s || typeof m !== 'string' || m.length > 1000) return; const a = ws.deserializeAttachment() as any, now = Date.now(); if (now - (a.w ?? 0) > 3000) { a.w = now; a.n = 0; } if ((a.n = (a.n ?? 0) + 1) > 40) return ws.close(1008, 'flood'); ws.serializeAttachment(a);
    let d: any; try { d = JSON.parse(m); } catch { return; } if (!d || typeof d !== 'object') return; const i = this.seatOf(a.uid), uid = a.uid as string;
    if (d.t === 'sit' && s.status === 'wait' && i < 0) { const k = s.seats.findIndex((x) => !x); if (k < 0) return; const seat = await hub(this.env).seat(uid, catOf(s.rules)); if (s.seats[k] || this.seatOf(uid) >= 0) return this.webSocketMessage(ws, m); s.seats[k] = seat; if (s.seats.every(Boolean)) { await this.begin(); for (const x of s.seats) if (x?.uid && x.uid !== uid && !this.here(x.uid)) this.ctx.waitUntil(hub(this.env).ping(x.uid, `${seat.name} уже за столиком. Партия началась.`, s.id)); } this.cast(); return this.save(); }
    if (d.t === 'away') { a.away = !!d.v; ws.serializeAttachment(a); if (!d.v && i >= 0 && s.pinged) s.pinged[i] = false; return; }
    if (i < 0) return;
    if (d.t === 'react') { if (now - (a.r ?? 0) < 900) return; a.r = now; ws.serializeAttachment(a); const x = REACTS.includes(d.x) || PHRASES.includes(d.x) ? d.x : null; if (x) for (const w of this.ctx.getWebSockets()) try { w.send(JSON.stringify({ t: 'react', seat: i, x })); } catch {} return; }
    if (d.t === 'leave' && s.status === 'wait') { if (s.host === uid) { for (const w of this.ctx.getWebSockets()) { try { w.send(JSON.stringify({ t: 'nogame' })); w.close(4004, 'gone'); } catch {} } await hub(this.env).dropActive(s.id).catch(() => {}); await this.ctx.storage.deleteAll(); this.s = null; return; } s.seats[i] = null; this.cast(); return this.save(); }
    if (d.t === 'again' && s.status === 'over') return this.again(i);
    if (isCards(s.rules)) return this.cardMsg(i, uid, d); if (s.status !== 'play') return; const side = i ? -1 : 1, g = this.game;
    if (d.t === 'move') {
      if (typeof d.id !== 'string') return;
      if (this.turnSeat() !== i || d.n !== s.moves.length) return this.sendTo(ws); const used = now - s.last;
      if (s.tc && s.moves.length >= 2) { if (s.clock[i] - used <= 0) return this.alarm(); s.clock[i] -= used; }
      if (!g.move(String(d.id))) { if (s.tc && s.moves.length >= 2) s.clock[i] += used; return this.sendTo(ws); }
      if (s.tc && s.moves.length >= 2) s.clock[i] += s.tc[1] * 1000; s.moves.push(String(d.id)); s.last = now; s.back = -1; if (s.draw !== i) s.draw = -1; const r = g.result(); if (r) await this.end(r.winner as any, r.reason);
      else if (!s.tc) { const o = s.seats[1 - i]?.uid; if (o && !this.here(o)) this.ctx.waitUntil(hub(this.env).ping(o, `Ваш ход: ${s.seats[i]!.name} уже ждёт.`, s.id)); }
    } else if (d.t === 'resign') { if (s.moves.length < 2) await this.end(0, 'aborted'); else await this.end(-side as any, 'resign'); }
    else if (d.t === 'draw') { if (s.draw === 1 - i) await this.end(0, 'agreed'); else { const da = (s.drawAt ??= [-99, -99]); if (s.moves.length - da[i] < 10) return this.sendTo(ws); da[i] = s.moves.length; s.draw = i; } }
    else if (d.t === 'nodraw') s.draw = -1;
    else if (d.t === 'back' && !s.rated && s.moves.length) { if (s.back === 1 - i) { const n = g.turn === (s.back ? -1 : 1) ? 2 : 1; for (let k = 0; k < n && s.moves.length; k++) { g.undo(); s.moves.pop(); } s.last = now; s.back = -1; s.backAt = [-1, -1]; } else { const ba = (s.backAt ??= [-1, -1]); if (ba[i] === s.moves.length) return; ba[i] = s.moves.length; s.back = i; } }
    else if (d.t === 'noback') s.back = -1;
    else if (d.t === 'claim') { const o = 1 - i; if (s.tc && s.moves.length >= 2 && s.gone[o] && now - s.gone[o] >= 60000 && !this.online(s.seats[o]!.uid)) await this.end(side as any, 'left'); }
    else return; this.cast(); await this.save();
  }
  making = false;
  async again(i: number) {
    const s = this.s!; if (s.next || this.making) return; if (i >= 0) { const o = s.seats.filter((x, k) => k !== i && x?.uid && !s.again[k] && !this.here(x.uid)); if (!s.rated && !s.again[i]) for (const x of o) this.ctx.waitUntil(hub(this.env).ping(x!.uid!, `${s.seats[i]!.name} зовёт на реванш.`, s.id)); s.again[i] = true; } const live = s.seats.map((x, k) => (x?.uid && this.online(x.uid) && !(i < 0 && s.gone[k]) ? k : -1)).filter((k) => k >= 0);
    const need = isCards(s.rules) ? live : [0, 1]; if (need.length && need.every((k) => s.again[k]) && (need.length > 1 || s.seats.some((x) => x?.bot))) {
      this.making = true; try { const id = newId(), cat = catOf(s.rules); const seats = await Promise.all(s.seats.map((x, k) => (x?.uid ? (need.includes(k) ? hub(this.env).seat(x.uid, cat) : null) : x))); const full = seats.map((x, k) => x ?? (isCards(s.rules) && s.rated ? this.mkBot(k) : null)), host = need.some((k) => s.seats[k]!.uid === s.host) ? s.host : s.seats[need[0]]!.uid!;
      if (!isCards(s.rules)) full.reverse(); await room(this.env, id).open({ id, rules: s.rules, tc: s.tc, rated: s.rated, count: s.count, seats: full, host, start: Math.floor(Math.random() * 960) }); s.next = id; if (!s.rated) for (let k = 0; k < s.seats.length; k++) { const x = s.seats[k]!; if (x.uid && k !== i && !this.here(x.uid)) this.ctx.waitUntil(hub(this.env).ping(x.uid, need.includes(k) ? 'Реванш начался, вас ждут.' : 'Друзья раздают ещё раз. Ваше место свободно.', id)); } } catch (e) { console.error('again', e); s.again = s.again.map(() => false); } finally { this.making = false; } }
    this.cast(); await this.save();
  }
  // ── карты ──
  mkBot(k: number): Seat { const s = this.s!, used = s.seats.map((x) => x?.bot); let l = BOTS.filter((b) => b.id > 1 && !used.includes(b.id)); const b = l[Math.floor(Math.random() * l.length)] ?? BOTS[k]; return { uid: null, name: b.name, photo: '', flag: '', r: 0, bot: b.id }; }
  skill(i: number) { const b = this.s!.seats[i]?.bot ?? 3; return b <= 1 ? 0 : b <= 4 ? 1 : 2; }
  timer() {
    const s = this.s!, c = s.cards!, now = Date.now(), set = c.phase === 'set', keep = set && s.turnAt && s.due > now ? s.due : 0; s.due = 0; s.botAt = 0; if (tOver(c)) return; if (c.phase === ('round' as any)) { s.ready = s.seats.map(() => false); s.due = now + ROUND; return; }
    const w = tWait(c); if (w.some((i) => s.seats[i]?.bot || s.seats[i]?.auto)) s.botAt = now + 1000 + Math.random() * 800 + (c.kind === 'durak' && !s.seats[c.att]?.bot && laying(c) ? 3200 : 0); const hm = w.filter((i) => !s.seats[i]?.bot); if (hm.length) s.due = keep || now + (!s.rated ? 864e5 : hm.some((i) => this.online(s.seats[i]?.uid ?? null) || !s.gone[i]) ? (set ? SET : TURN) : OFF);
    s.turnAt = now; if (!s.rated) for (const i of hm) { const x = s.seats[i]!; if (x.uid && !x.auto && !s.pinged?.[i] && !this.here(x.uid)) { (s.pinged ??= [])[i] = true; this.note('call', { seat: i }); this.ctx.waitUntil(hub(this.env).ping(x.uid, set ? 'Расставьте корабли: соперник ждёт.' : c.kind === 'sea' ? 'Ваш выстрел: соперник ждёт.' : 'Ваш ход: карты ждут вас.', s.id)); } }
  }
  async after() { const s = this.s!; if (tOver(s.cards!)) { s.status = 'over'; s.at = Date.now(); s.due = s.botAt = 0; await this.report(); } else this.timer(); }
  async cardTick(now: number) {
    const s = this.s!, c = s.cards!; if (c.phase === ('round' as any)) { if (now >= s.due) { tDo(c, 0, { t: 'next' }); await this.after(); } return; } const w = tWait(c);
    if (s.botAt && now >= s.botAt) { const i = w.find((k) => s.seats[k]?.bot || s.seats[k]?.auto); if (i !== undefined) { const a = tBot(c, i, this.skill(i)) ?? tActs(c, i)[0]; if (a) tDo(c, i, a); await this.after(); return; } s.botAt = 0; }
    if (s.due && now >= s.due) { for (const i of w) if (!s.seats[i]?.bot) { const l = tActs(c, i), a = l.find((x) => x.t === 'done') ?? l.find((x) => x.t === 'take') ?? tBot(c, i, 1); if (++s.miss[i] >= 2 || !this.online(s.seats[i]!.uid)) { s.seats[i]!.auto = true; this.note('auto'); } if (a) tDo(c, i, a); if (c.kind !== 'sea') break; } await this.after(); }
  }
  /** за дружеским столом бот сам никого не подменяет: кого ждём и сколько уже */
  idle(you: number) { const s = this.s!; if (s.rated || !s.cards || s.status !== 'play' || (s.cards.phase as any) === 'round') return null; const i = tWait(s.cards).find((k) => k !== you && s.seats[k]?.uid && !s.seats[k]!.auto); return i === undefined ? null : { i, ms: Date.now() - (s.turnAt ?? s.at) }; }
  /** следующий кон, когда готовы все, кто за столом и ещё играет */
  async allReady() { const s = this.s!, c = s.cards!; const need = s.seats.map((x, k) => (x?.uid && !x.auto && this.online(x.uid) && !(c as any).dead?.includes(k) ? k : -1)).filter((k) => k >= 0); if (!need.every((k) => s.ready?.[k])) return false; tDo(c, 0, { t: 'next' }); await this.after(); return true; }
  async cardMsg(i: number, uid: string, d: any) {
    const s = this.s!; if (d.t === 'here' && s.status === 'play' && s.cards) { if (s.seats[i]!.auto) this.back(i); this.cast(); return this.save(); } if (d.t === 'bot' && s.cards) { const z = this.idle(i); if (z && z.ms >= 60000) { s.seats[z.i]!.auto = true; this.note('bot'); this.timer(); } this.cast(); return this.save(); } if (d.t === 'out' && !s.rated && s.status === 'play') { (s.out ??= [])[i] = true; return this.save(); } if (d.t === 'auto' && s.rated && s.status === 'play' && s.cards) { s.seats[i]!.auto = true; if ((s.cards.phase as any) === 'round') await this.allReady(); else this.timer(); this.cast(); return this.save(); } if (d.t === 'bots' && s.status === 'wait' && s.host === uid) { s.seats.forEach((x, k) => { if (!x) s.seats[k] = this.mkBot(k); }); await this.begin(); for (const x of s.seats) if (x?.uid && x.uid !== uid && !this.here(x.uid)) this.ctx.waitUntil(hub(this.env).ping(x.uid, 'Партия началась, вас ждут за столом.', s.id)); this.cast(); return this.save(); }
    if (d.t !== 'act' || s.status !== 'play' || !s.cards || !d.a) return; /* тот же ход, присланный ещё раз после обрыва */ if (Number.isInteger(d.k)) { if (s.ack?.[i] === d.k) return this.cast(); (s.ack ??= s.seats.map(() => 0))[i] = d.k; } const x = d.a, a: any = { t: String(x.t) }; for (const k of ['c', 'i', 's']) if (Number.isInteger(x[k])) a[k] = x[k]; if (Array.isArray(x.f) && x.f.length === 10) a.f = x.f;
    if ((s.cards.phase as any) === 'round') { if (a.t !== 'next') return; (s.ready ??= [])[i] = true; await this.allReady(); this.cast(); return this.save(); }
    if (!tDo(s.cards, i, a)) return this.cast(); s.seats[i]!.auto = false; s.miss[i] = 0; await this.after(); this.cast(); await this.save();
  }
}
