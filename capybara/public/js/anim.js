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
  // сковородка: замах над головой и удар сверху вниз
  pan: track([[0, { arx: -1.2, arz: -.4, erx: -1.2, wr: .4, alx: -.4, alz: .5, elx: -.9, llx: -.3, klx: .45, lrx: .2, krx: .35 }],
    [.13, { tx: -.2, ty: -.35, nx: .1, ny: .3, hy: .03, arx: -2.75, arz: -.25, erx: -1.05, wr: .5, alx: -1.35, alz: .3, elx: -.6, llx: -.55, klx: .7, lrx: .3, krx: .55 }],
    [.215, { tx: .32, ty: .2, nx: -.25, ny: -.15, arx: -1.35, arz: -.05, erx: -.2, wr: 1.55, alx: .35, alz: .6, elx: -.7, llx: -.95, klx: .85, lrx: .55, krx: .35 }],
    [.29, { tx: .5, ty: .3, nx: -.4, arx: -1.05, erx: -.25, wr: 1.6, llx: -1.02, klx: .98 }], [.36, { tx: .46, arx: -1.1, wr: 1.5 }],
    [.62, { tx: .14, ty: .05, nx: -.1, ny: 0, arx: -.5, arz: -.15, erx: -.8, wr: .7, llx: -.4, klx: .55, lrx: .25, krx: .4, alx: -.15, alz: .45, elx: -.6 }]]),
  // нунчаки: короткий удар и обратный хлёст
  nunchaku: track([[0, { ty: -.35, arx: -1.5, arz: -.7, erx: -1.3, wr: .6, alx: -.9, alz: .35, elx: -1.2, llx: -.25, klx: .45, lrx: .2, krx: .35 }],
    [.1, { ty: -.7, ny: .5, arx: -1.95, arz: -.95, erx: -1.35, wr: .3 }], [.2, { ty: .5, tx: .18, ny: -.35, arx: -1.5, arz: .35, erx: -.25, wr: 1.7, alx: -.5, llx: -.6, klx: .65, lrx: .4 }],
    [.27, { ty: .75, ny: -.5, arx: -1.35, arz: .8, erx: -.6, wr: 2.1 }], [.4, { ty: -.25, tx: .12, ny: .15, arx: -1.4, arz: -.65, erx: -.35, wr: 1.4, alx: -.8, elx: -1.3 }],
    [.62, { ty: -.1, tx: .06, ny: .05, arx: -.7, arz: -.4, erx: -1.1, wr: .8, llx: -.3, klx: .5, lrx: .2, krx: .35 }]]),
  // кунаи: бросок из-за плеча
  kunai: track([[0, { ty: -.4, arx: -1.9, arz: -.45, erx: -1.7, wr: .3, alx: -1.2, alz: .15, elx: -.3, llx: -.25, klx: .35, lrx: .25, krx: .4 }],
    [.09, { ty: -.65, tx: -.12, ny: .5, arx: -2.5, arz: -.5, erx: -1.85, wr: .1, alx: -1.45, elx: -.15, llx: -.6, klx: .6 }], [.17, { ty: .45, tx: .22, ny: -.35, arx: -1.6, arz: -.05, erx: -.1, wr: 1.7, alx: -.1, alz: .6, elx: -1, llx: -.8, klx: .7, lrx: .5, krx: .25 }],
    [.27, { ty: .7, tx: .36, ny: -.5, arx: -.75, arz: .35, erx: -.3, alx: .45, elx: -1.1 }], [.45, { ty: .25, tx: .16, ny: -.2, arx: -.35, arz: -.1, erx: -.9, wr: 1, alx: -.1, alz: .45, elx: -.7, llx: -.4, klx: .5, lrx: .3 }], [.62, { ty: 0, tx: .08, ny: 0, arx: -.3, arz: -.25, erx: -.9, wr: .6 }]]),
  // пистолет: вскинул, выстрелил, отдача
  pistol: track([[0, { arx: -.8, erx: -1.2, arz: -.1, alx: -.6, elx: -1.4, alz: .1, llx: -.2, klx: .3, lrx: .2, krx: .3, tx: .06 }],
    [.11, { arx: -1.42, arz: .2, erx: -.12, alx: -1.3, alz: -.42, elx: -.5, tx: .12, ty: -.1, ny: .08, nx: -.08, llx: -.4, klx: .5, lrx: .3 }], [.16, {}], [.2, { arx: -1.62, erx: -.32, tx: .02, nx: .02 }], [.32, { arx: -1.42, erx: -.12, tx: .12, nx: -.08 }], [.45, {}],
    [.62, { arx: -.6, arz: -.1, erx: -1, alx: -.3, alz: .3, elx: -.9, ty: 0, ny: 0, tx: .06, llx: -.2, klx: .3, lrx: .2 }]]),
  // удар охранника: замах и тычок сверху; попадание на .3 с
  bash: track([[0, { arx: -.6, arz: -.2, erx: -1.1 }], [.17, { ty: -.45, tx: -.1, ny: .35, arx: -2.35, arz: -.45, erx: -1.35 }], [.3, { ty: .4, tx: .34, ny: -.3, nx: -.2, arx: -1.15, arz: .15, erx: -.2 }], [.38, { ty: .5, tx: .4, arx: -.75, arz: .3, erx: -.35 }], [.62, { ty: 0, tx: .1, ny: 0, nx: 0, arx: -.5, arz: -.1, erx: -1 }]]),
  hit: track([[0, {}], [.06, { tx: -.42, ty: .4, nx: .3, hx: -.1, alx: -.6, alz: .9, elx: -.9, arx: .3, arz: -.8, erx: -.5, llx: -.3, klx: .3, lrx: .35, krx: .5 }], [.18, { tx: -.2, nx: -.35, llx: .1, klx: .4, lrx: -.4, krx: .5, alz: .6 }], [.34, { tx: .3, ty: .1, nx: -.2, alx: -.3, elx: -1, llx: -.35, klx: .6, lrx: .15, krx: .4 }]]),
  die: track([[0, { tx: .1 }], [.07, { tx: -.38, ty: .45, nx: .45, alx: -.9, alz: .7, elx: -.7, arx: -.5, arz: -.9, erx: -.7, llx: -.25, klx: .3, lrx: .25, krx: .3 }],
    [.24, { fall: -.34, roll: .05, tx: -.1, ty: .3, nx: -.35, alx: -1.35, alz: .9, elx: -.5, arx: -1.2, arz: -1, erx: -.4, llx: -.75, klx: 1.15, lrx: -.35, krx: 1.05, fy: .02 }],
    [.46, { fall: -1.32, fy: .19, tx: .12, nx: -.55, alx: -1.75, alz: .95, elx: -.35, arx: -1.6, arz: -1.1, llx: -1, klx: .75, lrx: -.6, krx: .5, roll: .1 }],
    [.55, { fall: -1.56, fy: .13, tx: -.1, nx: .2, alx: -.9, arx: -.7, wr: 1.4, llx: -.75, klx: .8, lrx: -.35 }], [.66, { fall: -1.47, fy: .18, tx: .06, nx: -.08, alx: -.35, alz: 1.45, arx: -.35, arz: -1.35, llx: -.5, klx: .95, lrx: -.2, krx: .25 }],
    [.86, { fall: -1.55, fy: .135, tx: 0, nx: .05, nz: .25, ny: .5, alx: .05, aly: .2, alz: 1.45, elx: -.15, arx: .12, ary: -.2, arz: -1.2, erx: -.12, wr: 1.95, llx: -.42, llz: .22, klx: .92, lrx: -.02, lrz: -.12, krx: .08 }]]),
  // удар в спину: выгибается, подламываются колени, падает вперёд лицом вниз
  dieF: track([[0, { tx: .05 }], [.07, { tx: -.4, hx: -.08, nx: -.45, alx: .55, alz: .75, elx: -.5, arx: .6, arz: -.8, erx: -.45, llx: -.12, klx: .3, lrx: .12, krx: .35 }],
    [.24, { fall: .3, tx: .12, hx: 0, nx: -.2, alx: -.9, alz: .6, elx: -.8, arx: -.7, arz: -.55, erx: -.9, llx: -.55, klx: 1.35, lrx: -.3, krx: 1.3, roll: -.04 }],
    [.45, { fall: 1.25, tx: .1, nx: -.45, alx: -2.1, alz: .55, elx: -.7, arx: -1.7, arz: -.6, erx: -.8, llx: -.25, klx: .9, lrx: -.1, krx: .8 }],
    [.54, { fall: 1.6, tx: -.12, nx: .1, wr: 1.4, klx: .55, krx: .7 }], [.64, { fall: 1.49, tx: .05, nx: -.1, alx: -2.5, arx: -1, llx: -.05, klx: .3, lrx: .02, krx: .5 }],
    [.86, { fall: 1.55, roll: 0, tx: 0, nx: -.1, ny: .85, nz: 0, alx: -2.65, alz: .55, elx: -.45, arx: -.12, arz: -.45, erx: -.3, wr: 1.95, llx: 0, llz: .14, klx: .06, lrx: -.12, lrz: -.12, krx: .3 }]]),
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
const GAIT = { walk: ['walk', 1], run: ['run', 1], sneak: ['swalk', 1.35], boxwalk: ['walk', .9], haul: ['swalk', 1] };
function pose(a, n, t, time) {
  const r = a.r, capy = r.kind === 'capy', gun = r.hold === 'rifle' || r.hold === 'shield', act = r.hold === 'pistol' || gun, al = n === 'alert' || n === 'shoot'; let p;
  if (TR[n]) { p = keyed((n === 'slash' && TR[r.wkind] || TR[n === 'die' && a.fwd ? 'dieF' : n])(t), r); if (n === 'grab' && t > .8) { const b = sin((t - .8) * 5); pre(p, 'torso', eq(0, 0, b * .05)); pre(p, 'head', eq(0, 0, -b * .08)); } }
  else if (n === 'crouch') { p = sample('sidle', time / 2.4); stance(p, r, .42, .55, .02); pre(p, 'torso', eq(.42)); pre(p, 'head', eq(-.4)); mix(p, 'aL', eq(-.75, 0, .25), .85); mix(p, 'aR', eq(-.75, 0, -.25), .85); mix(p, 'eL', eq(-1.35), .85); mix(p, 'eR', eq(-1.35), .85); p.wr = 1.2; }
  else if (n === 'hold') { p = sample('sidle', time / 2.4); stance(p, r, .2, .8, .035); const b = sin(time * 3.1); p.q.torso = eq(.52 + b * .025); p.q.head = eq(-.3 + b * .02, sin(time * .9) * .5); }
  else if (n === 'win') { const u = t * 1.9 % 1, j = u < .55 ? sin(u / .55 * Math.PI) : 0, sq = u >= .55 ? sin((u - .55) / .45 * Math.PI) : 0, sd = Math.floor(t * 1.9) % 2 ? 1 : -1; p = keyed({ tx: sq * .25 - j * .12, tz: sd * j * .1, ty: sd * j * .25, nx: -.2 - j * .15, arx: -2.75 + sq * .9, alx: -1.2 + sq * .5 - j * .5, elx: -1.5, erx: -.3 - sq * .8, arz: -.3, alz: .5, llx: -sq * .75 - j * (sd > 0 ? .7 : 0), lrx: -sq * .75 - j * (sd < 0 ? .7 : 0), klx: sq * 1.4 + j * (sd > 0 ? 1.2 : .1), krx: sq * 1.4 + j * (sd < 0 ? 1.2 : .1), wr: 1.5, hy: j * .2 }, r); }
  else if (GAIT[n]) { const [c] = GAIT[n]; p = sample(n === 'walk' && act ? 'swalk' : n === 'run' && act ? 'srun' : c, a.ph);
    if (n === 'sneak') { stance(p, r, .22, 1.55, .01); pre(p, 'torso', eq(.36)); pre(p, 'head', eq(-.3, sin(time * 1.1 + a.seed) * .28)); mix(p, 'aL', eq(-.7, 0, .34), .62); mix(p, 'eL', eq(-1.3), .7); mix(p, 'aR', eq(.5, 0, -.42), .62); mix(p, 'eR', eq(-.55), .7); p.wr = 2.6; }
    if (n === 'haul') { const q = a.ph * 6.283; stance(p, r, .2, .8, .035); p.q.torso = eq(.5 + sin(q * 2) * .07, sin(q) * .12, sin(q) * .06); p.q.head = eq(-.24, (a.D?.side || 1) * -(.55 + sin(time * 1.1) * .5), 0); }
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
  // удар дубинкой, фонарём или лупой накладывается поверх стойки
  if (!capy && !p.keyed && a.mt < .62) { const o = TR.bash(a.mt), w = min(1, a.mt / .06, (.62 - a.mt) / .16); mix(p, 'torso', eq(o.tx, o.ty), w); mix(p, 'head', eq(o.nx, o.ny), w); mix(p, 'aR', eq(o.arx, 0, o.arz), w); mix(p, 'eR', eq(o.erx), w); }
  if (capy && r.wkind === 'pistol' && !p.keyed && n !== 'haul' && n !== 'hold') { p.q.aR = eq(-.4, 0, -.12); p.q.eR = eq(-1); }
  return p;
}
// ---------- земля под ногами ----------
// один раз на персонажа и состояние: длина шага, которую ноги проходят на самом деле, и высота подошвы
const CAL = {}, SOLE = [V(0, -1, -.045), V(0, -1, .15)], sole = (r, q, F) => { const s = r.kind === 'capy' ? .078 : .08; let y = 9; for (const o of SOLE) { const v = V(0, -s, o.z).applyQuaternion(q); y = min(y, v.y); } return F.y + y; };
function cal(a, n) {
  const r = a.r, k = r.key + n; if (CAL[k]) return CAL[k]; const N = 40, S = [[], []], ph = a.ph, mt = a.mt; a.mt = 9; let y0 = 9;
  for (let i = 0; i < N; i++) { a.ph = i / N; const p = pose(a, n, 0, 0), h = p.h.clone().multiplyScalar(r.leg); ['L', 'R'].forEach((s, j) => { const f = footAt(p, r, s, h), y = sole(r, f.q, f.F); S[j].push([y, f.F.z]); }); }
  const Y = S.flat().map(q => q[0]).sort((a, b) => a - b); y0 = Y[Math.floor(Y.length * (n === 'run' ? .1 : .16))];
  a.ph = ph; a.mt = mt; let d = 0, c = 0; const on = S.map(s => s.map((q, i) => { const e = s[(i + 1) % N]; if (q[0] < y0 + .035 && e[0] < y0 + .035 && e[1] < q[1]) { d += q[1] - e[1]; c++; return true; } return false; }));
  return CAL[k] = { y0, on, S: max(.2, c ? d / c * N : 1) };
}
const step0 = () => ({ x: 0, z: 0, ox: 0, oz: 0, w: 0, dw: 0, on: false, u: 1 }), qs = QN();
// ступня, вставшая на пол, держит своё место; при повороте на месте ноги переступают по очереди
function plant(a, dt, gait, moved) {
  const still = !gait, r = a.r, s = a.g.scale, gp = a.g.position, c = cos(a.dir), d = sin(a.dir), B = r.body.quaternion, Bi = B.clone().invert(), fy = r.body.position.y, l = r.leg / 2, ft = a.ft ||= [step0(), step0()]; if (moved > .8) ft.forEach(f => Object.assign(f, step0()));
  ['L', 'R'].forEach((k, j) => {
    const f = ft[j], Q = r.hips.quaternion, H = r['l' + k].position.clone().applyQuaternion(Q).add(r.hips.position), q1 = Q.clone().multiply(r['l' + k].quaternion), D1 = V(0, -l, 0).applyQuaternion(q1), q2 = q1.clone().multiply(r['k' + k].quaternion), D2 = V(0, -l, 0).applyQuaternion(q2), F = H.clone().add(D1).add(D2), q3 = q2.clone().multiply(r['f' + k].quaternion);
    const L = F.clone().applyQuaternion(B); L.y += fy; const y = sole(r, B.clone().multiply(q3), L), wx = gp.x + c * s.x * L.x + d * s.z * L.z, wz = gp.z - d * s.x * L.x + c * s.z * L.z; let lift = 0;
    if (f.u < 1) { f.u = min(1, f.u + dt / .24); const e = 1 - ease(f.u); f.ox = f.o0 * e; f.oz = f.o1 * e; f.dw = f.d0 * e; lift = sin(f.u * Math.PI) * .075; f.on = false; }
    else if (gait ? gait.on[j][Math.floor(((a.ph % 1) + 1) % 1 * 40)] && y < .07 : y < (f.on ? .05 : .03)) { if (!f.on) { f.on = true; f.x = wx + f.ox; f.z = wz + f.oz; f.w = a.dir + f.dw; } f.ox = f.x - wx; f.oz = f.z - wz; f.dw = Math.atan2(sin(f.w - a.dir), cos(f.w - a.dir));
      const m = hypot(f.ox, f.oz), lim = still ? .3 : .2; if (still && (m > .1 || abs(f.dw) > .42) && ft[1 - j].u >= 1) { f.u = 0; f.o0 = f.ox; f.o1 = f.oz; f.d0 = f.dw; } if (m > lim) { f.ox *= lim / m; f.oz *= lim / m; f.x = wx + f.ox; f.z = wz + f.oz; } if (abs(f.dw) > .7) { f.dw = clamp(f.dw, -.7, .7); f.w = a.dir + f.dw; } }
    else { f.on = false; const e = exp(-13 * dt); f.ox *= e; f.oz *= e; f.dw *= e; }
    const up = max(lift, -y); if (hypot(f.ox, f.oz) < .002 && abs(f.dw) < .01 && up < .003) return;
    const P = V(L.x + (c * f.ox - d * f.oz) / s.x, L.y + up - fy, L.z + (d * f.ox + c * f.oz) / s.z).applyQuaternion(Bi), n = P.clone().sub(H), m = clamp(n.length(), .1, r.leg * .999); n.normalize(); const pole = V(0, 0, 1).applyQuaternion(q1); pole.addScaledVector(n, -pole.dot(n)).normalize(); const co = m / r.leg, J = n.clone().multiplyScalar(co).addScaledVector(pole, Math.sqrt(1 - co * co)), E = n.clone().multiplyScalar(m).addScaledVector(J, -l).normalize();
    q1.premultiply(qs.setFromUnitVectors(D1.normalize(), J)); q2.premultiply(qs.setFromUnitVectors(D2.normalize(), E)); q3.premultiply(eq(0, f.dw)); r['l' + k].quaternion.copy(Q).invert().multiply(q1); r['k' + k].quaternion.copy(q1).invert().multiply(q2); r['f' + k].quaternion.copy(q2).invert().multiply(q3);
  });
}
// падение: тело всегда лежит на самой низкой точке, не висит и не проваливается
// опорные точки берутся с самой модели: крайние вершины каждой кости, без ножен, ранца и того, что в руках
const LIE = {}, support = r => LIE[r.key] ||= (() => {
  const g = r.mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, back = r.kind === 'capy' ? -.23 : -.19, best = {}, own = r.bones.map(b => ALL.find(k => r[k] === b)), D = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) D.push([x, y, z]);
  for (let i = 0; i < P.count; i++) { const b = I.getX(i), n = own[b]; if (!n || n === 'hR' || W.getX(i) < .55 || P.getZ(i) < back) continue; D.forEach((d, k) => { const v = d[0] * P.getX(i) + d[1] * P.getY(i) + d[2] * P.getZ(i), q = b * 32 + k; if (!best[q] || v > best[q][0]) best[q] = [v, i]; }); }
  const all = [...new Set(Object.values(best).map(q => q[1]))]; all.body = all.filter(i => !/^[ae]/.test(own[I.getX(i)])); return all; })();
