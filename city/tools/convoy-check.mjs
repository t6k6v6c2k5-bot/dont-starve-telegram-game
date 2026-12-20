// Checks the rally's column (public/kr/convoy.js) for a few sizes and seeds: no car ever closer than 1 m to the one
// ahead, nobody backs up, speeds and decelerations a real driver would use, the whole column reaches the finish.
//   node tools/convoy-check.mjs
import fs from 'node:fs';
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const { _test } = await import('../public/kr/convoy.js');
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
process.exit(bad ? 1 : 0);
