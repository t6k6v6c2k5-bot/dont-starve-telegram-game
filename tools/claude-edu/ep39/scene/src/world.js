import * as THREE from 'three';
import * as A from './assets.js';
import { buildTerrain, heightAt, OAK, MILL } from './terrain.js';
import { U } from './core.js';
import { buildFlora } from './flora.js';
import { buildBirds } from './birds.js';
import { buildMill } from './mill.js';

async function loadTex(renderer, uri, srgb) {
  const t = await new THREE.TextureLoader().loadAsync(uri);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
function meanLuma(img) {
  const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data; let s = 0;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  for (let i = 0; i < d.length; i += 4) s += (lin(d[i]) + lin(d[i + 1]) + lin(d[i + 2])) / 3;
  return s / 256;
}

export async function buildWorld(scene, renderer, Q, t0) {
  const tStart = performance.now();
  const [leafA, barkC, barkN, dirtC, dirtN] = await Promise.all([
    loadTex(renderer, A.leafA, true), loadTex(renderer, A.barkC, true), loadTex(renderer, A.barkN, false), loadTex(renderer, A.dirtC, true), loadTex(renderer, A.dirtN, false)]);
  leafA.wrapS = leafA.wrapT = THREE.ClampToEdgeWrapping;
  const tex = { leafA, barkC, barkN, dirtC, dirtN, dirtMean: meanLuma(dirtC.image) };
  const only = Q.get('only'), want = (k) => !only || only.split(',').includes(k);
  let terrain = null;
  if (want('terrain')) { terrain = buildTerrain(tex, U.uSunDir.value); scene.add(terrain); }
  let info = {};
  if (want('flora')) info = buildFlora(scene, tex, Q, terrain ? terrain.userData.occ : null);
  const mill = want('mill') ? buildMill(scene, MILL.x, heightAt(MILL.x, MILL.z) - 0.4, MILL.z, Math.PI - 0.55) : null;
  // birds: a skein of nine crossing the sky toward the sun side, and a pair skimming the grass near the oak
  const groups = [
    { n: 9, gap: 3.2, size: 1.9, flap: 2.3, path: (t) => [140 - 13 * t, 52 + 3 * Math.sin(t * 0.3), -330 + 2.2 * t] },
    { n: 2, gap: 2.0, size: 1.3, flap: 3.2, path: (t) => [-60 + 11.5 * (t - 10), 38 + 0.6 * (t - 10), -300 - 2.0 * (t - 10)] },
  ];
  const birds = want('birds') ? buildBirds(scene, { groups }, t0) : null;
  info.buildMs = Math.round(performance.now() - tStart);
  window.__info = info;
  return {
    heightAt,
    update(t, T) { if (mill) mill(t); if (birds) birds.update(T); },
    oak: { x: OAK.x, y: heightAt(OAK.x, OAK.z), z: OAK.z },
  };
}
