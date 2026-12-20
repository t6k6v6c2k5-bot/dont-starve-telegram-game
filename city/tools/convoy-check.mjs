// Checks the rally's column (public/kr/convoy.js) for a few sizes and seeds: no car ever closer than 1 m to the one
// ahead, nobody backs up, speeds and decelerations a real driver would use, the whole column reaches the finish.
//   node tools/convoy-check.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const { Convoy, _test } = await import('../public/kr/convoy.js');
const R = _test.prepRoute(JSON.parse(fs.readFileSync(new URL('../public/kr/convoy_route.json', import.meta.url))));
let bad = 0;
for (const [n, seed] of [[30, 1], [30, 77], [4, 5], [12, 9], [45, 123], [60, 31337]]) {
  const t0 = performance.now(), F = _test.fleet(n, seed), sim = _test.simulate(R, F), ms = performance.now() - t0, N = sim.N;
  let latAt = null, minGap = 1e9, maxV = 0, maxDec = 0, maxAcc = 0, back = 0, maxLat = 0;
  for (let i = 0; i < sim.ns; i++) for (let k = 0; k < N; k++) {
    const s = sim.S[i * N + k], v = sim.V[i * N + k];
    maxV = Math.max(maxV, v);
    if (k) minGap = Math.min(minGap, sim.S[i * N + k - 1] - s - (F[k].len + F[k - 1].len) / 2);
    if (i) { const ds = s - sim.S[(i - 1) * N + k], dv = (v - sim.V[(i - 1) * N + k]) / 0.5; if (ds < -1e-6) back++; maxDec = Math.min(maxDec, dv); maxAcc = Math.max(maxAcc, dv); }
    const j = Math.min(R.n - 4, Math.max(3, Math.round(s / 2))), a1 = Math.atan2(R.HY[j - 3], R.HX[j - 3]), a2 = Math.atan2(R.HY[j + 3], R.HX[j + 3]);
    let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2 * Math.PI - da; if (v * v * da / 12 > maxLat) { maxLat = v * v * da / 12; latAt = [Math.round(s), k, v.toFixed(1)]; }
  }
  const last = sim.S.slice((sim.ns - 1) * N), lead = last[0];
  const ok = minGap >= 1 && back === 0 && maxV <= 13.5 && maxDec > -4.01 && maxLat < 2.6 && lead > R.L - 4;
  if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'BAD'} n=${n} seed=${seed}: sim ${ms | 0} ms, drive ${(sim.tDrive / 60).toFixed(1)} min, min gap ${minGap.toFixed(2)} m, max ${(maxV * 3.6).toFixed(0)} km/h, accel ${maxAcc.toFixed(2)} / ${maxDec.toFixed(2)} m/s², lateral ${maxLat.toFixed(2)} m/s² ${latAt}, backwards ${back}, lead at ${lead.toFixed(0)} of ${R.L} m, tail at ${last[N - 1].toFixed(0)}`);
}

// Drive the actual player with a controlled clock and no DOM or network.
function playback(n, seed) {
  const realNow = Date.now, life = {}, start = 1000000;
  const cv = Object.assign(Object.create(Convoy.prototype), { R, pill: {}, pollT: Infinity, ev: { start, n, seed } });
  const step = ms => { Date.now = () => start + ms; cv.step(0.05, life); };
  try {
    step(100000); // join in progress
    assert(cv.active && cv.sHead > cv.sim.S[0]);
    const head = cv.sHead;
    const j = Math.round(head / 2), x = R.X[j], y = R.Y[j];
    const crossing = { x: x + 20 * R.HY[j], y: y - 20 * R.HX[j], dx: -R.HY[j], dy: R.HX[j] };
    assert(cv.near(x, y) && cv.gate(crossing) > 0);
    step(300000);
    assert(!cv.near(x, y) && cv.gate(crossing) === null);
    cv.ev.stop = start + 300000;
    step(302000);
    assert(!cv.active && !life.convoy && !cv.solid);
    cv.ev = { start: start + 310000, n, seed };
    step(309000);
    assert(!cv.active);
    const prev = new Float64Array(n + 4), px = prev.slice(), py = prev.slice();
    let minGap = Infinity, minStep = Infinity, maxStep = 0, maxXY = 0;
    for (let ms = 50; ms <= cv.sim.tEnd * 1000; ms += 50) {
      step(310000 + ms);
      assert(cv.active);
      if (ms === 100000) assert.equal(cv.sHead, head);
      for (const c of cv.cars) {
        const a = cv.cars[c.k - 1];
        if (a) minGap = Math.min(minGap, Math.hypot(a.x - c.x, a.y - c.y) - (a.len + c.len) / 2);
        if (ms > 50) {
          minStep = Math.min(minStep, c.s - prev[c.k]);
          maxStep = Math.max(maxStep, c.s - prev[c.k]);
          maxXY = Math.max(maxXY, Math.hypot(c.x - px[c.k], c.y - py[c.k]));
        }
        prev[c.k] = c.s; px[c.k] = c.x; py[c.k] = c.y;
      }
    }
    step(310000 + Math.ceil(cv.sim.tEnd * 1000) + 2500);
    assert(!cv.active && !life.convoy);
    console.log(`Playback n=${n}: XY gap ${minGap.toFixed(3)} m, 50 ms step ${minStep}..${maxStep.toFixed(3)} m, max XY ${maxXY.toFixed(3)} m`);
    assert(minGap >= 1 && minStep >= -1e-6 && Math.max(maxStep, maxXY) <= 13.5 * 0.05);
  } finally { Date.now = realNow; }
}
playback(4, 5);
playback(60, 31337);

// Same tile encoding and road classes as convoy-route.mjs. Include adjacent tiles at seams.
const map = new URL('../build/map/', import.meta.url);
if (fs.existsSync(new URL('meta.json', map))) {
  const { ts, q, roads } = JSON.parse(fs.readFileSync(new URL('meta.json', map)));
  const tiles = new Map();
  function segments(i, j) {
    const key = i + '_' + j;
    if (tiles.has(key)) return tiles.get(key);
    const file = new URL('t/' + key + '.json', map), out = [];
    if (fs.existsSync(file)) for (const a of JSON.parse(fs.readFileSync(file)).r) {
      if (!['pri', 'sec', 'ter', 'res'].includes(roads[a[0]]) || (a[2] & 18)) continue;
      let x = i * ts, y = j * ts;
      for (let k = 4; k < a.length; k += 2) {
        const dx = a[k] / q, dy = a[k + 1] / q;
        if (k > 4) out.push({ x, y, dx, dy, half: a[1] / 4 });
        x += dx; y += dy;
      }
    }
    tiles.set(key, out);
    return out;
  }
  let outside = 0, worst = -Infinity, at;
  for (let k = 0; k < R.n; k++) {
    const x = R.X[k], y = R.Y[k];
    let best = Infinity;
    for (let i = Math.floor(x / ts) - 1; i <= Math.floor(x / ts) + 1; i++)
      for (let j = Math.floor(y / ts) - 1; j <= Math.floor(y / ts) + 1; j++)
        for (const s of segments(i, j)) {
          const u = x - s.x, v = y - s.y;
          const t = Math.max(0, Math.min(1, (u * s.dx + v * s.dy) / (s.dx ** 2 + s.dy ** 2 || 1)));
          best = Math.min(best, Math.hypot(u - t * s.dx, v - t * s.dy) - s.half);
        }
    if (best > 0) outside++;
    if (best > worst) { worst = best; at = k; }
  }
  console.log(`Road: outside ${outside}/${R.n}, max distance minus half-width ${worst.toFixed(3)} m at sample ${at}`);
  if (outside) bad++;
} else console.log('SKIP road coverage: missing build/map/meta.json');
process.exitCode = bad ? 1 : 0;
