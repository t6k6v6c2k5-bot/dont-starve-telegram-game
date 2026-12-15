// Mini KR: light Sims-style needs of a player character — Сытость, Энергия, Общение, Веселье (0..100).
// A PURE function of (player, time, social events), shared by the worker (which computes them for everyone
// and serves them) and the client (which only draws what the worker sent), so every viewer sees the same mood.
// The day itself comes from schedule.js: sleeping restores energy, meals and trips to the shop restore
// fullness, strolls and benches give a little fun; chats, greetings and hangouts restore company and fun.
import { dayPlan, kyivTime, scheduleBase, SLOT } from './schedule.js';

export const NEEDS = ['food', 'energy', 'social', 'fun'];
export const NEED_LABEL = { food: 'Сытость', energy: 'Энергия', social: 'Общение', fun: 'Веселье' };
export const NEED_ICON = { food: '🍔', energy: '⚡', social: '💬', fun: '🎈' };
const HOURS = 24; // how far back the simulation starts (from a neutral 60 everywhere)
const AWAKE = { food: -2.6, energy: -2.2, social: -0.7, fun: -1.1 }; // per 30-minute slot awake
const ASLEEP = { food: -0.6, energy: 11, social: -0.2, fun: 0 };
// social events, per occurrence (capped per slot so spamming the chat does not feed anyone)
export const EVENT_GAIN = {
  chat: { social: 2.5 }, dm: { social: 4 }, poke: { social: 3, fun: 1 }, meet: { social: 6, fun: 2 },
  coffee: { social: 30, fun: 14, food: 6, energy: 6 }, drink: { social: 30, fun: 22, energy: -4 }, walk: { social: 24, fun: 20, energy: -6 },
  // Home activities have their own rolling limits. Keep coffee separate from a hangout.
  home_sleep: { energy: 45 }, home_nap: { energy: 15 }, home_shower: { fun: 4, energy: 4 }, home_bath: { fun: 8, energy: 6 },
  home_coffee: { energy: 10, food: 3 }, home_tea: { energy: 5, food: 2 }, home_cook: { food: 30, fun: 3 }, home_eat: { food: 12 },
  home_tv: { fun: 10, energy: -1 }, home_read: { fun: 7 }, home_game: { fun: 12 }, home_sport: { energy: -8, fun: 6 },
  home_guests: { social: 20, fun: 10 },
  shop: { food: 25, fun: 3 },
  outing: { fun: 7 }, // out on my own: a new place reached on foot (kr/cards.js)
};
const SLOT_CAP = { social: 12, fun: 8, food: 0, energy: 0 }; // the most small events can add in one slot
const clamp = v => Math.max(0, Math.min(100, v));
const inRange = (s, a, b) => a <= b ? s >= a && s < b : s >= a || s < b;

// is the player asleep in this slot (mirrors schedule.js: outside [wake, sleep) is the night)
export function asleepAt(pid, ms) {
  const T = kyivTime(ms), P = dayPlan(String(pid).toLowerCase(), T.day, T.dow);
  return !inRange(T.slot, P.wake, P.sleep > 47 ? P.sleep % 48 : P.sleep);
}
// three meals a day at moments that differ per player and per day (eaten wherever they are)
function mealSlots(pid, day, P) {
  const h = (k) => { let x = 0; const s = pid + '|' + day + '|' + k; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; };
  if (P.sleep < P.wake) return [P.wake + 1, 41, 5]; // night shift, including the meal after midnight
  return [P.wake + 1, 25 + (h('l') % 4), 37 + (h('d') % 4)];
}

// events: [{ t: ms, k: 'chat'|'dm'|'poke'|'meet'|'coffee'|'drink'|'walk'|'shop'|'outing'|'home_*', n?: count }] (any order)
// pois: the places near home that schedule.js uses (optional: without them there are no shop trips)
// -> { food, energy, social, fun } rounded to integers
export function needsAt(pid, ms, events = [], pois = [], homeId = '') {
  pid = String(pid).toLowerCase();
  const v = { food: 60, energy: 60, social: 60, fun: 60 };
  const start = Math.floor((ms - HOURS * 3600e3) / SLOT) * SLOT;
  const bySlot = new Map();
  for (const e of events || []) {
    if (!e || !(e.t >= start) || e.t > ms) continue;
    const s = Math.floor(e.t / SLOT) * SLOT;
    let list = bySlot.get(s); if (!list) bySlot.set(s, list = []);
    list.push(e);
  }
  let meals = null, mealDay = -1;
  for (let t = start; t <= ms; t += SLOT) {
    const T = kyivTime(t + 1), P = dayPlan(pid, T.day, T.dow);
    const sleep = !inRange(T.slot, P.wake, P.sleep > 47 ? P.sleep % 48 : P.sleep);
    const f = Math.min(1, (ms - t) / SLOT); // the current slot counts only as far as it has gone
    const base = sleep ? ASLEEP : AWAKE;
    for (const k of NEEDS) v[k] += base[k] * f;
    if (!sleep) {
      if (mealDay !== T.day) { meals = mealSlots(pid, T.day, P); mealDay = T.day; }
      if (meals.includes(T.slot) && f >= 0.5) v.food += 27;
      if (f >= 0.5) {
        const a = scheduleBase(pid, pois, t + 1, homeId);
        if (a.kind === 'atb' || a.kind === 'shop') v.food += 2.5;
        else if (a.kind === 'kiosk') v.food += 1.5;
        else if (a.kind === 'stroll') { v.fun += 7; v.energy -= 1; }
        else if (a.kind === 'bench') { v.fun += 5; v.social += 3; }
        else if (a.kind === 'away') { v.social += 2; v.energy -= 0.8; }
      }
    }
    const list = bySlot.get(t);
    if (list) {
      const small = { social: 0, fun: 0 };
      for (const e of list) {
        const g = EVENT_GAIN[e.k]; if (!g) continue;
        const n = Math.max(1, Math.min(20, e.n | 0 || 1));
        for (const k in g) {
          if (e.k.startsWith('home_') || e.k === 'shop' || e.k === 'coffee' || e.k === 'drink' || e.k === 'walk') v[k] += g[k];
          else small[k] = (small[k] || 0) + g[k] * n;
        }
      }
      for (const k in small) v[k] += Math.min(SLOT_CAP[k] || 0, small[k]);
    }
    for (const k of NEEDS) v[k] = clamp(v[k]);
  }
  for (const k of NEEDS) v[k] = Math.round(v[k]);
  return v;
}

// the emoji over the character: sleepy, hungry, lonely or content
export function moodOf(n, asleep = false) {
  if (!n) return '';
  if (asleep) return '😴';
  if (n.energy < 22) return '😴';
  if (n.food < 22) return '🍔';
  const avg = (n.food + n.energy + n.social + n.fun) / 4;
  if (n.social < 20) return '😔';
  return avg >= 58 ? '😊' : '😐';
}
// a hint for the daily routine: how much more (or less) likely each activity should be, given the needs.
// NOTE for routine/schedule: multiply schedule.js's activity weights by these factors (1 = unchanged) when
// the needs are known; low fullness sends a player to the ATB sooner, low energy keeps them home.
export function needNudge(n) {
  if (!n) return {};
  const lo = (x, a) => x < a ? 1 + (a - x) / a * 2 : 1;
  return { atb: lo(n.food, 45), shop: lo(n.food, 40), kiosk: lo(n.food, 35), home: lo(n.energy, 30), stroll: lo(n.fun, 40), bench: Math.max(lo(n.social, 40), lo(n.fun, 35)) };
}
