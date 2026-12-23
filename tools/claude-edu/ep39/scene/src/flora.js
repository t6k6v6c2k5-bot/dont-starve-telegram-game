import * as THREE from 'three';
import { Tree } from '../node_modules/@dgreenheck/ez-tree/src/lib/tree.js';
import { loadPreset } from '../node_modules/@dgreenheck/ez-tree/src/lib/presets/index.js';
import { patch, rep, mulberry, smooth, U } from './core.js';
import { heightAt, OAK, fbm } from './terrain.js';
import { ATMO } from './glsl.js';

// ---------------------------------------------------------------------------------
// Foliage material: alpha-to-coverage cards, crown-normal shading, back-lit translucency,
// and wind that arrives as gust fronts travelling across the landscape.
// ---------------------------------------------------------------------------------
function foliage({ map, autumn = false, flutter = 1, trunkSway = 1, trans = 0.55, alphaTest = 0.42, rough = 0.6, lean = 0, clump = 1 }) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest, side: THREE.DoubleSide, roughness: rough, metalness: 0, alphaToCoverage: true });
  const u = { uFol: { value: new THREE.Vector4(flutter, trunkSway, trans, autumn ? 1 : 0) }, uFol2: { value: new THREE.Vector4(lean, clump, 0, 0) }, uSunW: U.uSunDir };
  patch(m, (s) => {
    let v = s.vertexShader;
    v = rep(v, '#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uFol, uFol2; uniform vec3 uSunW; varying float vLeafR, vLeafR2, vCrown; varying vec4 vClump; attribute float aAO; attribute vec3 aCP, aExt; varying float vAO; vec3 fWind;');
    v = rep(v, '#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vAO = aAO;
      {
        #ifdef USE_INSTANCING
          vec3 io = instanceMatrix[3].xyz; float hRel = max((instanceMatrix * vec4(position, 1.0)).y - io.y, 0.0);
        #else
          vec3 io = vec3(0.0); float hRel = max(position.y, 0.0);
        #endif
        float ph = dot(io, vec3(0.37, 0.11, 0.53)) + dot(floor(position*3.0), vec3(0.7, 1.3, 0.5));
        vLeafR = fract(sin(dot(floor(position*2.0) + io.xz.xyx*0.1, vec3(12.9898, 78.233, 37.719)))*43758.5453);
        vLeafR2 = fract(sin(dot(floor(position*9.0) + io.zxz*0.37, vec3(39.346, 11.135, 83.155)))*24634.6345);   // per leaf
        // light reaching this leaf through the rest of the crown: path length toward the sun through the crown ellipsoid
        // (in the tree's own frame), so leaves on the shaded side and deep inside go dark and the sunlit shell glows
        vCrown = 1.0; if (aExt.x <= 0.0) vLeafR2 = -1.0;
        vClump = vec4(aCP, fract(sin(dot(io.xz, vec2(12.9898, 78.233)))*43758.5453));
        if (aExt.x > 0.0) {
          #ifdef USE_INSTANCING
            vec3 Ls = normalize(transpose(mat3(instanceMatrix)) * uSunW);
          #else
            vec3 Ls = uSunW;
          #endif
          vec3 dd = Ls / aExt; float qa = dot(dd, dd), qb = dot(aCP, dd), qc = dot(aCP, aCP) - 1.0, disc = qb*qb - qa*qc;
          float tl = disc > 0.0 ? max((-qb + sqrt(disc))/qa, 0.0)*sqrt(qa) : 0.0;     // crown radii of foliage between leaf and sun
          vCrown = mix(0.24, 1.0, exp(-2.0*tl));
        }
        // gust front: a wave moving downwind at ~15 m/s, broken up sideways
        vec2 W = vec2(0.94, 0.34);
        float wave = dot(io.xz, W)*0.055 - uTime*0.85;
        float gust = 0.28 + 0.72*(0.5 + 0.5*sin(wave)) * (0.6 + 0.4*sin(wave*0.37 + 1.3 + dot(io.xz, vec2(-0.34, 0.94))*0.021));
        float slow = sin(uTime*0.9 + io.x*0.2 + io.z*0.13) + 0.5*sin(uTime*1.7 + io.z*0.31);
        float fd = 1.0 - 0.8*smoothstep(14.0, 70.0, distance(io, cameraPosition));     // far away, leaf flutter is smaller than a pixel and only shimmers
        float fast = (sin(uTime*3.3 + ph) + 0.5*sin(uTime*5.3 + ph*1.7)) * fd;
        transformed.x += 0.024*uv.y*fast*uFol.x*gust;
        transformed.z += 0.017*uv.y*fast*uFol.x*gust*cos(ph);
        transformed.y += 0.011*uv.y*fast*uFol.x*gust*sin(ph*1.3);
        float bend = uFol.y*hRel*(0.0050*gust + 0.0030*slow*gust) + uFol2.x*uv.y*uv.y*(0.75*gust + 0.07*fast*gust);
        fWind = vec3(W.x*bend, -abs(bend)*0.20*step(0.001, uFol2.x), W.y*bend);
      }`);
    v = rep(v, '#include <project_vertex>', /* glsl */`
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition.xyz += fWind;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
    s.vertexShader = v;
    let f = s.fragmentShader;
    f = rep(f, '#include <common>', '#include <common>\nuniform vec4 uFol, uFol2; varying float vLeafR, vLeafR2, vCrown; varying vec4 vClump; varying float vAO;\n'
      + 'float fh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }\n'
      + 'float fn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);\n'
      + '  return mix(mix(mix(fh3(i), fh3(i + vec3(1,0,0)), f.x), mix(fh3(i + vec3(0,1,0)), fh3(i + vec3(1,1,0)), f.x), f.y),\n'
      + '             mix(mix(fh3(i + vec3(0,0,1)), fh3(i + vec3(1,0,1)), f.x), mix(fh3(i + vec3(0,1,1)), fh3(i + vec3(1,1,1)), f.x), f.y), f.z); }');
    f = rep(f, '#include <map_fragment>', /* glsl */`
      {
        vec4 tx = texture2D(map, vMapUv);
        float lum = dot(tx.rgb, vec3(0.3, 0.6, 0.1));
        if (uFol.w > 0.5) {
          float green = tx.g - max(tx.r, tx.b);
          vec3 aut = mix(vec3(0.20, 0.055, 0.012), vec3(0.95, 0.42, 0.10), smoothstep(0.01, 0.36, lum));
          tx.rgb = mix(tx.rgb, aut, smoothstep(-0.01, 0.05, green));
        } else {
          tx.rgb = pow(tx.rgb, vec3(1.0, 1.12, 1.0));
        }
        tx.rgb *= mix(vec3(0.80, 0.52, 0.36), vec3(1.14, 1.10, 0.96), vLeafR);
        if (vLeafR2 >= 0.0) {   // trees, not grass: no two leaves quite alike - some redder, some still yellow-green, some dry and brown
          float r = vLeafR2;
          vec3 sh = r < 0.20 ? vec3(1.0, 0.58, 0.50) : r < 0.44 ? vec3(1.02, 1.32, 1.10) : r < 0.56 ? vec3(0.62, 0.48, 0.38) : r < 0.64 ? vec3(0.80, 1.22, 0.62) : vec3(1.0);
          tx.rgb *= sh;
          tx.rgb *= 0.82 + 0.36*fract(r*7.13);                                        // leaf-to-leaf brightness
          tx.rgb = mix(tx.rgb, tx.rgb*vec3(0.62, 0.48, 0.36), smoothstep(0.82, 0.5, tx.a)*0.6);   // browned, curled edges
        }
        tx.rgb *= mix(0.32, 1.0, vAO);
        // keep coverage in the small mips: averaging thins blades and leaf edges into a sub-threshold haze that blinks
        // on and off as the camera moves; scaling alpha up by the mip level keeps their area (Golus' A2C trick)
        { vec2 ts = vec2(textureSize(map, 0)), dx = dFdx(vMapUv * ts), dy = dFdy(vMapUv * ts);
          float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          tx.a *= 1.0 + mip * 0.28; }
        tx.a *= smoothstep(0.62, 1.9, length(vViewPosition));   // blades and leaves right at the lens fade out instead of being sliced by the near plane
        if (vLeafR2 >= 0.0) {   // crowns as clouds of leaves at the limb ends, sky and dark limbs between (not one ball)
          float cl = fn3(vClump.xyz*2.4 + vClump.w*17.0)*0.7 + fn3(vClump.xyz*5.1 + vClump.w*5.0)*0.3;
          float keep = smoothstep(0.30, 0.45, cl) * smoothstep(0.12, 0.40, length(vClump.xyz));
          tx.a *= mix(1.0, keep, uFol2.y);
        }
        diffuseColor *= tx;
      }`);
    f = rep(f, '#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    f = rep(f, '#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      {
        float fsh = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow fls = directionalLightShadows[0];
          fsh = getShadow(directionalShadowMap[0], fls.shadowMapSize, fls.shadowIntensity, fls.shadowBias, fls.shadowRadius, vDirectionalShadowCoord[0]);
        #endif
        #if NUM_DIR_LIGHTS > 0
          vec3 fL = directionalLights[0].direction, fV = normalize(vViewPosition);
          float through = 0.30 + 0.70*pow(clamp(-dot(fV, fL), 0.0, 1.0), 2.0);
          float wrap = clamp(0.62 - 0.5*dot(normal, fL), 0.0, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * (uFol.z * through * wrap * fsh * 0.3183 * vAO);
        #endif
        reflectedLight.directDiffuse *= vCrown; reflectedLight.directSpecular *= vCrown;
        #if NUM_DIR_LIGHTS > 0
        if (vLeafR2 >= 0.0) {   // a leaf turned edge-on against the sun flashes: thin sheet, light just behind it
          vec3 gN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), sV = normalize(vViewPosition), sL = directionalLights[0].direction;
          float edge = pow(1.0 - abs(dot(gN, sV)), 4.0), back = pow(clamp(-dot(sV, sL), 0.0, 1.0), 6.0);
          totalEmissiveRadiance += diffuseColor.rgb*vec3(1.15, 1.0, 0.62)*directionalLights[0].color*(1.4*edge*back*fsh*vCrown);
        }
        #endif
        totalEmissiveRadiance *= mix(0.45, 1.0, vCrown);
        reflectedLight.indirectSpecular *= 0.35; reflectedLight.directSpecular *= 0.6;
        reflectedLight.indirectDiffuse *= mix(0.62, 1.0, vCrown);
        reflectedLight.indirectDiffuse *= mix(0.55, 1.0, vAO);
      }`);
    s.fragmentShader = f;
  }, u);
  return m;
}

function makeVariant(preset, seed, height, leaf, tweak) {
  const t = new Tree();
  t.options.copy(loadPreset(preset));
  t.options.seed = seed; t.options.bark.textured = false;
  if (leaf.count) t.options.leaves.count = leaf.count;
  if (leaf.size) t.options.leaves.size *= leaf.size;
  if (tweak) tweak(t.options);
  t.generate();
  const bg = t.branchesMesh.geometry, lg = t.leavesMesh.geometry;
  bg.computeBoundingBox(); lg.computeBoundingBox();
  const top = Math.max(bg.boundingBox.max.y, lg.boundingBox.max.y), s = height / top;
  bg.scale(s, s, s); lg.scale(s, s, s);
  // crown normals: mostly "puffy" (pointing away from the crown centre) with some of each card's own facing kept,
  // so the canopy shades as a volume but still breaks up at leaf scale
  lg.computeBoundingBox();
  const c = new THREE.Vector3(); lg.boundingBox.getCenter(c); c.y -= (lg.boundingBox.max.y - lg.boundingBox.min.y) * 0.18;
  const p = lg.attributes.position, n = lg.attributes.normal, v = new THREE.Vector3(), nc = new THREE.Vector3();
  const ext = new THREE.Vector3(); lg.boundingBox.getSize(ext).multiplyScalar(0.5); const ao = new Float32Array(p.count), cp = new Float32Array(p.count * 3), ex = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z);
    const rr = Math.sqrt((v.x / ext.x) ** 2 + (v.y / ext.y) ** 2 + (v.z / ext.z) ** 2);
    ao[i] = smooth(0.15, 0.95, rr) * (0.75 + 0.25 * smooth(-0.6, 0.5, v.y / ext.y));
    cp[i * 3] = v.x / ext.x; cp[i * 3 + 1] = v.y / ext.y; cp[i * 3 + 2] = v.z / ext.z; ex[i * 3] = ext.x; ex[i * 3 + 1] = ext.y; ex[i * 3 + 2] = ext.z;
    v.normalize(); v.y += 0.35; v.normalize();
    nc.set(n.getX(i), n.getY(i), n.getZ(i)); if (nc.dot(v) < 0) nc.negate();
    v.multiplyScalar(0.72).addScaledVector(nc, 0.28).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  lg.setAttribute('aAO', new THREE.BufferAttribute(ao, 1)); lg.setAttribute('aCP', new THREE.BufferAttribute(cp, 3)); lg.setAttribute('aExt', new THREE.BufferAttribute(ex, 3));
  lg.computeBoundingSphere(); bg.computeBoundingSphere();
  t.branchesMesh.material.dispose(); t.leavesMesh.material.dispose();
  return { bg, lg, height, rad: Math.max(ext.x, ext.z), quads: p.count / 4 };
}

function canvasTex(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), r = mulberry(5);
  for (let i = 0; i < 95; i++) {
    const bx = 128 + (r() - 0.5) * 120, lean = (r() - 0.5) * 150 + (bx - 128) * 0.9, h = 110 + r() * 140, w = 1.3 + r() * 2.4;
    const g = x.createLinearGradient(0, 256, 0, 256 - h);
    const k = 0.8 + r() * 0.35;
    g.addColorStop(0, `rgb(${110 * k | 0},${86 * k | 0},${46 * k | 0})`); g.addColorStop(0.5, `rgb(${188 * k | 0},${150 * k | 0},${84 * k | 0})`); g.addColorStop(1, `rgb(${226 * k | 0},${196 * k | 0},${130 * k | 0})`);
    x.strokeStyle = g; x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, 258); x.quadraticCurveTo(bx + lean * 0.25, 256 - h * 0.6, bx + lean, 256 - h); x.stroke();
    if (r() < 0.3) { x.lineWidth = w * 1.9; x.beginPath(); x.moveTo(bx + lean * 0.9, 256 - h * 0.93); x.lineTo(bx + lean, 256 - h); x.stroke(); }
  }
  return canvasTex(c);
}
// tall, sparse stalks with seed heads (second grass type)
function seedGrassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), r = mulberry(19);
  for (let i = 0; i < 26; i++) {
    const bx = 128 + (r() - 0.5) * 70, lean = (r() - 0.5) * 120, h = 150 + r() * 100, tx = bx + lean, ty = 256 - h;
    const k = 0.85 + r() * 0.3;
    x.strokeStyle = `rgb(${190 * k | 0},${158 * k | 0},${98 * k | 0})`; x.lineWidth = 1.5 + r() * 0.9; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, 258); x.quadraticCurveTo(bx + lean * 0.2, 256 - h * 0.6, tx, ty); x.stroke();
    // seed head: a few short strokes fanning from the tip
    x.strokeStyle = `rgb(${226 * k | 0},${200 * k | 0},${146 * k | 0})`; x.lineWidth = 2.6;
    const a0 = Math.atan2(-h * 0.4, lean * 0.8);
    for (let s = 0; s < 6; s++) { const a = a0 + (r() - 0.5) * 0.9, l = 9 + r() * 12, o = r() * 16; x.beginPath(); x.moveTo(tx - Math.cos(a0) * o, ty - Math.sin(a0) * o); x.lineTo(tx - Math.cos(a0) * o + Math.cos(a) * l, ty - Math.sin(a0) * o + Math.sin(a) * l); x.stroke(); }
  }
  return canvasTex(c);
}
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.translate(32, 32); x.rotate(0.5);
  const gr = x.createLinearGradient(-20, 0, 20, 0); gr.addColorStop(0, '#b4521a'); gr.addColorStop(0.5, '#e08a2c'); gr.addColorStop(1, '#c9661f');
  x.fillStyle = gr; x.beginPath(); x.moveTo(-26, 0); x.quadraticCurveTo(-6, -17, 26, 0); x.quadraticCurveTo(-6, 17, -26, 0); x.fill();
  x.strokeStyle = 'rgba(90,40,10,.7)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-24, 0); x.lineTo(24, 0); x.stroke();
  return canvasTex(c);
}

// Top-down maps of shade under plants: contact shade for all of them, plus a stretched fake cast shadow for
// those standing outside the real shadow map (this is what stops distant shrubs from looking pasted on).
function occlusionMap(plants, sunDir, cx, cz, size, res) {
  const c = document.createElement('canvas'); c.width = c.height = res;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, res, res); g.globalCompositeOperation = 'lighter';
  const k = res / size, sx = -sunDir.x, sz = -sunDir.z, sl = Math.hypot(sx, sz), tanE = sunDir.y / sl;
  for (const p of plants) {
    const px = (p.x - cx) * k + res / 2, py = (p.z - cz) * k + res / 2;
    if (px < -60 || py < -60 || px > res + 60 || py > res + 60) continue;
    const r = Math.max(1.5, p.r * 1.3 * k);
    let gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, 6.2832); g.fill();
    if (p.cast) {
      const len = p.h * 0.8 / tanE;
      g.save(); g.translate(px + sx / sl * len * 0.55 * k, py + sz / sl * len * 0.55 * k); g.rotate(Math.atan2(sz, sx));
      g.scale(Math.max(1.5, (len * 0.6 + p.r * 0.5) * k), Math.max(1.2, p.r * 0.85 * k));
      gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(255,255,255,0.62)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.36)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.2832); g.fill(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}


// feather grass (Stipa, "kovyl"): long silky awns that glow when the sun is behind them
function stipaTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const x = c.getContext('2d'), r = mulberry(31);
  for (let i = 0; i < 9; i++) {
    const bx = 128 + (r() - 0.5) * 70, lean = (r() - 0.5) * 60 + 30, h = 280 + r() * 200, k = 0.85 + r() * 0.3;
    const tx = bx + lean, ty = 512 - h * 0.7;
    x.strokeStyle = `rgb(${150 * k | 0},${130 * k | 0},${82 * k | 0})`; x.lineWidth = 1.5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, 514); x.quadraticCurveTo(bx + lean * 0.15, 512 - h * 0.4, tx, ty); x.stroke();
    // the plume: a long arching tail of fine hairs drooping from the top of the stem
    const L = 110 + r() * 100;
    for (let s = 0; s < 5; s++) {
      const o = (r() - 0.5) * 7, a = 0.45 + r() * 0.45;
      x.strokeStyle = `rgba(${232 * k | 0},${218 * k | 0},${178 * k | 0},${0.7 + r() * 0.3})`; x.lineWidth = 1.0 + r() * 0.8;
      x.beginPath(); x.moveTo(tx, ty); x.bezierCurveTo(tx + L * 0.2 + o, ty - L * 0.5 * a, tx + L * 0.7 + o, ty - L * 0.45 * a, tx + L + o * 2, ty + L * 0.25 + o * 2); x.stroke();
    }
  }
  return canvasTex(c);
}
// small steppe flowers: sage-violet and yellow heads on thin stems
function flowerTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = mulberry(77);
  for (let i = 0; i < 9; i++) {
    const bx = 64 + (r() - 0.5) * 70, h = 50 + r() * 60, lean = (r() - 0.5) * 30, tx = bx + lean, ty = 128 - h, yel = r() < 0.4;
    x.strokeStyle = 'rgb(84,90,52)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(bx, 130); x.quadraticCurveTo(bx, 128 - h * 0.5, tx, ty); x.stroke();
    x.fillStyle = yel ? 'rgb(235,190,60)' : 'rgb(150,110,190)';
    if (yel) { x.beginPath(); x.arc(tx, ty, 3.2 + r() * 2, 0, 6.29); x.fill(); }
    else for (let k = 0; k < 7; k++) { x.beginPath(); x.ellipse(tx + (r() - 0.5) * 2, ty + k * 3.2, 2.2, 1.7, 0, 0, 6.29); x.fill(); }
  }
  return canvasTex(c);
}

export function buildFlora(scene, tex, Q, occ) {
  const rng = mulberry(4242), d = new THREE.Object3D(), col = new THREE.Color();
  const dens = Q.has('flora') ? parseFloat(Q.get('flora')) : 1;
  const V = [
    makeVariant(Q.get('oakp') || 'Oak Large', Number(Q.get('oakseed') || 11), 19, { count: Number(Q.get('oakcount') || 46), size: Number(Q.get('oaksize') || 0.5) }),       // the hero oak
    makeVariant('Bush 1', 41, 2.6, { count: 12, size: 1.2 }),            // blackthorn / wild rose
    makeVariant('Bush 2', 53, 2.2, { count: 9, size: 1.2 }),
    makeVariant('Oak Medium', 71, 9.0, { count: 2, size: 2.7 }),         // a few far trees in the balkas
  ];
  const lists = V.map(() => []), plants = [];
  const inShadowMap = (x, z) => Math.abs(x - OAK.x) < 130 && Math.abs(z - OAK.z + 60) < 130;
  const put = (vi, x, z, s, c, ry = rng() * 6.283, sink = 0.12) => {
    d.position.set(x, heightAt(x, z) - sink * s, z); d.rotation.set((rng() - 0.5) * 0.08, ry, (rng() - 0.5) * 0.08); d.scale.setScalar(s); d.updateMatrix();
    lists[vi].push({ m: d.matrix.clone(), c });
    plants.push({ x, z, r: V[vi].rad * s, h: V[vi].height * s, vi, cast: !inShadowMap(x, z) });
  };
  put(0, OAK.x, OAK.z, 1.0, [0.66, 0.92, 0.46], Number(Q.get('oakry') || 2.4), 0.03);
  // scattered bushes on the slopes and along the balka
  for (let i = 0; i < 40 * dens; i++) {
    const x = -260 + rng() * 520, z = -60 - rng() * 420;
    if (Math.hypot(x - OAK.x, z - OAK.z) < 26 || Math.abs(x) < 60 && z > -150) continue;
    const k = 0.75 + rng() * 0.3; put(1 + (rng() < 0.5 ? 1 : 0), x, z, 0.6 + rng() * 0.7, [0.62 * k, 0.66 * k, 0.40 * k]);
  }
  for (let i = 0; i < 26 * dens; i++) {   // groups of far trees down in the hollows
    const a = (-60 + rng() * 120) * Math.PI / 180, r = 600 + rng() * 1800, cx = Math.sin(a) * r, cz = -160 - Math.cos(a) * r;
    if (fbm(cx * 0.003, cz * 0.003 + 4, 2) > 0.02) continue;
    for (let k = 0, n = 2 + ((rng() * 5) | 0); k < n; k++) { const kk = 0.5 + rng() * 0.25; put(3, cx + (rng() - 0.5) * 40, cz + (rng() - 0.5) * 40, 0.9 + rng() * 0.8, [0.55 * kk, 0.62 * kk, 0.36 * kk], rng() * 6.283, 0.06); }
  }

  const sunDir = U.uSunDir.value;
  if (occ) {
    occ.tOccN.value = occlusionMap(plants, sunDir, OAK.x, OAK.z + 60, 440, 1024); occ.uOccN.value.set(OAK.x, OAK.z + 60, 440);
    occ.tOccF.value = occlusionMap(plants, sunDir, 0, -1200, 4400, 1024); occ.uOccF.value.set(0, -1200, 4400);
  }
  const bark = patch(new THREE.MeshStandardMaterial({ map: tex.barkC, normalMap: tex.barkN, roughness: 0.93, color: 0x6a6056 }));
  const leafA = foliage({ map: tex.leafA, trunkSway: 0.6, flutter: 0.8 });
  const depthA = new THREE.MeshDepthMaterial({ map: tex.leafA, alphaTest: 0.42, side: THREE.DoubleSide });
  const leafHero = foliage({ map: tex.leafA, trunkSway: 0.6, flutter: 0.8, clump: Number(Q.get('clump') || 0.35) });
  if (Q.get('fuller') !== '0') {   // a second copy of the hero's leaves, turned 37 degrees and shrunk a touch: a fuller crown without reseeding
    const o = lists[0][0], m = new THREE.Matrix4().makeRotationY(0.65), sc = new THREE.Matrix4().makeScale(0.93, 0.97, 0.93);
    const e = o.m.elements, base = new THREE.Vector3(e[12], e[13], e[14]), m2 = o.m.clone().multiply(m).multiply(sc);
    const lm2 = new THREE.InstancedMesh(V[0].lg, leafHero, 1); lm2.setMatrixAt(0, m2); lm2.setColorAt(0, col.setRGB(o.c[0] * 0.92, o.c[1] * 0.92, o.c[2] * 0.92));
    lm2.customDepthMaterial = depthA; lm2.castShadow = true; lm2.receiveShadow = true; lm2.frustumCulled = false; scene.add(lm2);
  }
  V.forEach((v, vi) => {
    const L = lists[vi]; if (!L.length) return;
    const lm = new THREE.InstancedMesh(v.lg, vi === 0 ? leafHero : leafA, L.length);
    L.forEach((o, j) => { lm.setMatrixAt(j, o.m); lm.setColorAt(j, col.setRGB(o.c[0], o.c[1], o.c[2])); });
    lm.customDepthMaterial = depthA; lm.castShadow = vi < 3; lm.receiveShadow = true; lm.frustumCulled = false; scene.add(lm);
    const bm = new THREE.InstancedMesh(v.bg, bark, L.length);
    L.forEach((o, j) => bm.setMatrixAt(j, o.m));
    bm.castShadow = vi < 3; bm.receiveShadow = true; bm.frustumCulled = false; scene.add(bm);
  });

  // crossed-card geometry shared by the grasses
  const cross = (() => {
    const quad = new THREE.PlaneGeometry(1, 1, 1, 3); quad.translate(0, 0.5, 0);
    const q2 = quad.clone().rotateY(Math.PI / 2 * 0.9);
    const pos = [...quad.attributes.position.array, ...q2.attributes.position.array], uv = [...quad.attributes.uv.array, ...q2.attributes.uv.array];
    const idx = [...quad.index.array, ...Array.from(q2.index.array, (i) => i + quad.attributes.position.count)];
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
    const nn = new Float32Array(pos.length); for (let i = 0; i < nn.length; i += 3) nn[i + 1] = 1;
    gg.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    gg.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
    return gg;
  })();
  // grass is planted where the cameras look: each zone is a fan (centre, facing azimuth, half-angle, radii)
  const facing = (x, z) => Math.atan2(OAK.x - x, -(OAK.z - z));
  const ZONES = [
    { x: -3, z: 41, r0: 0.5, r1: 75, half: 34, w: 0.30 },        // shot 1, on the rise
    { x: 2.5, z: -13, r0: 0.5, r1: Number(Q.get('z2r') || 135), half: 24, w: 0.42 },     // shot 2, the walk to the balka
    { x: 2, z: -205, r0: 0.5, r1: 70, half: 80, w: 0.30 },    // shot 3, under the oak
  ];
  const zoneAt = (r) => { let a = r * (ZONES.reduce((s, z) => s + z.w, 0)); for (const z of ZONES) { if (a < z.w) return z; a -= z.w; } return ZONES[0]; };
  // the lens paths of the three shots (keep the tallest grass from standing right in front of the glass)
  const LENS = [[-3, 40, -2.4, 33], [2.5, -14, 4.5, -52], [7, -212, -4.5, -217]];
  const nearLens = (x, z) => Math.min(...LENS.map(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }));
  let lensClear = 0;
  const scatter = (N, mat, sizeFn, keep, colFn) => {
    const gm = new THREE.InstancedMesh(cross, mat, N);
    let n = 0, guard = 0;
    while (n < N && guard++ < N * 14) {
      const Z = zoneAt(rng()), r = Z.r0 + Math.pow(rng(), 1.6) * (Z.r1 - Z.r0), a = facing(Z.x, Z.z) + (rng() * 2 - 1) * Z.half * Math.PI / 180;
      const x = Z.x + Math.sin(a) * r, z = Z.z - Math.cos(a) * r;
      if (Math.hypot(x - OAK.x, z - OAK.z) < 1.6 || !keep(x, z, r) || nearLens(x, z) < lensClear) continue;
      const [w, h0] = sizeFn(r), h = h0 * (0.25 + 0.75 * smooth(Z.r1, Z.r1 * 0.6, r));   // grass shrinks into the ground at the zone's edge
      d.position.set(x, heightAt(x, z) - 0.04, z); d.rotation.set(0, rng() * 6.283, 0); d.scale.set(w, h, w); d.updateMatrix(); gm.setMatrixAt(n, d.matrix);
      gm.setColorAt(n, col.setRGB(...colFn())); n++;
    }
    gm.count = n; gm.castShadow = false; gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
    return n;
  };
  const nG = scatter(Math.round(Number(Q.get('ngrass') || 80000) * dens), foliage({ map: grassTexture(), flutter: 2.2, trunkSway: 0, trans: 0.40, alphaTest: 0.35, rough: 0.8, lean: 0.26 }),
    (r) => [(0.45 + rng() * 0.6) * (1 + r * 0.0025), (0.30 + rng() * 0.45) * (1 + r * 0.002)],
    (x, z) => fbm(x * 0.07, z * 0.07, 2) + 0.25 * fbm(x * 0.4, z * 0.4, 1) > -0.48,
    () => { const dk = rng() < 0.10, k = (dk ? 0.5 : 0.72) + rng() * 0.4, g = rng() < 0.35; return g ? [0.70 * k, 0.86 * k, 0.48 * k] : [1.0 * k, (dk ? 0.82 : 0.9 + rng() * 0.1) * k, (dk ? 0.5 : 0.66 + rng() * 0.2) * k]; });
  lensClear = 2.2; const stipaR = Number(Q.get('stipar') || 13);
  const nS = scatter(Math.round(Number(Q.get('nstipa') || 9000) * dens), foliage({ map: stipaTexture(), flutter: 2.8, trunkSway: 0, trans: 0.55, alphaTest: 0.36, rough: 0.75, lean: 0.42 }),
    (r) => [(0.55 + rng() * 0.5) * (1 + r * 0.006), (0.85 + rng() * 0.55) * (1 + r * 0.004)],
    (x, z) => nearLens(x, z) < stipaR && fbm(x * 0.045 + 9, z * 0.045, 2) > -0.15,
    () => { const k = 0.70 + rng() * 0.3; return [1.0 * k, 0.93 * k, 0.74 * k]; });
  lensClear = 0.8;
  const nF = scatter(Math.round(Number(Q.get('nflower') || 3500) * dens), foliage({ map: flowerTexture(), flutter: 1.6, trunkSway: 0, trans: 0.3, alphaTest: 0.4, rough: 0.8, lean: 0.2 }),
    (r) => [(0.35 + rng() * 0.3) * (1 + r * 0.006), (0.35 + rng() * 0.3) * (1 + r * 0.004)],
    (x, z) => fbm(x * 0.05 + 3, z * 0.05 + 1, 2) > 0.05,
    () => { const k = 0.85 + rng() * 0.3; return [k, k, k]; });
  return { plants: plants.length, grass: nG, stipa: nS, flowers: nF };
}
