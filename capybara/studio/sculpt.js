// Лепка персонажей: тело описано гладкими формами (SDF), из них строится цельная сетка,
// которая привязана к костям и мягко гнётся в суставах.
import * as T from '../public/js/three.module.min.js';
const { min, max, abs, sqrt, exp, hypot } = Math, cache = {};
// ---- формы (координаты в пространстве кости) ----
export const C = (b, a, c, r1, r2 = r1, k) => ({ t: 0, b, p: a, q: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], r1, r2, k, R: hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) + max(r1, r2) });
export const E = (b, p, r, k, rot) => ({ t: 1, b, p, r, k, rot, R: max(...r) });
export const B = (b, p, h, r, k, rot) => ({ t: 2, b, p, h: h.map(v => v - r), r, k, rot, R: hypot(...h) });
export const cut = (o, k = .02) => ({ ...o, sub: 1, k });
export const both = f => [...f('L', 1), ...f('R', -1)];
const smin = (a, b, k) => { if (k < 1e-4) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function dist(o, x, y, z) {
  const m = o.m, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
  if (o.t === 0) { const q = o.q, l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2], h = l ? max(0, min(1, (X * q[0] + Y * q[1] + Z * q[2]) / l)) : 0, a = X - q[0] * h, b = Y - q[1] * h, c = Z - q[2] * h; return sqrt(a * a + b * b + c * c) - o.r1 - (o.r2 - o.r1) * h; }
  if (o.t === 1) { const r = o.r, a = X / r[0], b = Y / r[1], c = Z / r[2], k0 = sqrt(a * a + b * b + c * c), a1 = a / r[0], b1 = b / r[1], c1 = c / r[2], k1 = sqrt(a1 * a1 + b1 * b1 + c1 * c1); return k1 < 1e-5 ? -min(...r) : k0 * (k0 - 1) / k1; }
  const h = o.h, a = abs(X) - h[0], b = abs(Y) - h[1], c = abs(Z) - h[2]; return sqrt(max(a, 0) ** 2 + max(b, 0) ** 2 + max(c, 0) ** 2) + min(max(a, b, c), 0) - o.r;
}
// ---- поверхность из поля ----
function mesh(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 2), [nx, ny, nz] = n, _ = lo[0] = -(n[0] - 1) * h / 2, F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = abs(c) > h * 4.6;
    for (let c3 = k; c3 < min(k + S, nz); c3++) for (let b = j; b < min(j + S, ny); b++) for (let a = i; a < min(i + S, nx); a++) F[id(a, b, c3)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c3 * h);
  }
  const V = [], idx = [], at = new Int32Array(F.length).fill(-1), ed = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], g = new Float32Array(8);
  const N = [], grad = (x, y, z) => { const e = h * .5, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { g[q] = F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (g[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of ed) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    x = lo[0] + (i + x / c) * h; y = lo[1] + (j + y / c) * h; z = lo[2] + (k + z / c) * h; let G; for (let q = 0; q < 3; q++) { G = grad(x, y, z); const d = max(-h * .5, min(h * .5, f(x, y, z))); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; } G = grad(x, y, z);
    at[id(i, j, k)] = V.length / 3; V.push(x, y, z); N.push(...G);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], s);
  }
  return { V, N, idx };
}
// ---- материал с мягкой контровой каймой ----
const SM = {};
export function clay(o = {}) {
  const key = JSON.stringify(o); return SM[key] ||= (() => {
    const { rim = .3, rimC = '#ffd9b8', fur = 0, ...p } = o, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, envMapIntensity: .7, ...p });
    m.onBeforeCompile = s => {
      s.uniforms.rimC = { value: new T.Color(rimC).multiplyScalar(rim) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 rimC;varying vec3 vB;
float hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (fur ? 'vec3 vS=vec3(abs(vB.x),vB.yz);float ff=vn(vS*vec3(130.,28.,130.))*.6+vn(vS*vec3(260.,60.,260.))*.4;diffuseColor.rgb*=.86+ff*.28;' : 'diffuseColor.rgb*=.965+.07*vn(vec3(abs(vB.x),vB.yz)*9.);'))
        .replace('#include <opaque_fragment>', 'float rr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=rimC*rr*(.35+.65*saturate(normal.y+.35));\n#include <opaque_fragment>');
    }; m.customProgramCacheKey = () => 'clay' + (fur ? 1 : 0); return m;
  })();
}
// Шерсть: тонкие слои поверх тела
const furMats = [];
function furMat(i, n) { return furMats[i] ||= (() => { const t = (i + 1) / n, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, envMapIntensity: .5 }); m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fl;varying vec3 vB;varying float vF;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvB=position;vF=fl;transformed+=(normal+vec3(0.,-.55,-.1)*${(t * t).toFixed(3)})*fl*${(.02 * t).toFixed(4)};`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;varying float vF;').replace('#include <color_fragment>', `#include <color_fragment>\nif(vF<.05)discard;vec3 q=vB*200.;vec3 c=floor(q);float r=fract(sin(dot(c,vec3(12.98,78.2,37.7)))*43758.5);vec3 o=fract(q)-.5;if(r<${(t * .92).toFixed(3)}||length(o)>${(.78 - t * .42).toFixed(3)})discard;diffuseColor.rgb*=${(.74 + t * .42).toFixed(3)}*(.88+r*.24);`);
  }; m.customProgramCacheKey = () => 'fur' + i; return m; })(); }

