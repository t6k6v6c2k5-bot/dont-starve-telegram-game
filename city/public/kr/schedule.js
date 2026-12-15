// Mini KR: the daily life of a player character, as a PURE function of (player, places near home, time).
// Shared by the client (kr/routine.js draws it) and the worker (cron: who met whom), so every viewer and
// the server agree on where a player is: no DOM, no map data, no Math.random here.
//
// A day in Kyiv local time is cut into 30-minute slots. Each slot has one activity:
//   home · stroll (in front of the entrance, with the dog if they have one) · atb · shop · kiosk · bench ·
//   bus_out (walk to a stop, wait, leave) · away (in town / at work) · bus_in (get off at the stop, walk home)
// Trips have a presence window [a0, a1] at the destination; the walk there ends at a0 and the walk home starts
// at a1 (the client derives the walk times from the real path length).
export const SLOT = 30 * 60e3;
const MIN = 60e3;

export function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mix(a, b) { let h = (a ^ Math.imul((b >>> 0) + 0x9e3779b9, 0x85ebca6b)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
const u01 = (...k) => { let h = 0x1234567; for (const x of k) h = mix(h, typeof x === 'number' ? x | 0 : hashStr(x)); return h / 4294967296; };

// Kyiv UTC offset (minutes) at a moment; Intl is slow, so it is cached per hour (DST changes on the hour)
const offCache = new Map();
let kyivFormatter;
export function kyivOffset(ms) {
  const hk = Math.floor(ms / 3600e3);
  let o = offCache.get(hk);
  if (o === undefined) {
    if (!kyivFormatter) kyivFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    const p = {}; for (const x of kyivFormatter.formatToParts(new Date(hk * 3600e3))) p[x.type] = +x.value;
    o = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - hk * 3600e3) / MIN);
    if (offCache.size > 200) offCache.clear();
    offCache.set(hk, o);
  }
  return o;
}
// -> { day (days since epoch, local), min (minute of the local day), dow (0 Sun..6 Sat), slot (0..47), t0 (UTC ms of the slot start) }
export function kyivTime(ms) {
  const off = kyivOffset(ms) * MIN, loc = ms + off, day = Math.floor(loc / 864e5), m = (loc - day * 864e5) / MIN, slot = Math.floor(m / 30);
  return { day, min: m, dow: ((day + 4) % 7 + 7) % 7, slot, t0: day * 864e5 + slot * SLOT - off };
}

// places near home: [{ id: 'atb:28_46:15' | 'shop:…' | 'kiosk:x_y' | 'stop:x_y' | 'bench:x_y', n: label }]
export const POI_RE = /^(atb|shop|kiosk|stop|tram|bench):[0-9_:]{3,30}$/;
export const kindOf = id => id.slice(0, id.indexOf(':'));
export function byKind(pois) {
  const o = { atb: [], shop: [], kiosk: [], stop: [], bench: [] };
  for (const p of pois || []) { if (typeof p?.id !== 'string' || !POI_RE.test(p.id)) continue; const k = kindOf(p.id); (o[k === 'tram' ? 'stop' : k] || []).push(p); }
  return o;
}

// one player's day: when they get up and go to bed, whether they commute, whether they have a dog
const planCache = new Map();
export function dayPlan(pid, day, dow) {
  const key = pid + '|' + day + '|' + dow; let p = planCache.get(key);
  if (p) return p;
  const r = (...k) => u01(pid, day, ...k), weekday = dow >= 1 && dow <= 5;
  const wake = 6.5 + r('w') * 3 + (weekday ? 0 : 1), sleep = 22.5 + r('s') * 2; // hours; sleep may run past midnight
  p = { wake: Math.floor(wake * 2), sleep: Math.floor(sleep * 2), dog: u01(pid, 'dog') < 0.25, out: -1, back: -1 };
  if (r('c') < (weekday ? 0.45 : 0.12)) { p.out = Math.max(p.wake + 1, 14 + Math.floor(r('o') * 4)); p.back = 34 + Math.floor(r('b') * 5); } // to work / school and back
  else if (r('t') < 0.3) { p.out = 21 + Math.floor(r('o') * 6); p.back = p.out + 4 + Math.floor(r('b') * 5); } // into town on errands
  if (planCache.size > 4000) planCache.clear();
  planCache.set(key, p);
  return p;
}

const W = { // activity weights by part of the day (slots awake and at home base)
  morning: { home: 45, stroll: 10, kiosk: 14, atb: 10, shop: 4, bench: 0 },
  day: { home: 38, stroll: 15, kiosk: 7, atb: 15, shop: 9, bench: 10 },
  evening: { home: 40, stroll: 14, kiosk: 8, atb: 28, shop: 10, bench: 0 },
  late: { home: 82, stroll: 12, kiosk: 6, atb: 0, shop: 0, bench: 0 },
};
const pickW = (w, u) => { let tot = 0; for (const k in w) tot += w[k]; let x = u * tot; for (const k in w) { x -= w[k]; if (x < 0) return k; } return 'home'; };
const inRange = (s, a, b) => a <= b ? s >= a && s < b : s >= a || s < b; // slots, b may wrap past midnight (48 + …)

