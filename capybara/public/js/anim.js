// Движение: записанная походка живого человека + позы по ключам, шаг по земле без скольжения,
// плавные переходы, руки на оружии и вес тела на поворотах.
import * as T from './three.module.min.js';
import { CLIPS } from './motion.js';
const { sin, cos, max, min, exp, abs, acos, tanh, hypot } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), QN = () => new T.Quaternion();
const ORD = ['hips', 'torso', 'head', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'fL', 'lR', 'kR', 'fR'], ALL = [...ORD, 'body', 'hR'];
const eu = new T.Euler(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), eq = (x, y = 0, z = 0) => QN().setFromEuler(eu.set(x, y, z)), clamp = (x, a, b) => max(a, min(b, x)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const SLASH = .62;
export function actor(r) { return { r, g: r.root, anim: 'idle', t: 0, ph: Math.random(), dir: 0, dirT: 0, dead: false, seed: Math.random() * 9 }; }
export function play(a, n) { if (a.anim !== n) { a.anim = n; a.t = 0; } }

// ---------- запись движения ----------
const qa = QN(), qb = QN();
function sample(name, ph) {
  const c = CLIPS[name], N = 56, u = ((ph % 1) + 1) % 1 * c.n, i = Math.floor(u) % c.n, j = (i + 1) % c.n, f = u - Math.floor(u), p = { q: {} };
  ORD.forEach((k, b) => { qa.fromArray(c.f, i * N + b * 4).normalize(); qb.fromArray(c.f, j * N + b * 4).normalize(); p.q[k] = qa.clone().slerp(qb, f); });
  const g = o => c.f[i * N + 52 + o] * (1 - f) + c.f[j * N + 52 + o] * f; p.h = V(g(0), g(1), 0); return p;
}
// ---------- позы по ключам: [время, поза]; значения между ключами идут по плавной кривой ----------
const K = 'hy hx hy2 hz tx ty tz nx ny nz arx ary arz erx alx aly alz elx wr lrx lrz krx llx llz klx fall fy roll'.split(' ');
const track = keys => { let last = {}; const F = keys.map(([t, p]) => [t, last = { ...last, ...p }]); return t => {
  let i = 0; while (i < F.length - 2 && F[i + 1][0] <= t) i++; const [t1, b] = F[i], [t2, c] = F[min(i + 1, F.length - 1)], a = F[max(0, i - 1)], d = F[min(F.length - 1, i + 2)], w = max(1e-4, t2 - t1), u = clamp((t - t1) / w, 0, 1), o = {};
  for (const k of K) { const B = b[k] || 0, C = c[k] || 0, A = a[1][k] || 0, D = d[1][k] || 0, m = (x0, x, x1, h0, h1) => (x - x0) * (x1 - x) <= 0 ? 0 : (x1 - x0) / (h0 + h1), m1 = m(A, B, C, max(1e-4, t1 - a[0]), w) * w, m2 = m(B, C, D, w, max(1e-4, d[0] - t2)) * w, u2 = u * u, u3 = u2 * u; o[k] = (2 * u3 - 3 * u2 + 1) * B + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * C + (u3 - u2) * m2; } return o; }; };
const TR = {
  slash: track([[0, { arx: -.5, arz: -.5, erx: -.9, wr: .6, tx: .1, llx: -.35, klx: .5, lrx: .2, krx: .35, alx: -.4, alz: .5, elx: -.9 }],
    [.15, { ty: -1.05, tx: -.08, tz: -.1, hz: .06, nx: .05, ny: .8, arx: -1.9, arz: -1.2, erx: -1.05, wr: .9, llx: -.3, klx: .75, lrx: .35, krx: .85, alx: -1.1, alz: -.35, elx: -.8 }],
    [.215, { ty: -.75, arx: -1.75, arz: -1.3, erx: -1 }],
    [.29, { ty: .45, tx: .3, tz: .08, ny: -.2, arx: -1.45, arz: -.1, erx: -.12, wr: 1.85, llx: -.95, klx: .8, lrx: .62, krx: .3, alx: .2, alz: .8, elx: -.5 }],
    [.37, { ty: 1.15, tx: .34, tz: .14, ny: -.75, arx: -1.15, arz: .95, erx: -.35, wr: 2.1, llx: -1.02, klx: .92, alx: .75, alz: .85 }],
    [.47, { ty: 1.2, arx: -1.05, arz: 1.02, wr: 2.2 }],
    [.62, { ty: .35, tx: .16, tz: 0, ny: -.2, arx: -.55, arz: -.1, erx: -.7, wr: .7, llx: -.5, klx: .6, lrx: .3, krx: .4, alx: -.1, alz: .45, elx: -.6 }]]),
  hit: track([[0, {}], [.06, { tx: -.42, ty: .4, nx: .3, hx: -.1, alx: -.6, alz: .9, elx: -.9, arx: .3, arz: -.8, erx: -.5, llx: -.3, klx: .3, lrx: .35, krx: .5 }], [.18, { tx: -.2, nx: -.35, llx: .1, klx: .4, lrx: -.4, krx: .5, alz: .6 }], [.34, { tx: .3, ty: .1, nx: -.2, alx: -.3, elx: -1, llx: -.35, klx: .6, lrx: .15, krx: .4 }]]),
  die: track([[0, { tx: .1 }], [.07, { tx: -.38, ty: .45, nx: .45, alx: -.9, alz: .7, elx: -.7, arx: -.5, arz: -.9, erx: -.7, llx: -.25, klx: .3, lrx: .25, krx: .3 }],
    [.24, { fall: -.34, roll: .05, tx: -.1, ty: .3, nx: -.35, alx: -1.35, alz: .9, elx: -.5, arx: -1.2, arz: -1, erx: -.4, llx: -.75, klx: 1.15, lrx: -.35, krx: 1.05, fy: .02 }],
    [.46, { fall: -1.32, fy: .19, tx: .12, nx: -.55, alx: -1.75, alz: .95, elx: -.35, arx: -1.6, arz: -1.1, llx: -1, klx: .75, lrx: -.6, krx: .5, roll: .1 }],
    [.55, { fall: -1.56, fy: .13, tx: -.1, nx: .2, alx: -.9, arx: -.7, llx: -.75, klx: .8, lrx: -.35 }], [.66, { fall: -1.47, fy: .18, tx: .06, nx: -.08, alx: -.35, alz: 1.45, arx: -.35, arz: -1.35, llx: -.5, klx: .95, lrx: -.2, krx: .25 }],
    [.86, { fall: -1.55, fy: .135, tx: 0, nx: .05, nz: .25, ny: .5, alx: .05, alz: 1.5, elx: -.2, arx: .12, arz: -1.2, erx: -.12, llx: -.42, llz: .22, klx: .92, lrx: -.02, lrz: -.12, krx: .08 }]]),
  grab: track([[0, { tx: .5, llx: -.8, lrx: -.8, klx: 1.4, krx: 1.4, alx: -.5, arx: -.5, elx: -.9, erx: -.9 }], [.22, { tx: .62, llx: -1.05, lrx: -1.05, klx: 1.8, krx: 1.8, nx: -.3 }], [.42, { tx: -.16, nx: -.35, llx: 0, lrx: 0, klx: .05, krx: .05, alx: -2.95, arx: -2.95, elx: -.12, erx: -.12, alz: .2, arz: -.2, hy: .1, wr: 1.5 }], [.58, { tx: -.05, hy: 0, llx: -.2, lrx: -.1, klx: .4, krx: .3, alx: -2.75, arx: -2.75, elx: -.35, erx: -.35 }], [.8, { llx: -.08, klx: .15, lrx: .02, krx: .08 }]]),
};
function fromKeys(o, r) {
  const s = r.kind === 'capy' ? .1 : .06, ft = (l, k) => eq(clamp(-(l + k) * .85, -.8, .7)); return { keyed: o, q: { hips: eq(o.hx, 0, o.hz), torso: eq(o.tx, o.ty, o.tz), head: eq(o.nx, o.ny, o.nz), aL: eq(o.alx, o.aly, o.alz), eL: eq(o.elx), aR: eq(o.arx, o.ary, o.arz), eR: eq(o.erx), lL: eq(o.llx, 0, s + o.llz), kL: eq(o.klx), fL: ft(o.llx, o.klx), lR: eq(o.lrx, 0, -s + o.lrz), kR: eq(o.krx), fR: ft(o.lrx, o.krx) }, h: V(0, 0, 0), wr: o.wr, body: eq(o.fall, 0, o.roll), fy: o.fy, plant: o.hy || 1e-4 };
}
const Z0 = Object.fromEntries(K.map(k => [k, 0])), keyed = (o, r) => fromKeys({ ...Z0, ...o }, r);

// ---------- сгибание в двух суставах до нужной точки ----------
const mm = new T.Matrix4(); const basis = (down, fwd) => { const y = down.clone().negate(), z = fwd.clone().addScaledVector(y, -fwd.dot(y)).normalize(), x = V().crossVectors(y, z); return QN().setFromRotationMatrix(mm.makeBasis(x, y, z)); };
function bend(H, P, L1, L2, pole, back) { // back: сгиб локтя назад, иначе колено вперёд
  const n = P.clone().sub(H), d = clamp(n.length(), .05, (L1 + L2) * .998); n.normalize(); const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), J = H.clone().addScaledVector(n, c * L1).addScaledVector(p, Math.sqrt(1 - c * c) * L1), E = H.clone().addScaledVector(n, d), f = back ? p.clone().negate() : p;
  return [basis(J.clone().sub(H).normalize(), f), basis(E.clone().sub(J).normalize(), f)];
}
const footAt = (p, r, s, h) => { const a = r['l' + s].position, l = r.leg / 2, q = p.q.hips.clone().multiply(p.q['l' + s]), k = q.clone().multiply(p.q['k' + s]); return { H: a.clone().applyQuaternion(p.q.hips).add(h), F: a.clone().applyQuaternion(p.q.hips).add(h).add(V(0, -l, 0).applyQuaternion(q)).add(V(0, -l, 0).applyQuaternion(k)), q: k.multiply(p.q['f' + s]) }; };
// присед и длина шага: ступни остаются на своих следах, таз опускается
function stance(p, r, low, stride = 1, wide = 0) {
  const h0 = p.h.clone().multiplyScalar(r.leg), h1 = h0.clone().add(V(0, -low * r.leg, 0)); for (const [s, d] of [['L', 1], ['R', -1]]) { const f = footAt(p, r, s, h0); f.F.z *= stride; f.F.x += d * wide; const H = r['l' + s].position.clone().applyQuaternion(p.q.hips).add(h1), [u, k] = bend(H, f.F, r.leg / 2, r.leg / 2, V(d * .28, 0, 1)); p.q['l' + s] = p.q.hips.clone().invert().multiply(u); p.q['k' + s] = u.clone().invert().multiply(k); p.q['f' + s] = k.clone().invert().multiply(f.q); } p.h.y -= low; return p;
}
const mix = (p, k, q, w) => p.q[k].slerp(q, w), pre = (p, k, q) => p.q[k].premultiply(q);
// обе руки на оружии: gr место рукояти, dir куда смотрит ствол, fore на сколько дальше вторая рука
function aim(p, r, gr, dir, fore, up = Y) {
  const L = r.arm / 2, L2 = L + .05; dir = dir.clone().normalize(); const g = V(...gr), W = basis(dir, up); let [u, e] = bend(r.aR.position, g, L, L2, V(-.62, -.75, -.25), 1); p.q.aR = u; p.q.eR = u.clone().invert().multiply(e); p.q.hR = e.clone().invert().multiply(W);
  if (fore !== undefined) { const t = g.clone().addScaledVector(dir, fore).add(V(.025, -.015, 0)); [u, e] = bend(r.aL.position, t, L, L2, V(.6, -.8, -.1), 1); p.q.aL = u; p.q.eL = u.clone().invert().multiply(e); }
}
const spread = (p, a) => { pre(p, 'aL', eq(0, 0, a)); pre(p, 'aR', eq(0, 0, -a)); };
const scan = (t, s) => tanh(sin(t * .8 + s) * 3) * .6;

