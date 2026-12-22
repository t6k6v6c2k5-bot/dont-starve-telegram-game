// Эффекты и лучи зрения
import { T, ball, textTex } from './kit.js';
const { PI } = Math;
// отрезки карты лежат в крупных клетках, чтобы лучи и столкновения проверяли только ближние
export function segIndex(L) { const C = 4, W = Math.ceil(L.W / C) + 1, H = Math.ceil(L.H / C) + 1, B = Array.from({ length: W * H }, () => []); let tag = 0; const add = s => { s.t = 0; for (let j = Math.floor(Math.min(s.z0, s.z1) / C); j <= Math.floor(Math.max(s.z0, s.z1) / C); j++) for (let i = Math.floor(Math.min(s.x0, s.x1) / C); i <= Math.floor(Math.max(s.x0, s.x1) / C); i++) B[Math.max(0, j) * W + Math.max(0, i)]?.push(s); }; L.segs.forEach(add);
  const near = (x, z, r, out = []) => { tag++; out.length = 0; for (let j = Math.max(0, Math.floor((z - r) / C)); j <= Math.min(H - 1, Math.floor((z + r) / C)); j++) for (let i = Math.max(0, Math.floor((x - r) / C)); i <= Math.min(W - 1, Math.floor((x + r) / C)); i++) for (const s of B[j * W + i]) if (s.t !== tag) { s.t = tag; out.push(s); } return out; };
  const cast = (list, x, z, dx, dz, m) => { for (const s of list) { if (!s.see || s.open) continue; const ex = s.x1 - s.x0, ez = s.z1 - s.z0, d = dx * ez - dz * ex; if (d > -1e-7 && d < 1e-7) continue; const ax = s.x0 - x, az = s.z0 - z, t = (ax * ez - az * ex) / d; if (t <= 0 || t >= m) continue; const u = (ax * dz - az * dx) / d; if (u >= -.001 && u <= 1.001) m = t; } return m; }, tmp = [];
  const los = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0); if (d < .01) return true; return cast(near((x0 + x1) / 2, (z0 + z1) / 2, d / 2, tmp), x0, z0, (x1 - x0) / d, (z1 - z0) / d, d) >= d; };
  return { add, near, cast, los }; }
export function beam(scene, range = 5, half = .45) {
  const N = half < .1 ? 4 : 34, g = new T.BufferGeometry(), pos = new Float32Array((N + 2) * 3), col = new Float32Array((N + 2) * 4), idx = [], list = []; for (let i = 0; i < N; i++) idx.push(0, i + 2, i + 1);
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  const c = new T.Color('#ffffff'), want = new T.Color('#ffffff'), b = { m, range, half, on: true, k: 1, a: 1, color: v => want.set(v) };
  b.update = (x, z, dir, S, dt, vis = true) => { b.k += ((b.on ? 1 : 0) - b.k) * (1 - Math.exp(-9 * dt)); m.visible = vis && b.k > .02; c.lerp(want, 1 - Math.exp(-9 * dt)); if (!m.visible) return; S.near(x, z, b.range, list); pos[0] = x; pos[1] = .05; pos[2] = z; col[0] = c.r; col[1] = c.g; col[2] = c.b; col[3] = .88 * b.k * b.a;
    for (let i = 0; i <= N; i++) { const a = dir - b.half + 2 * b.half * i / N, dx = Math.sin(a), dz = Math.cos(a), t = S.cast(list, x, z, dx, dz, b.range), j = (i + 1) * 3, q = (i + 1) * 4; pos[j] = x + dx * t; pos[j + 1] = .05; pos[j + 2] = z + dz * t; col[q] = c.r; col[q + 1] = c.g; col[q + 2] = c.b; col[q + 3] = (.88 - .42 * t / b.range) * b.k * b.a; }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }; return b;
}
export function effects(scene) {
  const L = [], tex = {}, add1 = (m, life, f) => { scene.add(m); L.push({ m, t: 0, life, f }); return m; };
  const sprite = (s, o) => { const k = s + (o?.color || ''); const m = new T.Sprite(new T.SpriteMaterial({ map: tex[k] ||= textTex(s, o), transparent: true, depthTest: false })); m.renderOrder = 9; return m; };
  const basic = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false });
  return {
    clear() { for (const e of L) scene.remove(e.m); L.length = 0; },
    update(dt) { for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.t += dt; if (e.t >= e.life) { scene.remove(e.m); L.splice(i, 1); } else e.f(e.m, e.t / e.life, dt); } },
    mark(s, who, color, life = 1.2) { const m = sprite(s, { color }); add1(m, life, (q, u) => { const p = Math.min(1, u * 7), k = 1.15 * (p < 1 ? p * 1.25 : 1 + .06 * Math.sin(u * 30)); q.scale.set(k, k, 1); q.position.set(who.x, 2.75, who.z); q.material.opacity = Math.min(1, (1 - u) * 6); }); },
    pop(s, x, y, z, color = '#fff') { const m = sprite(s, { w: 512, h: 160, font: 120, color }); add1(m, 1.1, (q, u) => { const k = Math.min(1, u * 8); q.scale.set(2.4 * k, .75 * k, 1); q.position.set(x, y + u * 1.1, z); q.material.opacity = Math.min(1, (1 - u) * 3); }); },
    arc(x, z, dir, y = .95) { const m = new T.Mesh(new T.RingGeometry(.65, 1.75, 40, 1, 0, 3), basic('#fff', .95)); m.rotation.set(-PI / 2, 0, 0); const g = new T.Group(); g.add(m); g.position.set(x, y, z); add1(g, .24, (q, u) => { m.rotation.z = dir - PI / 2 - 1.5 + (u - .5) * 1.6; m.scale.setScalar(.85 + u * .3); m.material.opacity = .95 * (1 - u); }); },
    burst(x, z, colors = ['#fff', '#ffe27a', '#ff8a1f'], n = 14, y = 1) { for (let i = 0; i < n; i++) { const m = new T.Mesh(i % 2 ? new T.OctahedronGeometry(.11) : ball(.08), basic(colors[i % colors.length])); m.position.set(x, y, z); const a = i / n * 6.28, v = 2.2 + (i % 4) * .9; let vy = 2 + (i % 3) * 1.4; add1(m, .6, (q, u, dt) => { q.position.x += Math.cos(a) * v * dt; q.position.z += Math.sin(a) * v * dt; q.position.y += vy * dt; vy -= 9 * dt; q.scale.setScalar(1.3 * (1 - u)); q.rotation.y += dt * 9; }); } },
    puff(x, z) { const m = new T.Mesh(ball(.13), basic('#fff', .7)); m.position.set(x, .1, z); add1(m, .45, (q, u) => { q.scale.setScalar(.5 + u); q.position.y = .1 + u * .22; q.material.opacity = .55 * (1 - u); }); },
    shot(a, b) { const m = new T.Mesh(new T.CapsuleGeometry(.045, .55, 4, 8).rotateX(PI / 2), basic('#fff2a0')); m.position.copy(a); m.lookAt(b); const s = a.clone(), l = Math.min(.5, a.distanceTo(b) / 17); add1(m, l, (q, u) => q.position.lerpVectors(s, b, u)); const f = new T.Mesh(new T.OctahedronGeometry(.22), basic('#ffd34a')); f.position.copy(a); add1(f, .08, () => {}); },
  };
}
