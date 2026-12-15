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

// Cache one local day per resident. Only plan construction draws random errands.
const planCache = new Map(), current = new WeakMap();
export function dayPlan(pid, day, dow) {
  let p = planCache.get(pid);
  if (p && p.day === day && p.dow === dow) return p;
  const r = (...k) => u01(pid, day, ...k), weekday = dow >= 1 && dow <= 5;
  const roll = u01(pid, 'arch'), arch = roll < .25 ? 'retired' : roll < .5 ? 'shift' : 'office';
  const wake = Math.floor(13 + r('w') * 6) + (weekday ? 0 : 2);
  const sleep = Math.min(48, Math.floor(45 + r('s') * 4));
  const slots = Array(48).fill('home');
  p = { day, dow, hash: hashStr(pid), arch, wake, sleep, dog: u01(pid, 'dog') < .25, out: -1, back: -1, slots };
  if (arch === 'office' && r('c') < (weekday ? .45 : .12)) {
    p.out = Math.max(wake + 1, 14 + Math.floor(r('o') * 4));
    p.back = 34 + Math.floor(r('b') * 5);
  }
  if (arch === 'shift') {
    const shift = (p.hash + Math.floor((day + 3) / 7)) % 3; // Monday-based week
    if (weekday) {
      p.out = 12 + 16 * shift;
      p.back = p.out + 16;
      p.wake = [10, 15, 28][shift];
      p.sleep = [42, 48, 14][shift];
      if (shift === 2 && dow === 1) { p.wake = 18; p.sleep = 48; }
    }
    // Tuesday through Saturday start with the previous night's shift.
    if (shift === 2 && dow >= 2) {
      slots.fill('away', 0, 12);
      slots[12] = 'bus_in';
      p.wake = 28; p.sleep = 14;
    }
  }
  if (p.out >= 0) {
    slots[p.out] = 'bus_out';
    slots.fill('away', p.out + 1, p.back);
    if (p.back < 48) slots[p.back] = 'bus_in';
  }

  // Short visits fit one slot. A local round trip takes two (out and back).
  const free = [];
  for (let s = p.wake; s < (p.sleep < p.wake ? 48 : p.sleep); s++)
    if (slots[s] === 'home') free.push(s);
  const count = 2 + Math.floor(r('count') * 4);
  const remaining = { atb: 1, snack: 1, bench: 2, stroll: 2, bus: 1 };
  const weights = { atb: 5, snack: 4, bench: arch === 'retired' ? 6 : 2, stroll: 4, bus: p.out < 0 && slots[12] !== 'bus_in' ? 1 : 0 };
  for (let i = 0; i < count; i++) {
    const benches = free.filter(s => s >= 20 && s < 36);
    const rides = free.filter(s => s >= 20 && s < 38 && free.includes(s + 1));
    if (!benches.length) weights.bench = 0;
    if (!rides.length) weights.bus = 0;
    let x = r('kind', i) * (weights.atb + weights.snack + weights.bench + weights.stroll + weights.bus);
    let k = 'stroll';
    if (!(p.dog && i < 2)) {
      for (const key in weights) if ((x -= weights[key]) < 0) { k = key; break; }
    }
    const choices = k === 'bench' ? benches : k === 'bus' ? rides : free;
    if (!choices.length || !weights[k]) break;
    const s = p.dog && i < 2 ? free[i ? free.length - 1 : 0] : choices[Math.floor(r('slot', i) * choices.length)];
    free.splice(free.indexOf(s), 1);
    if (k === 'bus') {
      slots[s] = 'bus_out'; slots[s + 1] = 'bus_in';
      free.splice(free.indexOf(s + 1), 1);
    } else slots[s] = k === 'snack' ? (r('shop') < .5 ? 'shop' : 'kiosk') : k;
    if (!--remaining[k]) weights[k] = 0;
  }
  if (planCache.size > 4000) planCache.clear();
  planCache.set(pid, p);
  return p;
}

