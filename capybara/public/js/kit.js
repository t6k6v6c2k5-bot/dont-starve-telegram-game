// Персонажи: геометрия, риг и анимации. Всё нарисовано кодом, без внешних моделей.
import * as T from './three.module.min.js';
export { T };
let SEG = [30, 22]; export const setSeg = (a, b) => { SEG = [a, b]; };
const mats = {};
export const M = (c, o) => { const k = c + JSON.stringify(o || 0); return mats[k] ||= new T.MeshStandardMaterial({ color: c, roughness: .72, ...o }); };
export const glow = (c, i = 1.6) => M(c, { emissive: c, emissiveIntensity: i });
const S = Math.sign, P = Math.pow, A = Math.abs, sin = Math.sin, cos = Math.cos, max = Math.max;

// Суперэллипсоид: p=2 шар, p=4+ скруглённый кубик
export function sq(w, h, d, p = 2.6, f) {
  const g = new T.SphereGeometry(1, ...SEG), a = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), m = new T.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    v.multiplyScalar(1 / P(P(A(v.x), p) + P(A(v.y), p) + P(A(v.z), p), 1 / p));
    m.set(S(v.x) * P(A(v.x), p - 1) / w, S(v.y) * P(A(v.y), p - 1) / h, S(v.z) * P(A(v.z), p - 1) / d).normalize();
    if (f) f(v);
    a.setXYZ(i, v.x * w / 2, v.y * h / 2, v.z * d / 2); n.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
}
export function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(geo, typeof mat === 'object' ? mat : M(mat));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n);
export const ball = r => new T.SphereGeometry(r, 20, 14);
export const cone = (r, h, n = 16) => new T.ConeGeometry(r, h, n);
export const limb = (r, l) => new T.CapsuleGeometry(r, l, 6, 14).translate(0, -l / 2, 0);
export const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 28);
export const G = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };

