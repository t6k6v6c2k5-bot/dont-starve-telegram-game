// Готовые персонажи из assets/*.bin: скелет, одна сетка на персонажа, живые детали.
import { T, G, label, EXTRA, weapons } from './kit.js';
import { charMat, packMesh } from './pack.js';
const files = {}, V = '7';
export const load = key => files[key] ||= fetch(`assets/${key}.bin?v=${V}`).then(r => { if (!r.ok) throw Error(key); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const take = (C, k) => { const a = new C(b, o, k); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const g = new T.BufferGeometry(), P = take(Int16Array, H.n * 3); g.setAttribute('position', new T.Float32BufferAttribute(Float32Array.from(P, v => v / 32767 * 4), 3)); g.setAttribute('normal', new T.BufferAttribute(take(Int8Array, H.n * 3), 3, true)); g.setAttribute('color', new T.BufferAttribute(take(Uint8Array, H.n * 3), 3, true)); g.setAttribute('aMat', new T.BufferAttribute(take(Uint8Array, H.n * 4), 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, H.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, H.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(take(H.n > 65535 ? Uint32Array : Uint16Array, H.i), 1));
  H.geo = g; return H; }).catch(e => { delete files[key]; throw e; });
const wcache = {};
export function weaponMesh(w) { const g = weapons[w](), o = new T.Group(), m = wcache[w] ||= packMesh(g).geometry, q = new T.Mesh(m, wcache.mat ||= packMesh(new T.Group()).material); q.castShadow = true; o.add(q); if (g.muzzle) { const p = g.muzzle.position; o.muzzle = G(o, p.x, p.y, p.z); } return o; }
// поводок: провисает от руки до ошейника, после смерти хозяина лежит на полу
function leash(r, d) {
  const N = 12, K = 5, g = new T.BufferGeometry(), P = new Float32Array((N + 1) * K * 3), I = [], a = new T.Vector3(), b = new T.Vector3(); for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const u = i * K + k, v = i * K + (k + 1) % K; I.push(u, v, u + K, v, v + K, u + K); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#8d1f2c', roughness: .7, side: T.DoubleSide })); m.frustumCulled = false; m.castShadow = true; r.root.add(m);
  return drop => { m.visible = d.root.parent === r.root; if (!m.visible) return; r.root.updateMatrixWorld(true); r.root.worldToLocal(r.eL.localToWorld(a.set(0, -.3, .04))); r.root.worldToLocal(d.b.localToWorld(b.set(0, .2, .2))); if (drop) a.lerp(b.clone().add(new T.Vector3(-.45, -b.y + .02, -.35)), drop);
    const l = a.distanceTo(b), sag = Math.max(.05, .75 - l) * .55; for (let i = 0; i <= N; i++) { const u = i / N, x = a.x + (b.x - a.x) * u, y = Math.max(.02, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u)), z = a.z + (b.z - a.z) * u; for (let k = 0; k < K; k++) { const q = k / K * 6.283, o = (i * K + k) * 3; P[o] = x + Math.cos(q) * .011; P[o + 1] = y + Math.sin(q) * .011; P[o + 2] = z + Math.sin(q) * .006; } } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
}
export async function spawn(key, weapon) {
  const H = await load(key), root = new T.Group(), r = { root, bones: [], tick: [], cur: {}, legs: [], low: [], hold: H.hold, kind: H.kind, hipY: H.hipY, leg: H.leg, arm: H.arm, key };
  r.skin = new T.Group(); for (const [n, p, pos, rot] of H.bones) { const b = new T.Bone(); b.position.fromArray(pos); b.rotation.set(...rot); (p < 0 ? root : r.bones[p]).add(b); r.bones.push(b); r[n] = b; if (/^g\d$/.test(n)) r.legs[+n[1]] = b; if (/^q\d$/.test(n)) r.low[+n[1]] = b; } root.add(r.skin); root.updateMatrixWorld(true);
  const m = r.mesh = new T.SkinnedMesh(H.geo, r.mat = charMat()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; r.skin.add(m); m.bind(new T.Skeleton(r.bones)); r.flash = r.mat.userData.flash;
  for (const [bn, a, M] of H.labels) { const l = label(r[bn], a[0], a[1], a[2], 0, 0, 0, a[3], a[4]); new T.Matrix4().fromArray(M).decompose(l.position, l.quaternion, l.scale); }
  if (key === 'capy_ninja') EXTRA.ninja(r); if (key === 'general') { EXTRA.cape(r); EXTRA.drones(r); } if (H.mz) { r.weapon = { muzzle: G(r.hR, ...H.mz) }; }
  if (r.kind === 'capy') { r.wp = G(r.hR); r.setWeapon = w => { r.wp.clear(); const g = r.weapon = weaponMesh(w); g.scale.setScalar(.92); g.rotation.x = w === 'pistol' ? 0 : -1.9; r.wp.add(g); r.wkind = w; }; r.setWeapon(weapon || 'katana'); }
  if (H.dog) { const d = r.dog = await spawn('dog'); d.root.position.fromArray(H.dog); root.add(d.root); r.leash = leash(r, d); }
  if (r.head) { r.head.scale.fromArray(H.hs); } root.scale.fromArray(H.rs); if (key !== 'dog') root.scale.multiplyScalar(1.13); return r;
}
