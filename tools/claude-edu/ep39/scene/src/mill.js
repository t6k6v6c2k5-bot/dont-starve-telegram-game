// A wooden post windmill (vitryak) on the far rise: a tarred plank body on a trestle, a gabled roof, four lattice sails
// turning slowly in the dawn wind. Seen from a kilometre away it only has to read as a silhouette with a lit edge.
import * as THREE from 'three';
import { patch } from './core.js';

export function buildMill(scene, x, y, z, faceAz) {
  const g = new THREE.Group();
  const wood = patch(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.95 }));
  const dark = patch(new THREE.MeshStandardMaterial({ color: 0x2e251e, roughness: 0.95 }));
  const roofM = patch(new THREE.MeshStandardMaterial({ color: 0x3b3a36, roughness: 0.9 }));
  const box = (w, h, d, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  // trestle legs
  for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const l = box(0.22, 3.6, 0.22, dark, lx * 0.8, 1.5, lz * 0.8); l.rotation.set(lz * 0.12, 0, -lx * 0.12); }
  box(0.45, 3.2, 0.45, dark, 0, 1.6, 0);
  // body and roof
  box(3.6, 4.6, 4.4, wood, 0, 5.4, 0);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.0, 2.4, 4, 1), roofM); roof.rotation.y = Math.PI / 4; roof.scale.set(1.0, 1, 1.25); roof.position.set(0, 8.9, 0); roof.castShadow = true; g.add(roof);
  box(0.9, 1.4, 0.2, dark, 0, 3.7, 2.25);   // door
  box(0.5, 0.5, 3.6, dark, 0, 2.6, 3.4).rotation.x = -0.45;   // steps / tail pole
  // sails
  const hub = new THREE.Group(); hub.position.set(0, 6.6, -2.5); g.add(hub);
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; hub.add(arm);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.2, 0.18), dark); s.position.y = 4.1; s.castShadow = true; arm.add(s);
    for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.07), wood); r.position.set(0.7, 1.4 + i * 0.8, 0); r.castShadow = true; arm.add(r); }
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 6.6, 1.4), dark); sail.rotation.y = Math.PI / 2; sail.position.set(1.3, 4.6, 0); arm.add(sail);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.6, 0.06), dark); sp.position.set(1.45, 4.6, 0); arm.add(sp);
  }
  g.position.set(x, y, z); g.rotation.y = faceAz;
  scene.add(g);
  return (t) => { hub.rotation.z = t * 0.32; };
}