export function textTex(s, { w = 256, h = 256, font = 200, color = '#fff', stroke = '#2a1238', bg } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = `900 ${font}px Rubik, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = font * .2; x.strokeText(s, w / 2, h / 2 + font * .05); }
  x.fillStyle = color; x.fillText(s, w / 2, h / 2 + font * .05);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// ---------- скелет ----------
export function rig({ leg, hipW, shW, shY, arm, headY, headZ = 0, foot = .08 }) {
  const root = new T.Group(), r = { root, bones: [], cur: {}, tick: [], hipY: leg + foot, leg, arm }, bone = (n, p, x, y, z) => { const b = r[n] = new T.Bone(); b.position.set(x, y, z); p.add(b); r.bones.push(b); return b; };
  bone('body', root, 0, 0, 0); r.skin = new T.Group(); root.add(r.skin); bone('hips', r.body, 0, r.hipY, 0); bone('torso', r.hips, 0, 0, 0); bone('head', r.torso, 0, headY, headZ);
  for (const [k, s] of [['L', 1], ['R', -1]]) { bone('l' + k, r.hips, s * hipW, 0, 0); bone('k' + k, r['l' + k], 0, -leg / 2, 0); bone('f' + k, r['k' + k], 0, -leg / 2, 0); bone('a' + k, r.torso, s * shW, shY, 0); bone('e' + k, r['a' + k], 0, -arm / 2, 0); r['h' + k] = G(r['e' + k], 0, -arm / 2 - .05, .02); r['a' + k].rotation.z = s * .8; r['l' + k].rotation.z = s * .1; }
  return r;
}
const plain = {}; 
export function clayC(c) { return plain[c] ||= new T.MeshStandardMaterial({ color: c, roughness: .7, side: T.DoubleSide }); }
export function leafGeo() { const g = new T.PlaneGeometry(.13, .06, 8, 4).translate(.065, 0, 0).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / .13; a.setZ(i, a.getZ(i) * Math.sin(Math.PI * Math.min(1, u * .94 + .05)) ** .7); a.setY(i, Math.abs(a.getZ(i)) * .35 - u * u * .02); } g.computeVertexNormals(); return g; }
// развевающаяся лента
export function ribbon(p, color, w, len, n, x, y, z) {
  const g = new T.PlaneGeometry(1, 1, 2, n), a = g.attributes.position, m = add(p, g, clayC(color), x, y, z); m.frustumCulled = false;
  return (t, v, side, ph) => { let X = 0, Y = 0, Z = 0; const st = len / n; for (let i = 0; i <= n; i++) { const u = i / n, an = -1.25 + v * 1.15 + sin(t * (4 + v * 9) - i * .75 + ph * 2) * (.16 + v * .2) * (0.3 + u), ww = w * (1 - u * .25) / 2, tw = sin(t * 3 - i * .5 + ph) * .35 * u; for (let j = 0; j < 3; j++) { const q = i * 3 + j, o = (j - 1) * ww; a.setXYZ(q, X + o * cos(tw), Y + o * sin(tw), Z); } X += side * st * .6; Y += sin(an) * st; Z -= cos(an) * st; } a.needsUpdate = true; g.computeVertexNormals(); };
}

// ---------- живые детали: ткань, дроны, надписи ----------
export const label = (p, s, w, h, x, y, z, bg, font = 80) => { const m = new T.Mesh(new T.PlaneGeometry(w, h, 8, 1), new T.MeshBasicMaterial({ map: textTex(s, { w: 330, h: 96, font, stroke: 0, bg }) })); m.position.set(x, y, z); m.userData.label = [s, w, h, bg, font]; p.add(m); return m; };
export const EXTRA = {
  ninja(r) { const h = r.head; for (const s of [1, -1]) { const rb = ribbon(h, '#c8293a', .06, .5, 8, s * .02, .33, -.3); r.tick.push((t, v) => rb(t, v, s * .28, s)); } for (const s of [1, -1]) { const rb = ribbon(r.torso, '#d8303c', .12, .7, 10, s * .06, .6, -.2); r.tick.push((t, v) => rb(t, v, s * .3, 0)); } },
  cape(r) { const cg = new T.PlaneGeometry(1, 1, 28, 12), ca = cg.attributes.position, cm = add(r.torso, cg, M('#b32638', { side: T.DoubleSide, roughness: .6 }), 0, .5, 0); cm.frustumCulled = false; r.tick.push((t, v) => { for (let j = 0; j <= 12; j++) for (let i = 0; i <= 28; i++) { const u = i / 14 - 1, q = j / 12, w = .22 + q * .2, a = u * 1.25; ca.setXYZ(j * 29 + i, Math.sin(a) * w * 1.1 + Math.sin(u * 11 + t * 1.3 - q * 2) * .016 * q, (1 - q) * (1 - u * u) * .06 - q * 1.2, -Math.cos(a) * w * .85 - .035 - q * q * (.06 + v * .35) + Math.cos(u * 13 + Math.sin(t * 1.7 - q * 2.5) * .7) * .045 * (.12 + q)); } ca.needsUpdate = true; cg.computeVertexNormals(); }); },
  drones(r) { r.drones = [0, 1].map(i => { const d = G(r.root), DM = M('#232838', { roughness: .3, metalness: .3 }); add(d, sq(.28, .11, .32, 2.5), DM); add(d, sq(.16, .08, .2, 2.4), '#4d576b', 0, .05, -.02); add(d, ball(.045), M('#0a0b12', { roughness: .05 }), 0, -.02, .15); add(d, ball(.026), glow('#ff2f3f', 3), 0, -.02, .178); const pr = []; for (const x of [1, -1]) for (const z of [1, -1]) { const am = add(d, limb(.015, .22), DM, 0, .02, 0); am.rotation.set(0, Math.atan2(x, z), 0); am.rotateX(-1.62); add(d, cyl(.022, .026, .05, 14), '#4d576b', x * .16, .035, z * .16); pr.push(add(d, cyl(.1, .1, .004, 28), new T.MeshStandardMaterial({ color: '#cfd8ea', transparent: true, opacity: .35 }), x * .16, .068, z * .16)); add(d, new T.TorusGeometry(.105, .008, 8, 28), DM, x * .16, .055, z * .16, Math.PI / 2); } r.tick.push(time => d.position.set((i ? -1 : 1) * (.8 + sin(time) * .06), 1.72 + sin(time * 2.2 + i * 2) * .07, .1 + cos(time * 1.3 + i) * .12)); return d; });  },
};
// ---------- оружие (ствол и клинок смотрят в -Y кисти) ----------
export const weapons = {
  katana() { const g = new T.Group(), s = new T.Shape(); s.moveTo(-.035, 0); s.lineTo(.035, 0); s.quadraticCurveTo(.05, -.6, -.02, -1.05); s.quadraticCurveTo(-.03, -.6, -.035, 0);
    add(g, new T.ExtrudeGeometry(s, { depth: .018, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 1 }), M('#eaf2ff', { metalness: .35, roughness: .2, emissive: '#8fb4ff', emissiveIntensity: .25 }), 0, -.1, 0, 0, Math.PI / 2, 0);
    add(g, cyl(.09, .09, .03), '#e8b23a', 0, -.09, 0); add(g, cyl(.034, .034, .3), '#d13b3b', 0, .06, 0); return g; },
  pan() { const g = new T.Group(); add(g, cyl(.035, .03, .42), '#5a2f22', 0, -.05, 0); add(g, cyl(.25, .21, .07, 28), M('#2d3038', { metalness: .5, roughness: .4 }), 0, -.46, 0, Math.PI / 2, 0, 0); add(g, cyl(.2, .2, .02, 28), '#565b68', 0, -.46, .035, Math.PI / 2, 0, 0); return g; },
  kunai() { const g = new T.Group(); for (const a of [-.35, 0, .35]) { const k = G(g); k.rotation.z = a; const b = add(k, new T.ConeGeometry(.055, .32, 4), M('#cfd8ea', { metalness: .4, roughness: .3 }), 0, -.36, 0, Math.PI, 0, 0); b.scale.z = .4; add(k, cyl(.018, .018, .18), '#c23a3a', 0, -.13, 0); add(k, new T.TorusGeometry(.035, .012, 8, 16), '#8b93a8', 0, -.02, 0); } return g; },
  nunchaku() { const g = new T.Group(); add(g, limb(.042, .3), '#e0a23a', 0, .1, 0); const j = G(g, 0, -.27, 0); add(j, limb(.014, .12), '#aab2c4'); const s = G(j, 0, -.14, 0); add(s, limb(.042, .34), '#e0a23a'); for (const p of [g, s]) add(p, cyl(.05, .05, .05), '#7a2d1f', 0, p === g ? -.17 : -.02, 0); g.swing = j; return g; },
  pistol() { return gun({ len: .24, sil: 1 }); },
};
export function gun({ len = .22, sil, c = '#262a36', acc }) {
  const g = new T.Group(); add(g, sq(.075, len, .09, 5), c, 0, -len / 2 - .02, .05); add(g, sq(.065, .09, .17, 5), acc || '#1a1d26', 0, -.03, -.03);
  if (sil) add(g, cyl(.034, .034, .24), '#4b5163', 0, -len - .12, .06); g.muzzle = G(g, 0, -len - (sil ? .26 : .04), .06); return g;
}
export function rifle({ c = '#1d2029', acc = '#3b4152', len = .5, scope, lens, r = 1 }) {
  const g = new T.Group(); add(g, sq(.085, .44, .13, 5), c, 0, -.12, .04); add(g, sq(.07, .26, .1, 4), acc, 0, .2, .01); add(g, cyl(.024 * r, .024 * r, len), '#0f1117', 0, -.32 - len / 2, .06);
  add(g, sq(.07, .12, .2, 5), acc, 0, -.22, -.1); add(g, cyl(.036, .036, .08), '#0f1117', 0, -.32 - len, .06);
  if (scope) { add(g, cyl(.04, .04, .24), '#0f1117', 0, -.1, .15); add(g, cyl(.033, .033, .008), lens ? glow(lens) : M('#3a1a24', { roughness: .05, metalness: .5 }), 0, -.222, .15); if (!lens) add(g, cyl(.012, .012, .008, 10), glow('#ff3344'), 0, -.224, .15); }
  g.muzzle = G(g, 0, -.38 - len, .06); return g;
}
export function flashlight() { const g = new T.Group(); add(g, cyl(.035, .035, .2), '#2b2f3d', 0, -.08, 0); add(g, cyl(.045, .07, .08), '#2b2f3d', 0, -.21, 0, Math.PI, 0, 0); add(g, cyl(.06, .06, .01), glow('#fff3c0', 2), 0, -.255, 0); g.muzzle = G(g, 0, -.26, 0); return g; }

