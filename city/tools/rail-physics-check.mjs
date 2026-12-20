import assert from 'node:assert/strict';

// Empty map tiles give the real step functions isolated, dead-end test tracks.
globalThis.location = { search: '' };
globalThis.fetch = async url => ({ ok: url.endsWith('meta.json'), json: async () => ({ tiles: [], ts: 512, nx: 1, ny: 1 }) });
await (await import('../public/kr/data.js')).loadMeta();
const { makeTrain, stepTram, stepIndustry } = await import('../public/kr/industry.js');
const { VEH, drawTramModel, drawRailCar, drawBelaz } = await import('../public/kr/vehicles.js');

// Capture the actual sprite destination on a straight section, without a browser.
function checkDraw(draw, c) {
  let center;
  const ctx = { beginPath() {}, lineTo() {}, closePath() {}, fill() {}, fillRect() {},
    drawImage(img, sx, sy, sw, sh, x, y, w, h) { center = x + w / 2; } };
  draw(ctx, c);
  assert(Math.abs(c.sbx) > 0);
  assert(Math.abs(center - ((c.groundX ?? c.x) + c.sbx)) < 1e-8, 'missing or doubled spring offset');
}
VEH.ready = true; VEH.pages[0] = {};
for (const name of ['tram_t3', 'rail_loco', 'belaz']) VEH.info[name] = { ppm: 1, f: [[0,0,10,4]] };
const view = { x0: -100, y0: -100, x1: 1500, y1: 1500 };
const fixed = () => 0.4;
function finite(c) {
  for (const key of ['x','y','dx','dy','v','sbx','sby','sbz']) assert(Number.isFinite(c[key] ?? (key.startsWith('sb') ? 0 : NaN)), key);
  assert(c.v >= 0);
}

for (const hz of [60, 20]) {
  const t = { r: { cls: 'tram', pts: [0,0, 180,0, 180,1020], len: 1200 }, d: 0, dirn: 1, sp: 10, v: 0 };
  const m = makeTrain({ cls: 'rail', pts: [0,0, 320,0], len: 320 }, true, fixed);
  const rt = { pts: [0,0, 300,0, 300,300, 0,300, 0,0], len: 1200 };
  const site = { dump: { busy: null, d:50, heap:{ox:0,oy:-1,fresh:0} }, ramp: { P0: {x:210,y:0}, Pj: {x:300,y:80}, d0:210, dj:380 }, excs: [{kind:'exc', d:500, x:319, y:200, ox:1, oy:0, t:0, drop:[]}] };
  const plan = { routes: [rt,rt], j: 1 };
  const b = { kind:'truck', fill:0, plan, site, ri:0, x:30, y:0, d:30, dirn:1, sp:10, v:0, left:180, ph:'drive', then:'rampDown' };
  const blocker = { ...b, d:120, sp:0, left:90 };
  const life = { trains:[m], belaz:[site.excs[0],b,blocker] };
  const loco = m.cars[0];
  const peak = [0,0,0];
  let stops = 0, starts = 0, reversals = 0, ramp = false, loadedRamp = false, dump = false, curve = false, lean = 0;
  for (let i = 0; i <= 600 * hz; i++) {
    const dt = i ? 1 / hz : 0;
    const loaded = b.loaded, oldX = loco.groundX;
    const before = [t.v,b.v,m.v], waiting = t.wait > 0, dir = m.dirn;
    if (i === 40 * hz) { assert.equal(b.v, 0); assert(Math.abs(b.d - 100) < 1e-6); life.belaz.pop(); }
    stepTram(t, dt, fixed);
    stepIndustry(life, dt, view, 0);
    for (const [j,c] of [t,b,m].entries()) {
      const dv = c.v - before[j];
      assert(dv <= [1,loaded ? 0.3 : 0.5,0.25][j] * dt + 1e-6 && -dv <= [1.2,1.2,0.5][j] * dt + 1e-6);
      if (dt) peak[j] = Math.max(peak[j], Math.abs(dv) / dt);
    }
    finite(t); finite(b); for (const c of m.cars) finite(c);
    if (i === hz) {
      checkDraw(drawTramModel, t);
      checkDraw(drawBelaz, b);
      checkDraw(drawRailCar, loco);
    }
    if (dt) assert(Math.abs(loco.groundX - oldX) <= m.sp * dt + 1e-6, 'wagon skipped along the siding');
    if (dt) lean = Math.max(lean, Math.hypot(t.sbx,t.sby));
    if (Math.abs(t.d - 180) < 0.3) { assert(t.v <= 3.01); curve = true; }
    if (!waiting && t.wait > 0) { assert.equal(t.v, 0); assert(t.wait >= 8 && t.wait <= 15); stops++; }
    if (before[0] === 0 && t.v > 0) starts++;
    if (dir !== m.dirn) { assert.equal(m.v, 0); reversals++; }
    if (i < 40 * hz) assert(b.d <= 100 + 1e-6);
    if (b.ph === 'ramp') { assert(b.line.s <= b.line.L); ramp = true; if (b.loaded) loadedRamp = true; }
    if (b.ph === 'dump') dump = true;
    assert(b.left >= 0);
  }
  assert(curve && lean > 0 && ramp && stops > 1 && starts > 1 && reversals > 1);
  assert(loadedRamp && dump);
  console.log(`600 s @ ${hz} Hz max |a| tram/BelAZ/train ${peak.map(a => a.toFixed(4)).join('/')} m/s², tram stops/starts ${stops}/${starts}, peak offset ${lean.toFixed(3)} m, reversals ${reversals}, limits and finite values OK`);
}
