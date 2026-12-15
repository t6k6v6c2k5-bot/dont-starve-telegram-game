import assert from 'node:assert/strict';
import { simplify, planTimes, eta, posAt, validatePlan, encode, decode } from '../public/kr/trip.js';

const start = 1800000000000, limits = { W: 50000, H: 40000 }, from = { x: 0, y: 0 };
const plan = { rev: 1, kind: 'place', label: 'Вокзал 🚉', start, legs: [
  { via: 'walk', pts: [0, 0, 0, 0, 13, 0, 13, 26] },
  { via: 'line', pts: [13, 26, 83, 26], ref: 'Т1' },
  { via: 'wait', pts: [83, 26], t: 5000 },
  { via: 'car', pts: [83, 26, 83, 8, 83, 8] },
  { via: 'walk', pts: [83, 8, 70, 8], t: 20000 }
] };
assert.deepEqual(validatePlan(plan, from, limits), { ok: true, err: null });
assert.deepEqual(planTimes(plan), [30000, 100000, 5000, 42000, 20000]);
assert.equal(eta(plan), start + 197000);
assert.deepEqual(decode(encode(plan)), plan);
function check(offset, x, y, legIndex, dir, moving, arrived = false) {
  assert.deepEqual(posAt(plan, start + offset), { x, y, via: plan.legs[legIndex].via, dir, moving, legIndex, arrived });
}
check(-1, 0, 0, 0, 'right', false);
check(0, 0, 0, 0, 'right', true);
check(10000, 13, 0, 0, 'down', true);
check(15000, 13, 6.5, 0, 'down', true);
check(30000, 13, 26, 1, 'right', false);
check(119999, 13, 26, 1, 'right', false);
check(120000, 13, 26, 1, 'right', true);
check(125000, 48, 26, 1, 'right', true);
check(130000, 83, 26, 2, 'down', false);
check(135000, 83, 26, 3, 'up', false);
check(176000, 83, 17, 3, 'up', true);
check(187000, 76.5, 8, 4, 'left', true);
check(197000, 70, 8, 4, 'left', false, true);
check(997000, 70, 8, 4, 'left', false, true);
const trailing = { ...plan, legs: [{ via: 'walk', pts: [0, 0, 13, 0, ...Array(198).fill([13, 0]).flat()] }] };
for (let i = 0; i <= 10000; i += 10) {
  const r = posAt(trailing, start + i);
  assert.ok(Math.abs(r.x - 1.3 * i / 1000) < 1e-10);
  assert.equal(r.dir, 'right');
}
const saved = posAt(plan, start, {});
assert.equal(posAt(plan, start), posAt(plan, eta(plan)));
assert.equal(saved.x, 0);
const single = (pts, via = 'walk') => ({ ...plan, legs: [{ via, pts }] });
const still = single([1, 1, 1, 1]);
assert.equal(eta(still), start);
assert.equal(posAt(still, start).arrived, true);
assert.equal(posAt(still, start).moving, false);
still.legs[0].pts[2] = 14;
still.rev++;
assert.equal(eta(still), start + 10000);
for (let ms = 0; ms <= 197000; ms += 100) {
  const a = posAt(plan, start + ms, {}), b = posAt(plan, start + ms + 100);
  assert.ok(b.legIndex >= a.legIndex);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) <= .900001);
}

assert.deepEqual(simplify([], 1), []);
assert.deepEqual(simplify([2, 3], 1), [2, 3]);
assert.deepEqual(simplify([0, 0, 1, .1, 2, 0, 2, 3], .2), [0, 0, 2, 0, 2, 3]);
assert.deepEqual(simplify([0, 0, 2, 2, 0, 0], 1), [0, 0, 2, 2, 0, 0]);
const zig = Array.from({ length: 600 }, (_, i) => [i, i % 2]).flat();
const short = simplify(zig, .1);
assert.equal(short.length, 400);
assert.deepEqual(short.slice(0, 2), [0, 0]);
assert.deepEqual(short.slice(-2), [599, 1]);
assert.ok(Buffer.byteLength(encode(single(short))) <= 8192);
assert.deepEqual(decode(encode(single([1.23, 4.76, 0, 1.3]))).legs[0].pts, [1, 5, 0, 1.5]);
for (const str of [null, '{', '{}', '[]', '[1,"home","",0,[null]]', '[1,"home","",0,[[0,[1,{}],null,null]]]', 'я'.repeat(4100)])
  assert.equal(decode(str), null);

