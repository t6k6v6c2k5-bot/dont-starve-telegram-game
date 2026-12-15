import assert from 'node:assert/strict';
import { dayPlan, hashStr, kyivTime, schedule, scheduleBase, SLOT } from '../public/kr/schedule.js';
import { asleepAt, needsAt } from '../public/kr/needs.js';

const pois = ['atb', 'shop', 'kiosk', 'bench', 'stop'].map(k => ({ id: k + ':1_2' }));
const start = Date.UTC(2026, 11, 6, 22); // Monday midnight in Kyiv
const residents = 300, days = 7, total = residents * days;
const arches = {};
let trips = 0, atb = 0, maxAtb = 0, home = 0, food = 0, full = 0, samples = 0;
for (let i = 0; i < residents; i++) {
  const pid = 'p' + hashStr('dayplan-' + i).toString(36);
  for (let d = 0; d < days; d++) {
    const day = start + d * 48 * SLOT, T = kyivTime(day), plan = dayPlan(pid, T.day, T.dow);
    const arch = plan.arch || 'unknown';
    if (!d) arches[arch] = (arches[arch] || 0) + 1;
    assert.ok(['office', 'shift', 'retired'].includes(arch));
    if (arch === 'retired') assert.equal(plan.out, -1);
    if (arch === 'shift' && d < 5) {
      assert.ok([12, 28, 44].includes(plan.out));
      assert.equal(plan.back, plan.out + 16);
      const next = dayPlan(pid, T.day + 7, T.dow);
      assert.equal(next.out, (plan.out + 16) % 48);
      for (let j = 0; j <= 16; j++) {
        const work = schedule(pid, pois, day + (plan.out + j) * SLOT, '1');
        assert.equal(work.kind, j === 0 ? 'bus_out' : j === 16 ? 'bus_in' : 'away');
      }
    }
    const counts = { atb: 0, shop: 0, kiosk: 0, bench: 0, stroll: 0, bus_out: 0, bus_in: 0 };
    for (let s = 0; s < 48; s++) {
      const ms = day + s * SLOT, a = schedule(pid, pois, ms, '1');
      if (asleepAt(pid, ms)) assert.equal(a.kind, 'home');
      const bad = ['bench', 'stroll'].includes(a.kind) ? 'home' : a.kind;
      assert.equal(schedule(pid, pois, ms, '1', { t: -12 }).kind, bad);
      assert.equal(schedule(pid, pois, ms, '1', { rain: 4 }).kind, bad);
      assert.equal(schedule(pid, pois, ms, '1', { rain: 1, t: -11 }).kind, a.kind);
      if (a.dest) assert.ok(a.t0 < a.a0 && a.a0 < a.a1 && a.a1 < a.t1);
      schedule(pid, [], ms + SLOT, '2'); // displace the cached activity
      assert.deepEqual(schedule(pid, pois, ms, '1'), a);
      assert.deepEqual(scheduleBase(pid, pois, ms, '1'), a);
      counts[a.kind] = (counts[a.kind] || 0) + 1;
      if (!['home', 'away', 'bus_in'].includes(a.kind)) trips++;
      if (s >= 16 && s < 40 && a.kind === 'home') home++;
      if (s === 16 || s === 26 || s === 40) {
        const n = needsAt(pid, ms, [], pois, '1');
        food += n.food; full += +(n.food === 100); samples++;
      }
    }
    assert.ok(counts.shop + counts.kiosk <= 1 && counts.atb <= 1);
    assert.ok(counts.bench <= 2 && counts.stroll <= 2 && counts.bus_out <= 1 && counts.bus_in <= 1);
    const errands = counts.atb + counts.shop + counts.kiosk + counts.bench + counts.stroll + counts.bus_out - +(plan.out >= 0);
    assert.ok(errands >= 2 && errands <= 5);
    atb += counts.atb;
    maxAtb = Math.max(maxAtb, counts.atb);
  }
}
console.log('300 residents × 7 days, deterministic and equal to scheduleBase');
console.log('Outings/day', (trips / total).toFixed(2), 'ATB/day', (atb / total).toFixed(2), 'max', maxAtb);
console.log('Home 08–20', (100 * home / (24 * total)).toFixed(1) + '%', arches);
console.log('Food 08/13/20', (food / samples).toFixed(1), 'at 100', (100 * full / samples).toFixed(1) + '%');
assert.ok(trips / total >= 3 && trips / total <= 6);
assert.ok(full / samples < .05);
