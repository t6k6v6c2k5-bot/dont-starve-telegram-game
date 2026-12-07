import * as THREE from 'three';
import { patch, rep, mulberry, smooth } from './core.js';
import { NOISE } from './glsl.js';

// ---- CPU noise for the height field -------------------------------------------------
const PERM = new Uint8Array(512);
{ const r = mulberry(1234), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const G2 = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function perlin(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const g = (h, a, b) => { const q = G2[h & 7]; return q[0] * a + q[1] * b; };
  const aa = g(PERM[X + PERM[Y]], xf, yf), ba = g(PERM[X + 1 + PERM[Y]], xf - 1, yf), ab = g(PERM[X + PERM[Y + 1]], xf, yf - 1), bb = g(PERM[X + 1 + PERM[Y + 1]], xf - 1, yf - 1);
  return (aa + (ba - aa) * u) + ((ab + (bb - ab) * u) - (aa + (ba - aa) * u)) * v;
}
function fbm(x, y, o) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * perlin(x, y); n += a; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; } return s / n; }
function ridged(x, y, o) { let a = 0.5, s = 0, n = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(perlin(x, y)); v *= v * w; w = Math.min(1, v * 1.6); s += a * v; n += a; x = x * 2.07 + 3.1; y = y * 2.07 + 8.9; a *= 0.5; } return s / n; }

// Ep39 "Dawn over the Ukrainian steppe": long gentle swells, a broad hill with one old oak, a fog-filled hollow (balka)
// between the camera and the hill, low far ridges and a couple of kurgans on the horizon.
export const OAK = { x: 22, z: -285 };
export const MILL = { x: -170, z: -1060 };
export function heightAt(x, z) {
  const R = Math.hypot(x, z + 160);
  let h = 0;
  h += 14 * fbm(x / 900 + 3, z / 900 + 1, 4);                     // long swells
  h += 3.2 * fbm(x / 210, z / 210 + 7, 3);
  h += 0.35 * fbm(x / 23, z / 23 + 2, 2) * smooth(2, 30, Math.hypot(x, z));
  const dO = Math.hypot(x - OAK.x, z - OAK.z);
  h += 22 * Math.exp(-(dO * dO) / (2 * 100 * 100)) + 5 * Math.exp(-(dO * dO) / (2 * 240 * 240));   // the oak's hill
  const bz = -125 + 18 * Math.sin(x / 150 + 0.7);                   // the balka: a winding hollow across the view
  h -= 7 * Math.exp(-((z - bz) ** 2) / (2 * 50 * 50)) * (1 - smooth(500, 1400, Math.abs(x)));
  h += 5 * Math.exp(-(x * x + (z - 20) * (z - 20)) / (2 * 70 * 70)); // the rise the camera starts on
  const dM = Math.hypot(x - MILL.x, z - MILL.z);
  h += 22 * Math.exp(-(dM * dM) / (2 * 160 * 160));                 // a second, lower rise with the windmill
  for (const [kx, kz, kh, kr] of [[-1650, -2600, 11, 34], [1900, -3300, 9, 30], [700, -1900, 6, 22]]) { const d = Math.hypot(x - kx, z - kz); h += kh * Math.exp(-(d * d) / (2 * kr * kr)); }   // kurgans
  h += 55 * fbm(x / 4200 + 5, z / 4200, 4) * smooth(900, 5000, R);  // far low ridges
  return h;
}

const WORLD_VARY = /* glsl */`varying vec3 vWP; varying vec3 vWN;`;
export const PERTURB = /* glsl */`
vec3 perturbH(vec3 sp, vec3 sn, vec2 dH){
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1);
  return normalize(abs(det)*sn - sign(det)*(dH.x*r1 + dH.y*r2));
}`;
function worldVaryings(s) {
  s.vertexShader = rep(s.vertexShader, '#include <common>', '#include <common>\n' + WORLD_VARY);
  s.vertexShader = rep(s.vertexShader, '#include <project_vertex>', /* glsl */`#include <project_vertex>
    { vec4 wp4 = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp4 = instanceMatrix * wp4; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      #else
        vWN = normalize(mat3(modelMatrix) * objectNormal);
      #endif
      vWP = (modelMatrix * wp4).xyz; }`);
}

