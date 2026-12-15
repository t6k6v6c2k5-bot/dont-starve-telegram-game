// Shared offline trips. All times are milliseconds, start and eta are absolute.
// Treat legs as immutable for a revision. Validate the decoded (rounded) route.
const modes = ['walk', 'line', 'car', 'wait'];
const speed = { walk: 1.3, line: 7, car: 9, wait: 0 };
const delay = { walk: 0, line: 90000, car: 40000, wait: 0 };
const MAX_POINTS = 200, MAX_BYTES = 8192;
const bytes = new TextEncoder();

// Douglas-Peucker, splitting the largest remaining error first to fit the point budget.
export function simplify(pts, eps = 0) {
  const last = pts.length - 2;
  if (last <= 2) return pts.slice();
  const keep = [0, last], pending = [];
  function scan(a, b) {
    const x = pts[a], y = pts[a + 1], dx = pts[b] - x, dy = pts[b + 1] - y;
    const d2 = dx * dx + dy * dy;
    let error = eps * eps, split = -1;
    for (let i = a + 2; i < b; i += 2) {
      const u = pts[i] - x, v = pts[i + 1] - y;
      const f = d2 ? Math.max(0, Math.min(1, (u * dx + v * dy) / d2)) : 0;
      const e = (u - f * dx) ** 2 + (v - f * dy) ** 2;
      if (e > error) { error = e; split = i; }
    }
    if (split >= 0) pending.push({ a, b, split, error });
  }
  scan(0, last);
  while (pending.length && keep.length < MAX_POINTS) {
    let best = 0;
    for (let i = 1; i < pending.length; i++) if (pending[i].error > pending[best].error) best = i;
    const { a, b, split } = pending.splice(best, 1)[0];
    keep.push(split);
    scan(a, split);
    scan(split, b);
  }
  const out = [];
  for (const i of keep.sort((a, b) => a - b)) out.push(pts[i], pts[i + 1]);
  return out;
}

function lengthOf(p, sums) {
  let d = 0;
  for (let i = 2; i < p.length; i += 2) {
    d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (sums) sums[i / 2] = d;
  }
  return d;
}

// Optional t includes boarding time. A wait is stationary for exactly t.
function minimum(via, d, cap = Infinity) {
  return delay[via] + (d ? Math.max(1, Math.round(1000 * d / Math.min(speed[via], cap))) : 0);
}

const cache = new WeakMap();
function timeline(plan) {
  let data = cache.get(plan);
  if (data && data.rev === plan.rev && data.legs === plan.legs) return data;
  let total = 0;
  const parts = plan.legs.map(({ pts, via, t }) => {
    const sums = new Float64Array(pts.length / 2), d = lengthOf(pts, sums);
    const duration = t ?? minimum(via, d);
    total += duration;
    return { sums, d, duration, end: total };
  });
  data = { parts, total, rev: plan.rev, legs: plan.legs, result: {} };
  cache.set(plan, data);
  return data;
}

export function planTimes(plan) { return timeline(plan).parts.map(p => p.duration); }
export function eta(plan) { return plan.start + timeline(plan).total; }

// First index above value (or equal for trailing duplicates), clamped to the final entry.
function upper(a, value, parts, inclusive = false) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    const v = parts ? a[m].end : a[m];
    if (v < value || (!inclusive && v === value)) lo = m + 1;
    else hi = m;
  }
  return lo;
}