// what player pid is doing at UTC time ms -> { kind, dest, t0, t1, a0, a1, slot, day, dog, seed }
// dest: a poi { id, n } (or { id: 'bld:'+homeId } for a stroll); a0/a1: UTC ms at the destination
// Hook for other modules (needs / hangouts): bias(pid, activity, poisByKind) may return a replacement activity
// ({ ...activity, kind, dest, a0, a1 }) or null to keep it. Client-side only: the server's encounter check uses
// the plain schedule, so a bias should keep to the same slot and to places in the player's list.
export const hooks = { bias: null };
export function schedule(pid, pois, ms, homeId = '') {
  const o = schedule0(String(pid).toLowerCase(), pois, ms, homeId);
  if (hooks.bias) { try { const b = hooks.bias(String(pid).toLowerCase(), o, byKind(pois)); if (b) return b; } catch (e) { /* a broken hook never stops the city */ } }
  return o;
}
export function scheduleBase(pid, pois, ms, homeId = '') { return schedule0(String(pid).toLowerCase(), pois, ms, homeId); }
function schedule0(pid, pois, ms, homeId) {
  const T = kyivTime(ms), P = dayPlan(pid, T.day, T.dow), s = T.slot, by = byKind(pois);
  const r = (...k) => u01(pid, T.day, s, ...k);
  const o = { kind: 'home', dest: null, t0: T.t0, t1: T.t0 + SLOT, a0: 0, a1: 0, slot: s, day: T.day, dog: P.dog, seed: mix(hashStr(pid), T.day * 48 + s) };
  const at = (k, m0, m1) => { o.a0 = T.t0 + m0 * MIN; o.a1 = T.t0 + m1 * MIN; o.kind = k; return o; };
  const pickP = (list, k) => list.length ? list[Math.floor(r(k) * Math.min(list.length, 2))] : null; // the nearest, now and then the second nearest
  const sleep = P.sleep % 48;
  // night: in bed
  if (!inRange(s, P.wake, P.sleep > 47 ? sleep : P.sleep)) return o;
  if (P.out >= 0) { // the trip out by bus and back
    if (s === P.out && by.stop.length) { o.dest = pickP(by.stop, 'st'); const a0 = 8 + r('a') * 4; return at('bus_out', a0, a0 + 2 + r('w') * 5); }
    if (s > P.out && s < P.back && by.stop.length) { o.kind = 'away'; return o; }
    if (s === P.back && by.stop.length) { o.dest = pickP(by.stop, 'st'); const a0 = 3 + r('a') * 5; return at('bus_in', a0, a0 + 0.6); }
  }
  if (P.dog && (s === P.wake || s === (P.sleep + 47) % 48)) { o.dest = { id: 'bld:' + homeId, n: 'двор' }; return at('stroll', 4 + r('a') * 4, 18 + r('b') * 8); } // the morning dog walk
  const h = s / 2, part = h < 10 ? 'morning' : h < 17 ? 'day' : h < 21 ? 'evening' : 'late';
  let k = pickW(W[part], r('k'));
  if (k === 'stroll') { o.dest = { id: 'bld:' + homeId, n: 'двор' }; return at('stroll', 2 + r('a') * 5, 15 + r('b') * 12); }
  if (k === 'atb' && !by.atb.length) k = by.shop.length ? 'shop' : 'home';
  if (k === 'shop' && !by.shop.length) k = by.atb.length ? 'atb' : 'home';
  if (k === 'kiosk' && !by.kiosk.length) k = by.shop.length ? 'shop' : 'home';
  if (k === 'bench' && !by.bench.length) k = 'home';
  if (k === 'home') return o;
  o.dest = pickP(by[k], 'd');
  const a0 = 8 + r('a') * 3;
  const stay = k === 'atb' ? 6 + r('s') * 5 : k === 'shop' ? 4 + r('s') * 5 : k === 'kiosk' ? 1.5 + r('s') * 1.5 : 6 + r('s') * 6;
  return at(k, a0, a0 + stay);
}

// presence windows of a player between two moments (for the server's encounter check)
export function presence(pid, pois, homeId, fromMs, toMs) {
  const out = [];
  if (!(fromMs < toMs)) return out;
  for (let t = Math.floor(fromMs / SLOT) * SLOT; t < toMs; t += SLOT) {
    const a = schedule0(String(pid).toLowerCase(), pois, t + 1, homeId);
    if (a.dest && a.a1 > fromMs && a.a0 <= toMs) out.push({ dest: a.dest, a0: a.a0, a1: a.a1, kind: a.kind, day: a.day, slot: a.slot });
  }
  return out;
}
// did these two players (met at the same place in this slot) greet each other? null or the kind of greeting.
// Same answer on the server (which records it) and on the clients (which play it when it is in view).
export const MEET_KINDS = ['meet_wave', 'meet_wave', 'meet_snowball', 'meet_coffee'];
export function meetKind(nameA, nameB, day, slot) {
  const [a, b] = [String(nameA).toLowerCase(), String(nameB).toLowerCase()].sort();
  const u = u01(a, b, day, slot, 'meet');
  return u < 0.5 ? MEET_KINDS[Math.floor(u / 0.5 * MEET_KINDS.length)] : null;
}
// where they met, for the message: "у АТБ, пр. Металургів", "на остановке …", "во дворе"
export function meetWhere(dest) {
  const id = dest && dest.id || '', n = String(dest && dest.n || '');
  const k = kindOf(id);
  if (k === 'bld') return 'во дворе';
  if (k === 'atb') return 'у ' + (n || 'АТБ');
  if (k === 'shop') return 'у магазина' + (n ? ' «' + n + '»' : '');
  if (k === 'kiosk') return 'у киоска';
  if (k === 'stop' || k === 'tram') return 'на остановке' + (n ? ' ' + n.replace(/^ост\.\s*/, '') : '');
  if (k === 'bench') return 'на лавочке во дворе';
  return 'по соседству';
}