export function buildTerrain(tex, sunDir) {
  const NA = 1100, NR = 430, a0 = -Math.PI, a1 = Math.PI, r0 = 1.2, r1 = 27000, AZ = -205;   // ep39: the fan's centre (and its small hole) sits just behind the shot-3 camera, out of every view   // full circle around a point behind the trailer cameras, so the free camera can turn round
  const pos = new Float32Array((NA + 1) * (NR + 1) * 3), uv = new Float32Array((NA + 1) * (NR + 1) * 2);
  let k = 0, q = 0;
  for (let i = 0; i <= NR; i++) {
    const r = r0 * Math.pow(r1 / r0, i / NR);
    for (let j = 0; j <= NA; j++) {
      const a = a0 + (a1 - a0) * j / NA, x = r * Math.sin(a), z = -r * Math.cos(a) + AZ;
      pos[k++] = x; pos[k++] = heightAt(x, z); pos[k++] = z; uv[q++] = x * 0.29; uv[q++] = z * 0.29;
    }
  }
  const idx = new Uint32Array(NA * NR * 6); k = 0;
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + NA + 1;
    idx[k++] = a; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b + 1;
  }
  // Bake terrain self-shadowing (ray-march toward the sun over the height grid) and sky occlusion per vertex.
  // The sun never moves, so this replaces a shadow map for everything beyond the near cascade.
  const bake = new Float32Array((NA + 1) * (NR + 1) * 2), LR = Math.log(r1 / r0), ROW = (NA + 1) * 3;
  const sampleH = (x, z) => {
    const zz = AZ - z, r = Math.hypot(x, zz);
    if (r <= r0) return -1e9;
    const fi = NR * Math.log(r / r0) / LR, fj = NA * (Math.atan2(x, zz) - a0) / (a1 - a0);
    if (fi >= NR || fj <= 0 || fj >= NA) return -1e9;
    const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, b = (i * (NA + 1) + j) * 3 + 1;
    const h0 = pos[b] + (pos[b + 3] - pos[b]) * v, h1 = pos[b + ROW] + (pos[b + ROW + 3] - pos[b + ROW]) * v;
    return h0 + (h1 - h0) * u;
  };
  const Lx = sunDir.x, Ly = sunDir.y, Lz = sunDir.z, DIRS = [];
  for (let d = 0; d < 8; d++) DIRS.push([Math.cos(d * Math.PI / 4 + 0.3), Math.sin(d * Math.PI / 4 + 0.3)]);
  for (let i = 0, vtx = 0; i <= NR; i++) {
    const r = r0 * Math.pow(r1 / r0, i / NR), s0 = Math.max(1.5, r * 0.012);
    for (let j = 0; j <= NA; j++, vtx++) {
      const x = pos[vtx * 3], y = pos[vtx * 3 + 1], z = pos[vtx * 3 + 2];
      let vis = 1, s = s0;
      for (let n = 0; n < 34 && s < 8000; n++, s *= 1.24) { const m = (y + Ly * s + 0.25 - sampleH(x + Lx * s, z + Lz * s)) / s; if (m < vis) vis = m; if (vis <= 0) break; }
      bake[vtx * 2] = Math.min(1, Math.max(0, vis * 28));   // ep39: a low sun needs a tighter penumbra (x9 shaded every slope within 6 deg of the sun line)
      let occ = 0;
      for (let d = 0; d < 8; d++) {
        let t = 0, q = s0 * 0.8;
        for (let n = 0; n < 7; n++, q *= 1.9) { const e = (sampleH(x + DIRS[d][0] * q, z + DIRS[d][1] * q) - y) / q; if (e > t) t = e; }
        occ += t / Math.sqrt(1 + t * t);
      }
      bake[vtx * 2 + 1] = Math.max(0, 1 - occ / 8 * 1.15);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('aBake', new THREE.BufferAttribute(bake, 2));
  g.computeVertexNormals(); g.computeBoundingSphere();
  { // the first and last columns are the same seam: give them one shared normal
    const n = g.attributes.normal.array;
    for (let i = 0; i <= NR; i++) { const a = i * (NA + 1) * 3, b = a + NA * 3; for (let c = 0; c < 3; c++) { const m = (n[a + c] + n[b + c]) * 0.5; n[a + c] = n[b + c] = m; } }
  }
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const occ = { tOccN: { value: black }, tOccF: { value: black }, uOccN: { value: new THREE.Vector3(0, 0, 1) }, uOccF: { value: new THREE.Vector3(0, 0, 1) } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0, normalMap: tex.dirtN, normalScale: new THREE.Vector2(0.9, 0.9) });
  patch(mat, (s) => {
    worldVaryings(s);
    s.vertexShader = rep(s.vertexShader, '#include <common>', '#include <common>\nattribute vec2 aBake; varying vec2 vBake;');
    s.vertexShader = rep(s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvBake = aBake;');
    let f = s.fragmentShader;
    f = rep(f, '#include <common>', '#include <common>\n' + WORLD_VARY + '\nvarying vec2 vBake; uniform sampler2D tDirt, tOccN, tOccF; uniform vec3 uOccN, uOccF; uniform float uDirtMean, uTime, uSheen;\n' + NOISE + PERTURB);
    f = rep(f, '#include <map_fragment>', /* glsl */`#include <map_fragment>
    float tNear, tOcc = 0.0, tMh = 0.0, tMk = 0.0;
    {
      vec3 P = vWP; vec3 N = normalize(vWN);
      float dist = length(P - cameraPosition), slope = 1.0 - N.y;
      // steppe: straw and olive grass, grey-green wormwood, bare dark soil in patches; far away field strips and long tones
      vec3 straw = vec3(0.60, 0.47, 0.27), olive = vec3(0.45, 0.37, 0.21), sage = vec3(0.37, 0.37, 0.27), soil = vec3(0.23, 0.17, 0.105);
      float n1 = fbm2(P.xz*0.035), n2 = fbm2(P.xz*0.21 + 5.0), n3 = fbm2(P.xz*0.0045 + 9.0);
      vec3 c = mix(olive, straw, smoothstep(0.28, 0.66, n1*0.6 + n2*0.4));
      c = mix(c, sage, smoothstep(0.55, 0.78, n3)*0.55);
      c = mix(c, soil, smoothstep(0.64, 0.82, n2)*0.30);
      { // wind-combed tussocks: long soft streaks across the slope, faded by the pixel footprint
        float fpz = max(length(fwidth(P.xz)), 0.02);
        float comb = vnoise2(vec2(dot(P.xz, vec2(0.34, 0.94))*0.45, dot(P.xz, vec2(0.94, -0.34))*0.05));
        float tus = vnoise2(P.xz*0.9);
        c *= mix(1.0, 0.80 + 0.36*comb, 1.0 - smoothstep(0.6, 2.5, fpz)) * mix(1.0, 0.85 + 0.3*tus, 1.0 - smoothstep(0.2, 0.9, fpz));
      }
      float far = smoothstep(160.0, 1400.0, dist);
      vec3 cf = mix(vec3(0.50, 0.38, 0.18), vec3(0.32, 0.30, 0.13), smoothstep(0.35, 0.65, n3));
      cf = mix(cf, vec3(0.20, 0.15, 0.09), smoothstep(0.58, 0.72, fbm2(P.xz*0.0016 + 31.0))*0.55);   // ploughed land
      cf = mix(cf, vec3(0.55, 0.45, 0.24), smoothstep(0.55, 0.8, fbm2(P.xz*0.0007 + 3.0))*0.5);       // stubble
      cf *= 0.85;
      c = mix(c, cf, far*0.9);
      float mtn = 0.0;
      tNear = 1.0 - smoothstep(60.0, 420.0, dist);
      float dl = dot(texture2D(tDirt, vNormalMapUv).rgb, vec3(0.3333)) * 0.6 + dot(texture2D(tDirt, vNormalMapUv*0.137).rgb, vec3(0.3333)) * 0.4;
      c *= mix(1.0, clamp(dl / uDirtMean, 0.45, 1.75), 0.85*tNear + 0.1);
      // soft occlusion under plants (canopy shade + litter), near and far maps
      vec2 un = (P.xz - uOccN.xy)/uOccN.z + 0.5, uf = (P.xz - uOccF.xy)/uOccF.z + 0.5;
      if (un.x > 0.0 && un.x < 1.0 && un.y > 0.0 && un.y < 1.0) tOcc = texture2D(tOccN, un).r;
      if (uf.x > 0.0 && uf.x < 1.0 && uf.y > 0.0 && uf.y < 1.0) tOcc = max(tOcc, texture2D(tOccF, uf).r);
      c *= 1.0 - 0.62*tOcc;
      c *= mix(0.80, 1.04, vBake.y);          // dust and damp collect in hollows
      diffuseColor.rgb = c;
    }`);
    f = rep(f, '#include <normal_fragment_maps>', /* glsl */`
      { vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz*2.0 - 1.0; mapN.xy *= normalScale * tNear; normal = normalize(tbn * mapN); }
      {
        // procedural micro-relief; each octave fades out before it would alias at this pixel footprint
        float fp = max(length(dFdx(vWP.xz)), length(dFdy(vWP.xz)));
        float hgt = 0.0, fq = 0.021, am = 2.7;
        for (int i = 0; i < 5; i++) { float fd = 1.0 - smoothstep(0.16, 0.40, fq*fp); hgt += am*fd*vnoise2(vWP.xz*fq + float(i)*7.31); fq *= 2.7; am *= 0.40; }
        normal = perturbH(-vViewPosition, normal, vec2(dFdx(hgt), dFdy(hgt)));
        float hm = tMh * 32.0 * tMk;                 // metres of ridge-and-gully relief on the far range
        { // ledges where the harder beds crop out on steep faces (same beds as the colour bands)
          float fpy = max(fwidth(vWP.y), 0.05), st = smoothstep(0.22, 0.50, 1.0 - normalize(vWN).y);
          float z = vWP.y + 16.0*sin(vWP.x*0.0019 + 1.3) + 10.0*sin(vWP.z*0.0016 + 0.4) + 6.0*vnoise2(vWP.xz*0.004);
          // v3.8: a smooth (sine) ledge profile, faded out early. The old sawtooth (fract) had a hard step every 28 m, and its
          // derivative drew rows of bright and dark dashes across the far peaks, like brickwork
          float led = 0.5 + 0.5*sin(6.2832*(z/28.0 + 0.25*vnoise2(vWP.xz*0.003)));
          hm += 1.2*led*st*(1.0 - smoothstep(1.5, 4.0, fpy))*(1.0 - smoothstep(5.0, 12.0, fpy))*smoothstep(90.0, 420.0, vWP.y)*smoothstep(250.0, 900.0, length(vWP - cameraPosition));
        }
        normal = perturbH(-vViewPosition, normal, vec2(dFdx(hm), dFdy(hm)));
      }`);
    f = rep(f, '#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { float vb = mix(vBake.x, 0.35 + 0.65*vBake.x, smoothstep(2500.0, 6000.0, length(vWP - cameraPosition)));   // far ridges: softer baked shadow, so the coarse mesh does not show as steps
        reflectedLight.directDiffuse *= vb; reflectedLight.directSpecular *= vb; }
      { float tA = vBake.y * (1.0 - 0.4*tOcc); reflectedLight.indirectDiffuse *= tA; reflectedLight.indirectSpecular *= tA; }
      #if NUM_DIR_LIGHTS > 0
      { // ep39: the steppe is a pelt of dry grass - looking toward the low sun every blade glows (forward scattering), so
        // the bare ground between the grass cards and the far slopes get the same back-lit sheen the cards have
        vec3 gL = directionalLights[0].direction, gV = normalize(vViewPosition);
        float thru = pow(clamp(-dot(gV, gL), 0.0, 1.0), 2.0), grz = 1.0 - abs(dot(gV, normalize(vWN)));
        totalEmissiveRadiance += diffuseColor.rgb*directionalLights[0].color*(uSheen*thru*(0.35 + 0.65*grz)*vBake.x*0.3183);
        if (uSheen < 0.0) { totalEmissiveRadiance = vec3(vBake.x, thru, grz)*2.0; reflectedLight.directDiffuse *= 0.0; reflectedLight.indirectDiffuse *= 0.0; reflectedLight.directSpecular *= 0.0; reflectedLight.indirectSpecular *= 0.0; } }
#endif
      reflectedLight.indirectDiffuse *= vec3(1.10, 0.97, 0.78); reflectedLight.indirectSpecular *= vec3(0.30, 0.26, 0.20); reflectedLight.directSpecular *= 0.25;   // ep39: dawn bounce off dry grass is warm, not sky-blue`);
    s.fragmentShader = f;
  }, { tDirt: { value: tex.dirtC }, uDirtMean: { value: tex.dirtMean }, uSheen: { value: Number(new URLSearchParams(location.search).get('sheen') || 0.55) }, ...occ });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true; mesh.castShadow = new URLSearchParams(location.search).get('tcast') !== '0'; mesh.frustumCulled = false;
  mesh.userData.occ = occ;
  return mesh;
}

export { worldVaryings, WORLD_VARY, fbm };