// Borrowed result per plan, overwritten by the next call. Pass out to retain a snapshot.
export function posAt(plan, ms, out) {
  const { parts, total, result } = timeline(plan);
  out ??= result;
  const elapsed = ms - plan.start, arrived = elapsed >= total;
  const i = upper(parts, elapsed, true), { pts, via } = plan.legs[i];
  const { sums, d, duration, end } = parts[i];
  const travel = duration - delay[via], t = elapsed - (end - travel);
  out.via = via;
  out.legIndex = i;
  out.arrived = arrived;
  out.moving = !arrived && t >= 0 && d > 0;
  out.dir = 'down';
  out.x = pts[0];
  out.y = pts[1];
  if (d > 0) {
    const dist = arrived ? d : t <= 0 ? 0 : d * (t / travel);
    const j = upper(sums, dist, false, dist === d);
    const k = 2 * j, dx = pts[k] - pts[k - 2], dy = pts[k + 1] - pts[k - 1];
    const f = (dist - sums[j - 1]) / (sums[j] - sums[j - 1]);
    out.x = arrived ? pts[k] : pts[k - 2] + dx * f;
    out.y = arrived ? pts[k + 1] : pts[k - 1] + dy * f;
    out.dir = Math.abs(dx) > Math.abs(dy) * .8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  return out;
}

const id = v => Number.isSafeInteger(v) || (typeof v === 'string' && v.length <= MAX_BYTES);
const time = v => Number.isSafeInteger(v) && v >= 0;
function shape(plan) {
  if (!id(plan?.rev) || !time(plan.start) || !['place', 'stop', 'meet', 'home'].includes(plan.kind) ||
      typeof plan.label !== 'string' || plan.label.length > MAX_BYTES) return 'plan';
  if (!Array.isArray(plan.legs) || !plan.legs.length || plan.legs.length > MAX_BYTES / 8) return 'legs';
  let size = plan.label.length;
  for (const leg of plan.legs) {
    if (!modes.includes(leg?.via)) return 'via';
    const { pts, t, ref } = leg;
    if (ref !== undefined && !id(ref)) return 'ref';
    if (t !== undefined && !time(t)) return 'time';
    if (!Array.isArray(pts) || !pts.length || pts.length % 2 || pts.length > MAX_POINTS * 2) return 'points';
    size += pts.length + (typeof ref === 'string' ? ref.length : 0);
    if (size > MAX_BYTES) return 'size';
    for (const v of pts) if (!Number.isFinite(v) || Math.abs(v) > Number.MAX_SAFE_INTEGER / 4) return 'point';
  }
  return null;
}

const fail = err => ({ ok: false, err });
export function validatePlan(plan, from, limits) {
  const err = shape(plan);
  if (err) return fail(err);
  const { W, H, maxSpeed = Infinity } = limits || {};
  if (!Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0 || !(maxSpeed > 0)) return fail('limits');
  if (!Number.isFinite(from?.x) || !Number.isFinite(from.y)) return fail('from');
  let x = from.x, y = from.y, length = 0, end = plan.start;
  for (let i = 0; i < plan.legs.length; i++) {
    const { pts, via, t } = plan.legs[i];
    for (let j = 0; j < pts.length; j += 2) {
      if (pts[j] < 0 || pts[j] > W || pts[j + 1] < 0 || pts[j + 1] > H) return fail('bounds');
    }
    const gap = Math.hypot(pts[0] - x, pts[1] - y);
    if (gap >= (i ? 15 : 60)) return fail(i ? 'gap' : 'start');
    x = pts[pts.length - 2];
    y = pts[pts.length - 1];
    const d = lengthOf(pts);
    length += d + (i ? gap : 0);
    if (length > 25000) return fail('length');
    if (via === 'wait' && d) return fail('wait');
    const duration = t ?? minimum(via, d);
    if (duration < minimum(via, d, maxSpeed)) return fail('speed');
    end += duration;
    if (!time(end)) return fail('time');
  }
  if (bytes.encode(pack(plan)).length > MAX_BYTES) return fail('size');
  return { ok: true, err: null };
}

// Compact JSON tuples with half-metre integer deltas, reset at each leg.
function pack({ rev, kind, label, start, legs }) {
  return JSON.stringify([rev, kind, label, start, legs.map(({ via, pts, ref, t }) => {
    const q = pts.map(v => Math.round(v * 2));
    for (let i = q.length - 1; i >= 2; i--) q[i] -= q[i - 2];
    return [modes.indexOf(via), q, ref, t];
  })]);
}

export function encode(plan) {
  const err = shape(plan);
  if (err) throw new TypeError(err);
  const str = pack(plan);
  if (bytes.encode(str).length > MAX_BYTES) throw new RangeError('size');
  return str;
}

export function decode(str) {
  if (typeof str !== 'string' || str.length > MAX_BYTES || bytes.encode(str).length > MAX_BYTES) return null;
  let raw;
  try { raw = JSON.parse(str); } catch { return null; }
  if (!Array.isArray(raw) || raw.length !== 5 || !Array.isArray(raw[4])) return null;
  const [rev, kind, label, start, rows] = raw, legs = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 4) return null;
    const [mode, pts, ref, t] = row;
    if (!Number.isInteger(mode) || !Array.isArray(pts)) return null;
    for (let i = 0; i < pts.length; i++) {
      if (!Number.isSafeInteger(pts[i])) return null;
      pts[i] = pts[i] / 2 + (i < 2 ? 0 : pts[i - 2]);
    }
    const leg = { via: modes[mode], pts };
    if (ref !== null) leg.ref = ref;
    if (t !== null) leg.t = t;
    legs.push(leg);
  }
  const plan = { rev, kind, label, start, legs };
  return shape(plan) ? null : plan;
}