function bad(p, err, origin = from, bounds = limits) {
  assert.deepEqual(validatePlan(p, origin, bounds), { ok: false, err });
}
bad(null, 'plan');
bad({ ...plan, kind: 'other' }, 'plan');
bad({ ...plan, start: Infinity }, 'plan');
bad({ ...plan, legs: [] }, 'legs');
bad({ ...plan, legs: [null] }, 'via');
bad(single([0, 0], 'constructor'), 'via');
bad(plan, 'from', null);
bad(plan, 'limits', from, {});
bad(plan, 'start', { x: 60, y: 0 });
bad(plan, 'speed', from, { ...limits, maxSpeed: 6 });
for (const pts of [[], [0], [0, 0, 1], zig]) bad(single(pts), 'points');
for (const x of [NaN, Infinity, null, '0']) bad(single([0, 0, x, 1]), 'point');
for (const pts of [[-1, 0], [0, 40001], [50001, 0]]) bad(single(pts), 'bounds');
bad(single([0, 0, 25001, 0]), 'length');
assert.ok(validatePlan(single([0, 0, 25000, 0]), from, limits).ok);
bad(single([0, 0, 1, 1], 'wait'), 'wait');
for (const [i, t, err] of [[0, 29999, 'speed'], [1, 99999, 'speed'], [3, 41999, 'speed'], [2, -1, 'time'], [2, Number.MAX_SAFE_INTEGER, 'time']]) {
  const p = structuredClone(plan);
  p.legs[i].t = t;
  bad(p, err);
}
const gap = structuredClone(plan);
gap.legs[1].pts[0] += 15;
bad(gap, 'gap');
gap.legs[1].pts[0] -= .5;
assert.ok(validatePlan(gap, { x: 59.5, y: 0 }, limits).ok);
const exact = { ...plan, label: '' };
exact.label = 'x'.repeat(8192 - Buffer.byteLength(encode(exact)));
assert.equal(Buffer.byteLength(encode(exact)), 8192);
assert.deepEqual(decode(encode(exact)), exact);
assert.equal(decode(encode(exact) + ' '), null);
const huge = { ...plan, label: 'я'.repeat(4096) };
bad(huge, 'size');
assert.throws(() => encode(huge), RangeError);

// Seeded, connected half-metre paths. Compare interpolation to a linear scan.
let seed = 123456;
function rand(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor(seed / 4294967296 * n);
}
let maxBytes = 0;
for (let rev = 0; rev < 10000; rev++) {
  const legs = [], times = [];
  let x = 20000, y = 20000;
  for (let n = 1 + rand(6); n; n--) {
    const mode = rand(4), via = ['walk', 'line', 'car', 'wait'][mode], pts = [x, y];
    let d = 0;
    for (let j = mode === 3 ? 0 : 1 + rand(30); j; j--) {
      const dx = (rand(101) - 50) / 2, dy = (rand(101) - 50) / 2;
      d += Math.hypot(dx, dy);
      pts.push(x += dx, y += dy);
    }
    const t = 1 + rand(60000);
    legs.push(mode === 3 ? { via, pts, t } : { via, pts });
    times.push(mode === 3 ? t : [0, 90000, 40000][mode] + Math.round(1000 * d / [1.3, 7, 9][mode]));
  }
  const p = { ...plan, rev, legs, kind: ['home', 'place', 'meet', 'stop'][rand(4)] };
  const str = encode(p), q = decode(str);
  maxBytes = Math.max(maxBytes, Buffer.byteLength(str));
  assert.deepEqual(q, p);
  assert.ok(validatePlan(q, { x: 20000, y: 20000 }, limits).ok);
  assert.deepEqual(planTimes(q), times);
  let now = start;
  for (let i = 0; i < legs.length; i++) {
    const { via, pts } = legs[i], delay = via === 'line' ? 90000 : via === 'car' ? 40000 : 0;
    const travel = times[i] - delay;
    if (travel > 0) {
      const offset = rand(travel), r = posAt(q, now + delay + offset);
      assert.equal(r.legIndex, i);
      let length = 0;
      const distances = [];
      for (let j = 2; j < pts.length; j += 2) {
        const d = Math.hypot(pts[j] - pts[j - 2], pts[j + 1] - pts[j - 1]);
        distances.push(d);
        length += d;
      }
      let left = length * offset / travel, u = pts[0], v = pts[1];
      for (let j = 0; j < distances.length; j++) {
        const d = distances[j];
        if (d && left <= d) {
          u += (pts[2*j + 2] - u) * left / d;
          v += (pts[2*j + 3] - v) * left / d;
          break;
        }
        left -= d;
        u = pts[2*j + 2]; v = pts[2*j + 3];
      }
      assert.ok(Math.hypot(r.x - u, r.y - v) < 1e-7);
    }
    now += times[i];
  }
  assert.equal(eta(q), now);
  const end = posAt(q, now);
  assert.ok(end.arrived && !end.moving && end.x === x && end.y === y);
}
assert.ok(maxBytes <= 8192);
console.log('OK 10000 trips, max encoded bytes', maxBytes);