// ---- сборка персонажа ----
let HS = 1; export const setH = v => { HS = v; };
export function sculpt(r, key) {
  let skinB = null; const parts = [], M4 = new T.Matrix4(), L = new T.Matrix4(), e = new T.Euler(), Q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
  r.root.updateMatrixWorld(true); const bones = r.bones, inv = bones.map(b => b.matrixWorld.clone().invert()), skel = new T.Skeleton(bones, inv.map(m => m.clone())), bi = b => bones.indexOf(r[b]);
  const prep = o => { if (o.m) return o; if (!r[o.b]) throw Error('нет кости ' + o.b); const w = r[o.b].matrixWorld; o.m = M4.copy(w).multiply(L.compose(new T.Vector3(...o.p), Q.setFromEuler(e.set(...(o.rot || [0, 0, 0]))), one)).clone().invert().elements; const p = new T.Vector3(...o.p); if (o.t === 0) p.set(o.p[0] + o.q[0] / 2, o.p[1] + o.q[1] / 2, o.p[2] + o.q[2] / 2); o.c = p.applyMatrix4(w); if (o.t === 0) o.R = hypot(...o.q) / 2 + max(o.r1, o.r2); o.bi = bi(o.b); return o; };
  const api = {
    base(...q) { skinB = q.flat(9).filter(o => !o.sub).map(o => prep({ ...o, m: null })); return api; },
    // keep: полуплоскости [кость, нормаль, смещение]; inf: насколько раздуть форму
    part(color, prims, { h = .02, inf = 0, k = .05, keep = [], mat = {}, col, fold = 0, fur, own, only } = {}) {
      const P = prims.flat(9).map(o => prep({ ...o, m: null })), O = only && only.flat(9).map(o => prep({ ...o, m: null })), K = keep.map(([b, n, o, s = .014]) => { const m = r[b].matrixWorld.clone().invert().elements; return { a: n[0] * m[0] + n[1] * m[1] + n[2] * m[2], b: n[0] * m[4] + n[1] * m[5] + n[2] * m[6], c: n[0] * m[8] + n[1] * m[9] + n[2] * m[10], d: n[0] * m[12] + n[1] * m[13] + n[2] * m[14] - o, s: max(s, h * HS * 1.15) }; }), e0 = h * HS * 1.15;
      const f = (x, y, z) => { let d = 9; for (const o of P) if (!o.sub) { const q = dist(o, x, y, z); d = d > 8 ? q : smin(d, q, o.k ?? k); } d -= inf; if (fold && d < .1) d += fold * (Math.sin(y * 46 + abs(x) * 17 + Math.sin(abs(x) * 21 + z * 13) * 1.7) * .6 + Math.sin(y * 27 - abs(x) * 34 + z * 19) * .4); for (const o of P) if (o.sub) d = smax(d, -dist(o, x, y, z), max(o.k, e0)); if (O) { let q = 9; for (const o of O) q = min(q, dist(o, x, y, z)); d = smax(d, q, max(.014, e0)); } for (const q of K) d = smax(d, q.a * x + q.b * y + q.c * z + q.d, q.s); return d; };
      parts.push({ f, P, own, h, inf, color, mat, col, fur }); return api;
    },
    bake(furLayers = 0) {
      const all = (x, y, z) => { let d = 9; for (const p of parts) d = min(d, p.f(x, y, z)); return d; };
      parts.forEach((p, pi) => {
        const g = cache[key + pi] ||= (() => {
          const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const o of p.P) if (!o.sub) for (let i = 0; i < 3; i++) { const c = o.c.getComponent(i), R = o.R + p.inf + p.h * 3; lo[i] = min(lo[i], c - R); hi[i] = max(hi[i], c + R); }
          hi[0] = max(hi[0], -lo[0]); lo[0] = -hi[0]; let { V, N, idx } = mesh(p.f, lo, hi, p.h * HS), n = V.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), co = new Float32Array(n * 3), fl = new Float32Array(n), base = new T.Color(p.color), c = new T.Color(), W = new Float32Array(bones.length), v = new T.Vector3(), hid = new Uint8Array(n), pos = p.P.filter(o => !o.sub), wp = !skinB || p.own || pos.every(o => o.b === 'head') ? pos : skinB;
          for (let i = 0; i < n; i++) {
            const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2]; W.fill(0);
            for (const o of wp) W[o.bi] = max(W[o.bi], exp(-max(-.03, dist(o, x, y, z)) / .026)); let s = 0; for (let q = 0; q < 4; q++) { let m = 0; for (let j = 1; j < W.length; j++) if (W[j] > W[m]) m = j; si[i * 4 + q] = m; sw[i * 4 + q] = W[m]; s += W[m]; W[m] = 0; } for (let q = 0; q < 4; q++) sw[i * 4 + q] /= s;
            for (const q of parts) if (q !== p && q.f(x, y, z) < -.007) { hid[i] = 1; break; } let ao = 1; for (const [e2, w] of [[.045, .38], [.13, .34]]) ao -= w * max(0, 1 - max(0, all(x + a * e2, y + b * e2, z + d * e2)) / e2);
            c.copy(base); let ff = 1; if (p.col) { const q = p.col(v.set(x, y, z), c, (bn, u = new T.Vector3()) => u.set(x, y, z).applyMatrix4(inv[bi(bn)])); if (q !== undefined) ff = q; } if (p.fur) { let o = 9; for (const q of parts) if (q !== p) o = min(o, q.f(x, y, z)); ff *= max(0, min(1, (o - .006) / .035)); } const k = .42 + .58 * max(0, ao); co.set([c.r * k, c.g * k, c.b * (k + (1 - k) * .16)], i * 3); fl[i] = ff;
          }
          const I = []; for (let i = 0; i < idx.length; i += 3) if (!(hid[idx[i]] && hid[idx[i + 1]] && hid[idx[i + 2]])) I.push(idx[i], idx[i + 1], idx[i + 2]); idx = I; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setAttribute('color', new T.BufferAttribute(co, 3)); if (p.fur) g.setAttribute('fl', new T.BufferAttribute(fl, 1)); g.setIndex(idx); return g;
        })();
        const put = (m, sh) => { const s = new T.SkinnedMesh(g, m); s.castShadow = sh; s.receiveShadow = true; s.frustumCulled = false; r.skin.add(s); s.updateMatrixWorld(true); s.bind(skel, s.matrixWorld); };
        put(clay({ ...p.mat, ...(p.fur ? { fur: 1 } : {}) }), true); if (p.fur) for (let i = 0; i < furLayers; i++) put(furMat(i, furLayers), false);
      });
      return r;
    },
  };
  return api;
}