// ---------- состояния ----------
const GAIT = { walk: ['walk', 1], run: ['run', 1], sneak: ['swalk', 1.35], boxwalk: ['walk', .9] };
function pose(a, n, t, time) {
  const r = a.r, capy = r.kind === 'capy', gun = r.hold === 'rifle' || r.hold === 'shield', act = r.hold === 'pistol' || gun, al = n === 'alert' || n === 'shoot'; let p;
  if (TR[n]) { p = keyed(TR[n](t), r); if (n === 'grab' && t > .8) { const b = sin((t - .8) * 5); pre(p, 'torso', eq(0, 0, b * .05)); pre(p, 'head', eq(0, 0, -b * .08)); } }
  else if (n === 'crouch') { p = sample('sidle', time / 2.4); stance(p, r, .42, .55, .02); pre(p, 'torso', eq(.42)); pre(p, 'head', eq(-.4)); mix(p, 'aL', eq(-.75, 0, .25), .85); mix(p, 'aR', eq(-.75, 0, -.25), .85); mix(p, 'eL', eq(-1.35), .85); mix(p, 'eR', eq(-1.35), .85); p.wr = 1.2; }
  else if (n === 'win') { const u = t * 1.9 % 1, j = u < .55 ? sin(u / .55 * Math.PI) : 0, sq = u >= .55 ? sin((u - .55) / .45 * Math.PI) : 0, sd = Math.floor(t * 1.9) % 2 ? 1 : -1; p = keyed({ tx: sq * .25 - j * .12, tz: sd * j * .1, ty: sd * j * .25, nx: -.2 - j * .15, arx: -2.75 + sq * .9, alx: -1.2 + sq * .5 - j * .5, elx: -1.5, erx: -.3 - sq * .8, arz: -.3, alz: .5, llx: -sq * .75 - j * (sd > 0 ? .7 : 0), lrx: -sq * .75 - j * (sd < 0 ? .7 : 0), klx: sq * 1.4 + j * (sd > 0 ? 1.2 : .1), krx: sq * 1.4 + j * (sd < 0 ? 1.2 : .1), wr: 1.5, hy: j * .2 }, r); }
  else if (GAIT[n]) { const [c] = GAIT[n]; p = sample(n === 'walk' && act ? 'swalk' : n === 'run' && act ? 'srun' : c, a.ph);
    if (n === 'sneak') { stance(p, r, .2, 1.35, .01); pre(p, 'torso', eq(.36)); pre(p, 'head', eq(-.3, sin(time * 1.1 + a.seed) * .28)); mix(p, 'aL', eq(-.7, 0, .34), .62); mix(p, 'eL', eq(-1.3), .7); mix(p, 'aR', eq(.5, 0, -.42), .62); mix(p, 'eR', eq(-.55), .7); p.wr = 2.6; }
    if (n === 'boxwalk') { stance(p, r, .36, .9, .02); pre(p, 'torso', eq(.35)); pre(p, 'head', eq(-.3)); mix(p, 'aL', eq(-.75, 0, .25), .8); mix(p, 'aR', eq(-.75, 0, -.25), .8); mix(p, 'eL', eq(-1.35), .8); mix(p, 'eR', eq(-1.35), .8); p.wr = 1.2; }
    if (n === 'run') { pre(p, 'torso', eq(.1)); if (capy) { mix(p, 'aR', eq(.75, 0, -.45), .55); mix(p, 'eR', eq(-.5), .6); p.wr = 2.9; } }
    if (n === 'walk' && !capy) pre(p, 'head', eq(0, sin(time * .7 + a.seed) * .22)); }
  else { p = sample(al || (capy && n === 'idle') ? 'sidle' : 'idle', time / (al ? 1.97 : 2.9) + a.seed); if (capy && !al) { mix(p, 'torso', eq(.08, .12), .5); }
    if (al) { mix(p, 'torso', eq(.14, r.hold === 'light' ? 0 : -.12), .8); mix(p, 'head', eq(-.05, .1), .85); mix(p, 'hips', eq(0, 0, 0), .5); }
    if (n === 'idle') pre(p, 'head', eq(0, scan(time, a.seed) * (capy ? .5 : .8))), pre(p, 'torso', eq(0, scan(time - .25, a.seed) * .16));
    if (n === 'look') { const q = tanh(sin(t * 2.7) * 2.4); pre(p, 'torso', eq(.16, q * .4)); pre(p, 'head', eq(-.02 - abs(q) * .04, q * .55, -q * .06)); stance(p, r, .06); }
    if (n === 'talk') { p.q.aL = eq(-1.15, 0, .3); p.q.eL = eq(-2.35); p.q.aL.multiply(eq(0, .5)); pre(p, 'head', eq(.06 + sin(time * 5) * .03, .14, .1)); } }
  if (!p.keyed) spread(p, capy ? .26 : .1 + (r.bulk || 0));
  // оружие в руках
  const rec = n === 'shoot' ? exp(-(t % .42) * 16) : 0, bob = GAIT[n] ? sin(a.ph * 12.57) * .012 : sin(time * 2.2 + a.seed) * .004;
  if (!capy && !p.keyed) {
    if (rec) pre(p, 'torso', eq(-.09 * rec)), pre(p, 'head', eq(.05 * rec));
    if (r.hold === 'rifle') { if (GAIT[n]) mix(p, 'torso', eq(n === 'run' ? .28 : .08, -.18), .6); al ? aim(p, r, [-.12, .4 + bob, .3 - rec * .05], V(.1, .02 + rec * .1, 1), .36) : aim(p, r, [-.15, .2 + bob, .27], V(.5, n === 'run' ? .25 : -.5, .62), .34, V(0, 1, .5)); }
    if (r.hold === 'pistol') { if (al || n === 'look') aim(p, r, [-.03, (al ? .43 : .25) + bob, (al ? .5 : .4) - rec * .06], V(.02, (al ? 0 : -.7) + rec * .22, 1), .015); }
    if (r.hold === 'light') { const s = GAIT[n] ? sin(a.ph * 6.283) * .1 : 0; mix(p, 'aR', eq(-.42 - s, .1, -.12), .86); mix(p, 'eR', eq(al ? -1.12 : -.98 + s * .5), .9); }
    if (r.hold === 'shield') { p.q.aL = eq(-.45 + bob, 0, .02); p.q.eL = eq(-1); if (al) { p.q.aR = eq(-2.1 + sin(time * 5) * .06, 0, -.35); p.q.eR = eq(-1); } }
  }
  if (capy && r.wkind === 'pistol' && !p.keyed) { p.q.aR = eq(-.4, 0, -.12); p.q.eR = eq(-1); }
  return p;
}
// ---------- кадр ----------
const BL = { slash: .06, die: .05, hit: .05, shoot: .1, run: .16, alert: .2, sneak: .24, idle: .28 }, RATE = { walk: 1.15, run: 4, sneak: 1.5, boxwalk: 1.2 };
export function animate(a, dt, time) {
  const r = a.r, n = a.anim, C = r.cur; dt = max(dt, 1e-4); a.t += dt;
  // настоящая скорость по земле: ноги шагают ровно настолько, насколько персонаж сдвинулся
  const gp = a.g.position, o = a.last ||= gp.clone(), jump = hypot(gp.x - o.x, gp.z - o.z), raw = jump > .8 ? 0 : jump / dt; o.copy(gp); const ps = a.spd || 0; a.spd = ps + (raw - ps) * (1 - exp(-12 * dt)); const acc = clamp((a.spd - ps) / dt, -20, 20);
  if (GAIT[n]) { const act = r.hold === 'pistol' || r.hold === 'rifle' || r.hold === 'shield', c = CLIPS[n === 'walk' && act ? 'swalk' : n === 'run' && act ? 'srun' : GAIT[n][0]], st = c.v * c.d * GAIT[n][1] * r.leg * r.root.scale.y, v = a.spd > .15 ? a.spd : RATE[n]; a.ph += dt * clamp(v / st, .7 / c.d, 2.1 / c.d); }
  if (a.was !== n) { a.at = 0; if (a.was !== undefined && C.ok) { a.from = Object.fromEntries(ALL.map(k => [k, r[k].quaternion.clone()])); a.fh = r.hips.position.clone(); a.ff = r.body.position.y; a.fw = C.wr; a.bt = 0; } a.was = n; } a.at += dt; a.bt = (a.bt ?? 9) + dt; const w = C.ok && a.from ? ease(a.bt / (BL[n] || .2)) : 1; C.ok = 1;
  const p = pose(a, n, n === 'shoot' ? a.t : a.at, time), h = p.h.clone().multiplyScalar(r.leg);
  if (p.plant && n !== 'die') { const y = min(footAt(p, r, 'L', h).F.y, footAt(p, r, 'R', h).F.y); h.y += -r.leg - y + p.plant; } h.y += r.hipY;
  // вес тела: наклон в поворот, рывок и торможение
  let q = a.dirT - a.dir; q = Math.atan2(sin(q), cos(q)); const turn = q * (1 - exp(-10 * dt)); a.dir += turn; a.g.rotation.y = a.dir; const sm = 1 - exp(-9 * dt); a.bank = (a.bank || 0) + (clamp(-turn / dt * a.spd * .012, -.2, .2) - (a.bank || 0)) * sm; a.lean = (a.lean || 0) + (clamp(acc * .012, -.16, .16) - (a.lean || 0)) * sm;
  const body = p.body || eq(0); if (n !== 'die') body.multiply(eq(a.lean, 0, a.bank)); if (n !== 'die') p.q.head.premultiply(eq(0, clamp(q * .5, -.6, .6)));
  p.q.body = body; p.q.hR ||= QN(); for (const k of ALL) w < 1 ? r[k].quaternion.slerpQuaternions(a.from[k], p.q[k], w) : r[k].quaternion.copy(p.q[k]);
  const wr = p.wr || 0, fy = p.fy || 0; if (w < 1) { r.hips.position.lerpVectors(a.fh, h, w); r.body.position.y = a.ff + (fy - a.ff) * w; C.wr = a.fw + (wr - a.fw) * w; } else { r.hips.position.copy(h); r.body.position.y = fy; C.wr = wr; }
  if (r.wp) r.wp.rotation.x = r.wkind === 'pistol' ? 0 : C.wr; C.ny = eu.setFromQuaternion(r.head.quaternion, 'YXZ').y; eu.order = 'XYZ';
  const v = n === 'run' ? 1 : n === 'sneak' ? .4 : 0; a.v = (a.v || 0) + (v - (a.v || 0)) * (1 - exp(-8 * dt)); for (const f of r.tick) f(time, a.v);
  if (r.weapon?.swing) r.weapon.swing.rotation.x = n === 'slash' ? a.t * 24 : sin(time * 3) * .6;
  if (r.dog) dogStep(a, r.dog, n, dt, time);
}
// собака: рысь по диагонали, лапы гнутся и отрываются от земли
function dogStep(a, d, n, dt, time) {
  const m = n === 'walk' || n === 'run' ? 1 : 0, run = n === 'run'; a.dm = (a.dm || 0) + (m - (a.dm || 0)) * (1 - exp(-8 * dt)); a.dp = (a.dp || 0) + dt * (run ? 14 : 8.2); const k = a.dm, off = run ? [0, .5, 3, 3.5] : [0, 3.14, 3.5, .36];
  d.legs.forEach((l, i) => { const u = a.dp + off[i], s = sin(u), c = cos(u), back = i > 1; l.rotation.x = (back ? .12 : -.02) + k * (-s * (run ? .75 : .42) + .04); d.low[i].rotation.x = (back ? -.12 : .02) + k * max(0, c) * (run ? 1.5 : .95) * (back ? .8 : 1); });
  const t = a.dp * 2; d.b.position.y = .5 + k * sin(t + .6) * (run ? .035 : .012); d.b.rotation.set(k * sin(run ? a.dp : t) * (run ? .1 : .015), 0, k * sin(a.dp) * .035); const al = n === 'alert' || n === 'shoot', br = al ? max(0, sin(time * 13)) : 0;
  d.head.rotation.set((al ? -.2 - br * .22 : -.05 + sin(time * 1.3) * .08) - k * sin(t) * .05, al ? 0 : scan(time, 2) * .5 * (1 - k * .6), al ? 0 : sin(time * .9) * .08); d.head.position.z = .27 + br * .03; d.tail.rotation.set(-.9 - (al ? .35 : 0), sin(time * (al ? 3 : 10)) * (al ? .12 : .45), 0); d.root.visible = n !== 'die';
}