const vl = V();
function lie(r, limp) { const b = r.body; b.position.y = 0; r.root.updateMatrixWorld(true); let y = 9; const sy = r.root.scale.y, y0 = r.root.position.y; const S = support(r); for (const i of limp ? S.body : S) y = min(y, r.mesh.getVertexPosition(i, vl).applyMatrix4(r.mesh.matrixWorld).y - y0); b.position.y = -y / sy; }
// ---------- кадр ----------
const BL = { slash: .06, die: .05, hit: .05, shoot: .1, run: .16, alert: .2, sneak: .24, idle: .28, haul: .3, hold: .3 }, RATE = { walk: 1.15, run: 4, sneak: 1.5, boxwalk: 1.2, haul: 1.4 };
export function animate(a, dt, time) {
  const r = a.r, C = r.cur; let n = a.anim; dt = max(dt, 1e-4); a.t += dt;
  // настоящая скорость по земле: ноги шагают ровно настолько, насколько персонаж сдвинулся
  const gp = a.g.position, o = a.last ||= gp.clone(), jump = hypot(gp.x - o.x, gp.z - o.z), raw = jump > .8 ? 0 : jump / dt; o.copy(gp); const ps = a.spd || 0; a.spd = ps + (raw - ps) * (1 - exp(-12 * dt)); const acc = clamp((a.spd - ps) / dt, -20, 20);
  let back = 1; if (a.D && (n === 'idle' || n === 'sneak' || n === 'run' || n === 'crouch')) { const D = a.D; if (D.go < 1) n = 'sneak'; else if (a.drag === D.b) { n = a.spd > (a.was === 'haul' ? .15 : .3) ? 'haul' : 'hold'; back = -1; } }
  if (GAIT[n]) { const act = r.hold === 'pistol' || r.hold === 'rifle' || r.hold === 'shield', c = CLIPS[n === 'walk' && act ? 'swalk' : n === 'run' && act ? 'srun' : GAIT[n][0]], st = cal(a, n).S * r.root.scale.z, v = a.spd > .15 ? a.spd : RATE[n]; a.ph += back * dt * clamp(v / st, .5 / c.d, 2.6 / c.d); }
  if (a.was !== n) { a.at = 0; if (a.was !== undefined && C.ok) { a.from = Object.fromEntries(ALL.map(k => [k, r[k].quaternion.clone()])); a.fh = r.hips.position.clone(); a.ff = r.body.position.y; a.fw = C.wr; a.bt = 0; } a.was = n; } a.at += dt; a.bt = (a.bt ?? 9) + dt; const w = C.ok && a.from ? ease(a.bt / (BL[n] || .2)) : 1; C.ok = 1;
  a.mt = n === 'shoot' && r.hold !== 'rifle' && r.hold !== 'pistol' && r.kind !== 'capy' && a.t <= dt * 1.5 ? 0 : (a.mt ?? 9) + dt;
  const p = pose(a, n, n === 'shoot' ? a.t : a.at, time), h = p.h.clone().multiplyScalar(r.leg);
  if (GAIT[n]) h.y -= cal(a, n).y0; else { const f = footAt(p, r, 'L', h), g = footAt(p, r, 'R', h); h.y += (p.plant || 0) - min(sole(r, f.q, f.F), sole(r, g.q, g.F)); }
  // вес тела: наклон в поворот, рывок и торможение
  let q = a.dirT - a.dir; q = Math.atan2(sin(q), cos(q)); const turn = q * (1 - exp(-10 * dt)); a.dir += turn; a.g.rotation.y = a.dir; const sm = 1 - exp(-9 * dt); a.bank = (a.bank || 0) + (clamp(-turn / dt * a.spd * .012, -.2, .2) - (a.bank || 0)) * sm; a.lean = (a.lean || 0) + (clamp(acc * .012, -.16, .16) - (a.lean || 0)) * sm;
  const body = p.body || eq(0); if (n !== 'die') body.multiply(eq(a.lean, 0, a.bank)); if (n !== 'die' && back > 0) p.q.head.premultiply(eq(0, clamp(q * .5, -.6, .6)));
  p.q.body = body; p.q.hR ||= QN(); for (const k of ALL) w < 1 ? r[k].quaternion.slerpQuaternions(a.from[k], p.q[k], w) : r[k].quaternion.copy(p.q[k]);
  const wr = p.wr || 0, fy = p.fy || 0; if (w < 1) { r.hips.position.lerpVectors(a.fh, h, w); r.body.position.y = a.ff + (fy - a.ff) * w; C.wr = a.fw + (wr - a.fw) * w; } else { r.hips.position.copy(h); r.body.position.y = fy; C.wr = wr; }
  if (n === 'die') { if (r.sB) dropShield(r, 0); lie(r); if (r.sB) dropShield(r, ease(clamp((a.t - .1) / .5, 0, 1))); } else if (r.sB && r.sB.userData.q) dropShield(r, 0); if (n !== 'die') r.sB?.scale.setScalar(1); if (n === 'die') ; else if (n !== 'win') plant(a, dt, GAIT[n] && cal(a, n), jump);
  if (r.wp && !r.stowed) r.wp.rotation.x = r.wkind === 'pistol' ? 0 : C.wr; C.ny = eu.setFromQuaternion(r.head.quaternion, 'YXZ').y; eu.order = 'XYZ';
  const v = n === 'run' ? 1 : n === 'sneak' ? .4 : 0; a.v = (a.v || 0) + (v - (a.v || 0)) * (1 - exp(-8 * dt)); for (const f of r.tick) f(time, a.v); if (n === 'die' && r.drones) r.drones.forEach((d, i) => { const u = max(0, a.t - .25 - i * .18), T0 = .62, y = u < T0 ? 1.72 - 1.66 / (T0 * T0) * u * u : .06 + abs(sin((u - T0) * 9)) * .3 * exp(-(u - T0) * 5); d.position.y = y / r.root.scale.y * 1.1; d.rotation.set(min(u, .8) * .25, 0, (i ? 1 : -1) * min(u * 1.6, .35) * (u < T0 ? 1 : .6)); });
  if (r.wp) r.wp.visible = !(n === 'slash' && r.wkind === 'kunai' && a.t > .17 && a.t < .52);
  if (r.weapon?.swing) r.weapon.swing.rotation.x = n === 'slash' ? a.t * 24 : sin(time * 3) * .6;
  if (r.dog) dogStep(a, r.dog, n, dt, time); if (a.D) carry(a, dt);
}
// ---------- капибара тащит тело ----------
// Берёт под мышки, пятится, тело едет за ней на пятках: голова болтается, руки висят, ноги запаздывают на поворотах.
const wrp = q => Math.atan2(sin(q), cos(q)), BL2 = ['hips', 'torso', 'head', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'fL', 'lR', 'kR', 'fR', 'body'];
export const chestOf = b => { const k = (b.fwd ? -1.42 : 1.42) * b.g.scale.y; return { x: b.g.position.x - sin(b.dir) * k, z: b.g.position.z - cos(b.dir) * k }; };
// сколько до лежащего тела: от ступней до плеч
export function bodyDist(b, p) { const c = chestOf(b), q = b.g.position, ex = c.x - q.x, ez = c.z - q.z, u = clamp(((p.x - q.x) * ex + (p.z - q.z) * ez) / (ex * ex + ez * ez), 0, 1); return hypot(p.x - q.x - ex * u, p.z - q.z - ez * u); }
// Тело для столкновений: спина и ноги, два звена с шарниром в тазу. В тесноте ноги сходятся вместе и сгибаются в коленях.
const HIP = 1.09, LEG = 1.07, TOE = .1, segL = [], pdist = (x, z, s) => { const ex = s.x1 - s.x0, ez = s.z1 - s.z0, u = clamp(((x - s.x0) * ex + (z - s.z0) * ez) / (ex * ex + ez * ez || 1), 0, 1); return hypot(x - s.x0 - ex * u, z - s.z0 - ez * u); }, side3 = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
// насколько полоса толщиной r от (ax,az) до (bx,bz) заходит в стены: 0 и меньше значит свободно
function dig(ax, az, bx, bz, r) { let m = -9; const L = { x0: ax, z0: az, x1: bx, z1: bz }; for (const s of segL) { const c = side3(ax, az, bx, bz, s.x0, s.z0) * side3(ax, az, bx, bz, s.x1, s.z1) < 0 && side3(s.x0, s.z0, s.x1, s.z1, ax, az) * side3(s.x0, s.z0, s.x1, s.z1, bx, bz) < 0; const d = c ? -.3 : min(pdist(ax, az, s), pdist(bx, bz, s), pdist(s.x0, s.z0, L), pdist(s.x1, s.z1, L)); m = max(m, r - d); } return m; }
function digBody(x, z, ph, ps, ln, wd) { const hx = x + sin(ph) * HIP, hz = z + cos(ph) * HIP, l = LEG * ln + TOE; return max(dig(x + sin(ph) * .66, z + cos(ph) * .66, hx, hz, .24), dig(hx, hz, hx + sin(ps) * l, hz + cos(ps) * l, .2 + .1 * wd)); }
const nearBody = (near, x, z) => { near(x, z, 2.7, segL); let k = 0; for (const s of segL) if (!s.open && !s.door) segL[k++] = s; segL.length = k; };
// пробы вокруг прошлой позы, от самых незаметных к заметным
const TRY = []; for (const i of [-6, -3, -1, 0, 1, 3, 6]) for (const j of [-9, -5, -2, 0, 2, 5, 9]) for (const f of [0, .08, -.05]) for (const w of [0, -1]) TRY.push({ p: i * .035, s: j * .05, f, w, c: abs(i) * .05 + abs(j) * .05 + abs(f) * 1.1 - w * .12 }); TRY.sort((a, b) => a.c - b.c);
function settle(D, x, z, tol) { let best = null, bd = 9; for (const t of TRY) { const ph = D.ph + t.p, ps = D.ps + t.s, ln = D.ln - t.f, wd = max(0, D.wd + t.w); if (ln < .4 || ln > 1 || abs(wrp(ps - ph)) > 1.25) continue; const d = digBody(x, z, ph, ps, ln, wd); if (d <= tol) return { ph, ps, ln, wd, d }; if (d < bd - .004) { bd = d; best = { ph, ps, ln, wd, d }; } } return best; }
// куда упасть, чтобы не лечь сквозь стену или предмет: ближайшее к dir свободное направление
export function fallDir(near, x, z, dir) { nearBody(near, x, z); let best = dir, bd = 9; for (let i = 0; i < 25; i++) { const a = dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, d = max(0, dig(x, z, x - sin(a) * 2.05, z - cos(a) * 2.05, .27)); if (d < bd - .02) { bd = d; best = a; } if (d <= 0) break; } return best; }
// зовёт игра каждый кадр, пока hero.drag: mx,mz направление шага (или 0), v скорость, push выталкивает точку из стен, near даёт ближние стены
export function dragStep(a, dt, mx, mz, v, push, near) {
  const b = a.drag, p = a.g.position; let D = a.D;
  if (!D || D.b !== b) { if (D) endDrag(a); b.deadT = max(b.deadT, 3); let rest = b.held;
    if (!rest) { const o = fromKeys(TR[b.fwd ? 'dieF' : 'die'](9), b.r); rest = { ...o.q, body: o.body }; }
    // лежит лицом вниз: разворачиваем отсчёт на полкруга, вид не меняется, а при подъёме тело перекатывается на спину
    if (b.fwd) { b.fwd = 0; b.turned = 1; if (b.r.dog && b.r.dog.root.parent === b.g) a.g.parent.attach(b.r.dog.root); b.dir = b.dirT = b.g.rotation.y = b.dir + Math.PI; rest = { ...rest, body: eq(0, Math.PI, 0).multiply(rest.body) }; b.r.body.quaternion.copy(rest.body); }
    D = a.D = { b, near, jam: 0, ps: b.dir, ln: b.ln || 1, wd: 1, go: 0, t: 0, k: 0, ph: b.dir, lag: b.dir, lag2: b.dir, w: 0, rest: { ...rest }, side: 1 }; if (b.r.dog && b.r.dog.root.parent === b.g) a.g.parent.attach(b.r.dog.root); }
  if (D.go < 1) { // обходит тело к голове
    D.t += dt; const c = chestOf(b), fx = sin(D.ph), fz = cos(D.ph), rx = p.x - c.x, rz = p.z - c.z, al = rx * fx + rz * fz, sd = rx * fz - rz * fx, s = sd < 0 ? -1 : 1; let tx = c.x - fx * .78, tz = c.z - fz * .78; if (al > -.25 && abs(sd) < 1.2) { tx = c.x + fz * s * .85 - fx * .55; tz = c.z - fx * s * .85 - fz * .55; }
    const dx = tx - p.x, dz = tz - p.z, l = hypot(dx, dz), m = min(l, 3.4 * dt); if (l > 1e-4) { p.x += dx / l * m; p.z += dz / l * m; push(p, .4); } a.dirT = l > .35 ? Math.atan2(dx, dz) : D.ph; if ((l < .12 && al <= -.25 && abs(wrp(D.ph - a.dir)) < .6) || D.t > 1.1) { D.go = 1; if (D.t > 1.1) D.ph = Math.atan2(c.x - p.x, c.z - p.z); D.ps = D.ph; D.x = p.x; D.z = p.z; } return; }
  D.k = min(1, D.k + dt / .42); if (D.k === 1 && b.turned) { b.turned = 0; const o = fromKeys(TR.die(9), b.r); D.rest = { ...o.q, body: o.body }; } let rate = 0;
  if (mx || mz) { const e = wrp(Math.atan2(-mx, -mz) - D.ph), q = min(abs(e), 1.3); rate = sin(q) * (e < 0 ? -1 : 1) * v * 1.35; const slow = clamp((abs(e) - .5) * .5, 0, .6) + (1 - ease(D.k)) * .9 - (.24 * sin(a.ph * 12.57)); p.x -= mx * v * dt * min(1, slow); p.z -= mz * v * dt * min(1, slow); if (abs(e) > .3) D.side = e < 0 ? -1 : 1; }
  D.w += (rate - D.w) * (1 - exp(-7 * dt)); nearBody(near, p.x, p.z);
  // куда поза хочет сама: ноги тянутся за спиной и распрямляются
  const ph = D.ph + D.w * dt, ps = D.ps + wrp(ph + clamp(wrp(D.lag - ph), -.6, .6) - D.ps) * (1 - exp(-9 * dt)), ln = min(1, D.ln + 1.6 * dt), wd = min(1, D.wd + 2.5 * dt), take = o => { D.ph = o.ph; D.ps = o.ps; D.ln = o.ln; D.wd = o.wd; };
  const free = digBody(p.x, p.z, ph, ps, ln, wd) <= 0; if (free) D.esc = 0; else if (D.jam > .8) D.esc = 1;
  if (free || D.esc) { take({ ph, ps, ln, wd }); D.jam = max(0, D.jam - dt * 2); }
  else if (digBody(p.x, p.z, ph, D.ps, D.ln, D.wd) <= 0) D.ph = ph;
  else { // упёрлись: ищем ближайшую свободную позу, не вышло — скользим вдоль стены или стоим
    const x = p.x, z = p.z, go = hypot(x - D.x, z - D.z), tol = clamp((D.jam - .35) * .9, 0, .6); let o = null; for (const [i, j] of [[x, z], [x, D.z], [D.x, z], [D.x, D.z]]) { const e = settle(D, i, j, tol); if (e && (!o || e.d < o.d - .003)) { o = e; o.x = i; o.z = j; } if (o && o.d <= tol) break; }
    if (o) { take(o); p.x = o.x; p.z = o.z; D.jam = hypot(o.x - D.x, o.z - D.z) < go * .3 ? D.jam + dt : tol && o.d > 0 ? D.jam : max(0, D.jam - dt * .5); } D.w *= .5; }
  D.x = p.x; D.z = p.z;
  a.dirT = D.ph + D.side * .22;
}
function endDrag(a) { const D = a.D; if (!D) return; a.D = null; stow(a.r, 0); D.b.held = D.rest; D.b.ln = D.ln; }
function stow(r, k) { if (!r.wp) return; const on = k > .35, w = r.wp; if (on !== !!r.stowed) { r.stowed = on; (on ? r.torso : r.hR).add(w); w.position.set(0, 0, 0); w.rotation.set(0, 0, 0); if (on) { w.position.set(.2, .5, -.27); w.rotation.set(1.9, 0, -.62, 'ZXY'); if (r.wkind === 'pistol') { w.position.set(-.24, .02, .03); w.rotation.set(0, 0, 0); } else if (r.wkind === 'kunai') w.position.set(.1, .3, -.27); } } }
const tw = V();
function carry(a, dt) {
  const D = a.D, b = D.b, r = a.r, br = b.r, p = a.g.position, q = b.g.position; if (a.drag !== b) { D.k -= dt / .34; if (D.k <= 0 || !b.g.visible || a.anim === 'die') { D.k = 0; pose0(D); lie(br, 1); endDrag(a); return; } } if (D.go < 1) return;
  const k = ease(D.k), mv = clamp(a.spd / 1.5, 0, 1), st = a.ph * 12.57; D.lag += wrp(D.ph - D.lag) * (1 - exp(-5 * dt)); D.lag2 += wrp(D.lag - D.lag2) * (1 - exp(-6 * dt)); const l1 = clamp(wrp(D.lag - D.ph), -.6, .6), l2 = clamp(wrp(D.lag2 - D.lag), -.5, .5), sw = sin(st / 2) * mv, jolt = sin(st) * mv;
  const g = wrp(D.ps - D.ph), fold = Math.acos(clamp(D.ln, .3, 1)), nar = (1 - D.wd) * .11, leg = (x, y, z) => eq(0, 0, g + sw * .04).multiply(eq(x - fold, y, z)); const Q = { body: eq(-1.5, 0, 0), hips: eq(.2 + jolt * .02, 0, sw * .04), torso: eq(.5 + jolt * .035, sw * .05, l1 * .25 + sw * .035), head: eq(.95 + jolt * .1, .2 + sw * .12, .28 + sw * .14 - l1 * .3), aL: eq(.42 + jolt * .05, 0, .5 + sw * .08 + l1 * .4), aR: eq(.36 + jolt * .05, 0, -.5 + sw * .08 + l1 * .4), eL: eq(-.3 - jolt * .06), eR: eq(-.22 - jolt * .06), lL: leg(-.22, .2, .1 - nar), lR: leg(-.25, -.25, -.12 + nar), kL: eq(.12 + abs(l2) * .3 + fold * 2, 0, l2 * .15), kR: eq(.2 + abs(l2) * .3 + fold * 2, 0, l2 * .15), fL: eq(.35, 0, .1), fR: eq(.4, 0, -.15) };
  if (a.drag !== b && !D.off) { D.off = 1; for (const n of ['lL', 'lR', 'kL', 'kR', 'fL', 'fR']) D.rest[n] = br[n].quaternion.clone(); }
  for (const n of BL2) br[n].quaternion.slerpQuaternions(D.rest[n], Q[n], k); if (br.hR) br.hR.scale.setScalar(max(.001, 1 - k)); if (br.sB) br.sB.scale.setScalar(max(.001, 1 - k)); stow(r, D.k);
  b.dir = b.dirT = b.g.rotation.y = D.ph; lie(br, 1); br.root.updateMatrixWorld(true); r.root.updateMatrixWorld(true);
  if (a.drag === b) { br.torso.localToWorld(tw.set(0, .46, 0)); const hx = p.x + sin(D.ph) * .69, hz = p.z + cos(D.ph) * .69, e = D.k < 1 ? 1 - exp(-(4 + 22 * k) * dt) : 1; q.x += (hx - tw.x) * e; q.z += (hz - tw.z) * e; br.root.updateMatrixWorld(true); }
  else { br.head.localToWorld(tw.set(0, .2, 0)); const m = (tw.x - p.x) * sin(D.ph) + (tw.z - p.z) * cos(D.ph); if (m < .62 && m > -.4) { const e = (.62 - m) * (1 - exp(-14 * dt)), x = D.x + sin(D.ph) * e, z = D.z + cos(D.ph) * e; nearBody(D.near, x, z); if (digBody(x, z, D.ph, D.ps, D.ln, D.wd) <= .02) { D.x = x; D.z = z; q.x += sin(D.ph) * e; q.z += cos(D.ph) * e; } } }
  // кисти держат ровно под мышками
  const L = r.arm / 2; for (const [n, s] of [['L', 1], ['R', -1]]) { br['a' + n].getWorldPosition(tw); const o = br.torso.localToWorld(V(s * .165, .37, .03)); tw.lerp(o, .8); r.torso.worldToLocal(tw); const [u, e] = bend(r['a' + n].position, tw, L, L + .06, V(s * .75, -.1, -.65), 1); r['a' + n].quaternion.slerp(u, k); r['e' + n].quaternion.slerp(u.clone().invert().multiply(e), k); }
}
function pose0(D) { for (const n of BL2) D.b.r[n].quaternion.copy(D.rest[n]); }
// щит падает плашмя рядом с телом, k — насколько упал
const sq0 = QN(), sp0 = V();
function dropShield(r, k) {
  const o = r.sB, u = o.userData; if (!u.q) { u.q = o.quaternion.clone(); u.p = o.position.clone(); } o.quaternion.copy(u.q); o.position.copy(u.p); if (!k) return;
  r.root.updateMatrixWorld(true); const Q = eq(-Math.PI / 2, 0, .25), pt = V(-.16, -.12, .3).applyQuaternion(Q).multiplyScalar(-1).add(V(.78, .045, r.fwd ? .75 : -.75)); r.root.localToWorld(pt); r.eL.worldToLocal(pt);
  r.root.getWorldQuaternion(sq0).multiply(Q); const e = r.eL.getWorldQuaternion(QN()).invert().multiply(sq0); o.quaternion.slerp(e, k); o.position.lerp(sp0.copy(pt), k);
}
// собака: рысь по диагонали, шаг по настоящей скорости; рвётся с поводка, а без хозяина ложится
function dogStep(a, d, n, dt, time) {
  const at = d.root.parent === a.r.root, die = n === 'die', m = !die && a.spd > .2 ? 1 : 0, rn = a.run2 = (a.run2 || 0) + ((n === 'run' ? 1 : 0) - (a.run2 || 0)) * (1 - exp(-8 * dt)), run = rn > .5; a.dm = (a.dm || 0) + (m - (a.dm || 0)) * (1 - exp(-8 * dt)); const amp = .42 + rn * .33; a.dp = (a.dp || 0) + dt * clamp(a.spd * 3.14 / (2 * amp * .47 * 1.22), 3, 17); const k = a.dm, L = a.dl = (a.dl || 0) + ((die ? 1 : 0) - (a.dl || 0)) * (1 - exp(-(die ? 4.5 : 9) * dt)), z = ease(L);
  const mix1 = (x, y) => x + (y - x) * z, hit = a.mt < .6 ? sin(clamp(a.mt / .6, 0, 1) * Math.PI) : 0;
  d.legs.forEach((l, i) => { const back = i > 1, f = (o0, o1) => { const u = a.dp + o0 + (o1 - o0) * rn; return u; }, u = f([0, 3.14, 3.14, 0][i] + (back ? .36 : 0), [0, .5, 3, 3.5][i]), s = sin(u), c = cos(u); l.rotation.x = mix1((back ? .12 : -.02) + k * (-s * amp + .04) + hit * (back ? .5 : -.9), back ? -1.25 : -1.42); d.low[i].rotation.x = mix1((back ? -.12 : .02) + k * max(0, c) * (.95 + rn * .55) * (back ? .8 : 1) + hit * (back ? -.3 : .5), back ? 2.55 : -.08); l.rotation.z = z * (i % 2 ? -.12 : .12); });
  const t = a.dp * 2; d.b.position.y = mix1(.5 + k * sin(t + .6) * (.012 + rn * .023) + hit * .1, .165); d.b.rotation.set(k * sin(run ? a.dp : t) * (.015 + rn * .085) - hit * .28, 0, k * sin(a.dp) * .035); const al = n === 'alert' || n === 'shoot', br = al ? max(0, sin(time * 13)) : 0;
  d.head.rotation.set(mix1((al ? -.2 - br * .22 : -.05 + sin(time * 1.3) * .08) - k * sin(t) * .05 - hit * .2, .34), mix1(al ? 0 : scan(time, 2) * .5 * (1 - k * .6), .25), mix1(al ? 0 : sin(time * .9) * .08, .1)); d.head.position.z = .27 + br * .03 + hit * .04; d.tail.rotation.set(mix1(-.9 - (al ? .35 : 0), -.25), sin(time * (al ? 3 : 10)) * (al ? .12 : .45) * (1 - z), 0);
  if (at) { const o = d.home ||= d.root.position.clone(); a.dy = (a.dy ?? a.dir) + wrp(a.dir - (a.dy ?? a.dir)) * (1 - exp(-6 * dt)); d.root.rotation.y = clamp(wrp(a.dy - a.dir), -.7, .7) - hit * .5; d.root.position.set(o.x - hit * .3, 0, o.z + hit * .5); }
  a.r.leash?.(z);
}
