// Ep39 "Dawn over the Ukrainian steppe" - a vertical 9:16 reel built on the post chain, sky and atmosphere of
// Last Autumn on Earth (threejs-cinematic-scenes example, MIT, Michael Heina). Offline only: step mode, fixed size.
import * as THREE from 'three';
import { U, installAtmosphere, setSun, SUN } from './core.js';
import { Sky, makeEnvironment, skyViewFor } from './sky.js';
import { Post } from './post.js';
import { buildWorld } from './world.js';
import { buildMotes } from './motes.js';
import { SHOTS, LENGTH, shotIndexAt, shotCamera, shotPoses } from './trailer.js';
import { OAK } from './terrain.js';

const Q = new URLSearchParams(location.search);
const qf = (k, d) => (Q.has(k) ? parseFloat(Q.get(k)) : d);
const W = Math.round(qf('w', 540)), H = Math.round(qf('h', 960)), ASPECT = W / H, D2R = Math.PI / 180;
const canvas = document.getElementById('view');

async function boot() {
  window.__booted = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, preserveDrawingBuffer: true });
  renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  installAtmosphere();
  setSun(qf('sunel', 10), qf('sunaz', -78.5));
  // dawn air: a denser, low-lying mist layer filling the balka (ref height at the hollow's floor, quick falloff)
  U.uFogP.value.set(qf('fogd', 5e-3), qf('fogb', 0.45), qf('fogh', 1.0), qf('fogu', 0.18e-4));
  U.uCloudP.value.set(0, qf('cov', -0.05), 6, -3);
  U.uMist.value.set(qf('mist', 0.035), qf('misttop', 8.5), -125, qf('mistw', 55));
  U.uShadowN.value.set(0.70, 0.25, 0, 0); U.uCloudQ.value.x = qf('cbase', 1500); U.uCloudQ.value.y = qf('ctop', 3600); U.uCloudQ.value.w = qf('cshadow', 0.40);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(40, ASPECT, 0.25, 42000);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.color.setRGB(U.uSunCol.value.x, U.uSunCol.value.y * 0.968, U.uSunCol.value.z * 0.925);
  sun.intensity = qf('sun', 6.4 * Math.pow(SUN.lum, 0.5));
  const SC = { x: qf('scx', 8), z: qf('scz', -130) };
  sun.target.position.set(SC.x, 20, SC.z);
  sun.position.copy(U.uSunDir.value).multiplyScalar(500).add(sun.target.position);
  sun.castShadow = !Q.has('nosm'); const sm = qf('shadow', 4096); sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera; const SE = qf('sext', 215); sc.left = -SE; sc.right = SE; sc.top = SE; sc.bottom = -SE; sc.near = 10; sc.far = 1200;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);

  const sky = new Sky(renderer, { w: Math.round(qf('skyw', 900)), h: Math.round(qf('skyh', 1100)) });
  sky.pass.u.uStorm.value.set(1, qf('farc', 0.9), 0, 1);
  if (Q.has('look')) { const a = Q.get('look').split(',').map(Number); sky.pass.u.uLook.value.set(...a); }
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = qf('env', 1.0);
  const t0 = qf('t', 40);
  const world = await buildWorld(scene, renderer, Q, t0);
  const motes = Q.get('motes') === '0' ? null : buildMotes(scene, { count: Math.round(qf('motesN', 2500)), box: 30 });

  const post = new Post(renderer);
  scene.add(post.skyBg.mesh);
  const EXP = qf('exp', 0.80); post.film.u.uExposure.value = EXP;
  post.film.u.uGrain.value.fromArray(Q.has('grain') ? Q.get('grain').split(',').map(Number) : [0.050, 1.35, 0.20, 1]);
  if (Q.has('fx')) post.film.u.uFx.value.fromArray(Q.get('fx').split(',').map(Number)); else post.film.u.uFx.value.set(0.036, 0.55, 0.0034, 0.085);
  if (Q.has('grade')) { const g = Q.get('grade').split(',').map(Number); post.film.u.uGrade.value.set(g[0], g[1]); }
  if (Q.has('ao')) post.ao.u.uAO.value.y = qf('ao', 1.15);
  post.sunLight = sun; const VOLK = qf('vol', 1); post.volK = VOLK;
  post.dust.x = qf('vold', 0.6e-4); post.dust.y = qf('volh', 120);
  const SHAFTK = qf('shaft', 1), SHAFTTH = qf('shth', 1);
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.setSize(W, H, qf('msaa', 4));

  const ctx = { heightAt: world.heightAt, oak: world.oak };
  const cs = { pos: [0, 0, 0], look: [0, 0, -1], fov: 40, roll: 0, dof: [30, 140, 11] };
  const lookV = new THREE.Vector3();
  function applyCamera() {
    if (camera.fov !== cs.fov) { camera.fov = cs.fov; camera.updateProjectionMatrix(); }
    camera.position.set(cs.pos[0], cs.pos[1], cs.pos[2]); camera.lookAt(lookV.set(cs.look[0], cs.look[1], cs.look[2]));
    if (cs.roll) camera.rotateZ(cs.roll);
    camera.updateMatrixWorld();
    post.dofSet.set(cs.dof[0], cs.dof[1], cs.dof[2]);
  }
  const skyFor = (s) => { const poses = shotPoses(s, ctx), mid = poses[2]; return { view: skyViewFor(poses, ASPECT), pos: new THREE.Vector3(...mid.pos) }; };

  let T = 0, cur = -1, CAM = null, stepDt = 0;
  const wt = () => t0 + T;   // world time
  function enterShot(i) { post.reset(); const q = skyFor(SHOTS[i]); sky.setCurrent(q.view, q.pos, wt() + SHOTS[i].dur * 0.5); cur = i; }
  const smooth01 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function frame(dt) {
    T = Math.min(T + dt, LENGTH - 1e-4);
    U.uTime.value = wt();
    if (!CAM) {
      const i = shotIndexAt(T); if (i !== cur) enterShot(i);
      const s = SHOTS[i], u = (T - s.t0) / s.dur;
      shotCamera(s, u, ctx, cs);
      post.film.u.uPunch.value = s.punch || 0; post.film.u.uExposure.value = EXP * (s.exp ?? 1);
      post.volK = VOLK * (s.vol ?? 1);
      const sh = s.shaft ? s.shaft[0] + (s.shaft[1] - s.shaft[0]) * smooth01(u) : 1; post.shaftK = SHAFTK * sh; post.shaftTh = SHAFTTH * (s.shth ?? 1);
      if (s.tint) post.film.u.uTint.value.set(...s.tint); else post.film.u.uTint.value.set(1, 1, 1);
    }
    applyCamera();
    world.update(wt(), T);
    if (motes) motes.update(sun, cs.dof, H / 820, 1);
    post.mbScale = 1;
    renderer.shadowMap.needsUpdate = true;
    sky.tick(dt);
    post.film.u.uFade.value = 1;
    post.render(scene, camera, sky, null, dt, wt());
  }
  window.__seek = (t) => { CAM = null; T = t; cur = -1; };
  window.__cam = (a) => { CAM = a; cs.pos = a.slice(0, 3); cs.look = a.slice(3, 6); cs.fov = a[6] || 40; cs.roll = 0; cs.dof = [a[8] ?? 30, a[7] ?? 140, a[9] ?? 11];
    sky.setCurrent(skyViewFor([{ pos: cs.pos, look: cs.look, fov: cs.fov }], ASPECT), new THREE.Vector3(...cs.pos), wt()); post.reset(); };
  window.__step = (dt) => { frame(dt); return T; };
  window.__grab = (dt, type = 'image/png', q) => { frame(dt); return canvas.toDataURL(type, q); };
  window.__T = () => T;
  frame(0);
  window.__shotReady = true;
}
boot().catch((e) => { console.error(e); window.__shotError = String(e && e.stack || e); });