// what player pid is doing at UTC time ms -> { kind, dest, t0, t1, a0, a1, slot, day, dog, seed }
// dest: a poi { id, n } (or { id: 'bld:'+homeId } for a stroll); a0/a1: UTC ms at the destination
// Hook for other modules (needs / hangouts): bias(pid, activity, poisByKind) may return a replacement activity
// ({ ...activity, kind, dest, a0, a1 }) or null to keep it. Client-side only: the server's encounter check uses
// the plain schedule, so a bias should keep to the same slot and to places in the player's list.
export const hooks = { bias: null };
// Optional wx.rain is mm/h (4 is full intensity in weather.js) or a heavy-rain flag.
export function schedule(pid, pois, ms, homeId = '', wx) {
  const o = schedule0(String(pid).toLowerCase(), pois, ms, homeId, wx);
  if (hooks.bias) { try { const b = hooks.bias(String(pid).toLowerCase(), { ...o }, byKind(pois)); if (b) return b; } catch (e) { /* a broken hook never stops the city */ } }
  return o;
}
export function scheduleBase(pid, pois, ms, homeId = '') { return schedule0(String(pid).toLowerCase(), pois, ms, homeId); }
// Scan only the requested kind; POI lists can change while a day is cached.
function destination(pois, kind, second) {
  let first = null;
  if (pois) for (const p of pois) {
    if (typeof p?.id !== 'string' || !POI_RE.test(p.id)) continue;
    if (!p.id.startsWith(kind) && !(kind === 'stop' && p.id.startsWith('tram:'))) continue;
    if (!second || first) return p;
    first = p;
  }
  return first;
}

function schedule0(pid, pois, ms, homeId, wx) {
  const loc = ms + kyivOffset(ms) * MIN, day = Math.floor(loc / 864e5);
  const P = dayPlan(pid, day, ((day + 4) % 7 + 7) % 7), s = Math.floor((loc - day * 864e5) / SLOT);
  const t0 = Math.floor(ms / SLOT) * SLOT;
  let k = P.slots[s], dest = null;
  if ((k === 'bench' || k === 'stroll') && (wx?.t <= -12 || wx?.rain === true || wx?.rain >= 4)) k = 'home';
  if (k !== 'home' && k !== 'stroll') {
    const bus = k === 'bus_in' || k === 'bus_out' || k === 'away';
    dest = destination(pois, bus ? 'stop' : k, !!(P.hash & 1));
    if (!dest && (k === 'shop' || k === 'kiosk')) {
      k = k === 'shop' ? 'kiosk' : 'shop';
      dest = destination(pois, k, false);
    }
    if (!dest) k = 'home';
    if (k === 'away') dest = null;
  }
  // Reuse the current result across frames. Weather never edits the plan.
  const last = current.get(P);
  if (last && last.activity.t0 === t0 && last.activity.kind === k &&
      (k === 'stroll' ? last.homeId === homeId : last.activity.dest === dest)) return last.activity;
  const o = { kind: k, dest, t0, t1: t0 + SLOT, a0: 0, a1: 0, slot: s, day, dog: P.dog, seed: mix(P.hash, day * 48 + s) };
  current.set(P, { activity: o, homeId });
  if (k === 'home' || k === 'away') return o;
  const a = u01(pid, day, s, 'a'), b = u01(pid, day, s, 'b');
  let arrival = 8 + a * 3, stay;
  if (k === 'stroll') {
    o.dest = { id: 'bld:' + homeId, n: 'двор' };
    arrival = 2 + a * 5; stay = 15 + b * 12 - arrival;
  } else if (k === 'bus_out') { arrival = 8 + a * 4; stay = 2 + b * 5; }
  else if (k === 'bus_in') { arrival = 3 + a * 5; stay = .6; }
  else stay = k === 'atb' ? 6 + b * 5 : k === 'shop' ? 4 + b * 5 : k === 'kiosk' ? 1.5 + b * 1.5 : 6 + b * 6;
  o.a0 = t0 + arrival * MIN;
  o.a1 = o.a0 + stay * MIN;
  return o;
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
