import * as THREE from 'three';
import { U, patch, mulberry } from './core.js';
import { ATMO } from './glsl.js';

// ---- birds: three boid flocks; simulation on the CPU, wings and orientation in the vertex shader ----
// A smooth bird (~330 triangles): a lofted body with head and beak, a fanned notched tail, cambered wings with a curved
// leading edge and five separate primary feathers at each tip. Indexed, with averaged normals so it shades round.
function birdMesh() {
  const pos = [], part = [], idx = [];
  const v = (x, y, z, w) => { pos.push(x, y, z); part.push(w); return pos.length / 3 - 1; };
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  // body: rings along z, elliptic section, radius profile with a neck and head
  const ZS = [-0.13, -0.08, -0.02, 0.05, 0.12, 0.19, 0.25, 0.29, 0.33, 0.36], RS = [0.035, 0.06, 0.085, 0.095, 0.09, 0.072, 0.05, 0.052, 0.045, 0.025], SEG = 10;
  const rings = ZS.map((z, i) => { const r = []; for (let k = 0; k < SEG; k++) { const a = k / SEG * Math.PI * 2; r.push(v(Math.cos(a) * RS[i] * 1.05, Math.sin(a) * RS[i] * 0.95 + (i >= 6 ? 0.018 : 0), z, 0)); } return r; });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < SEG; k++) quad(rings[i][k], rings[i][(k + 1) % SEG], rings[i + 1][(k + 1) % SEG], rings[i + 1][k]);
  const beak = v(0, 0.012, 0.43, 0), back = v(0, 0, -0.15, 0);
  for (let k = 0; k < SEG; k++) { idx.push(rings[rings.length - 1][k], rings[rings.length - 1][(k + 1) % SEG], beak); idx.push(rings[0][(k + 1) % SEG], rings[0][k], back); }
  // tail: a fan with a shallow notch
  const tailPts = [[-0.035, -0.09], [-0.12, -0.36], [-0.06, -0.39], [0, -0.35], [0.06, -0.39], [0.12, -0.36], [0.035, -0.09]];
  const tRoot = v(0, 0, -0.07, 0), tv = tailPts.map(([x, z]) => v(x, 0.005, z, 0));
  for (let k = 0; k < tv.length - 1; k++) idx.push(tRoot, tv[k], tv[k + 1]);
  // wings
  const lerp = (a, b, t) => a + (b - a) * t;
  const curve = (pts, x) => { for (let i = 0; i < pts.length - 1; i++) if (x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); const s = t * t * (3 - 2 * t); return lerp(pts[i][1], pts[i + 1][1], s); } return pts[pts.length - 1][1]; };
  const LE = [[0.05, 0.14], [0.22, 0.19], [0.37, 0.205], [0.52, 0.14], [0.66, 0.04], [0.80, -0.13]];
  const TE = [[0.05, -0.08], [0.22, -0.06], [0.40, -0.02], [0.50, -0.01]];
  for (const sd of [1, -1]) {
    const SX = [0.05, 0.12, 0.19, 0.26, 0.33, 0.40, 0.47], CH = 4, grid = [];
    for (const x of SX) {
      const le = curve(LE, x), te = curve(TE, x), row = [];
      for (let c = 0; c <= CH; c++) { const t = c / CH, z = lerp(le, te, t); row.push(v(sd * x, 0.028 * Math.sin(Math.PI * Math.pow(t, 0.7)) * (1 - x), z, 1)); }
      grid.push(row);
    }
    for (let i = 0; i < grid.length - 1; i++) for (let c = 0; c < CH; c++) sd > 0 ? quad(grid[i][c], grid[i + 1][c], grid[i + 1][c + 1], grid[i][c + 1]) : quad(grid[i][c], grid[i][c + 1], grid[i + 1][c + 1], grid[i + 1][c]);
    // hand: five primaries fanning out from the wrist, gaps between them
    const wx = 0.47, wle = curve(LE, wx), wte = curve(TE, wx);
    for (let f = 0; f < 5; f++) {
      const t0 = f / 5, t1 = (f + 0.82) / 5;
      const r0 = lerp(wle, wte, t0), r1 = lerp(wle, wte, t1);
      const tipX = 0.80 - f * 0.045, tipZ = -0.13 - f * 0.035, w = 0.022 - f * 0.002;
      const a = v(sd * wx, 0.01, r0, 1), b = v(sd * wx, 0.01, r1, 1);
      const mx = lerp(wx, tipX, 0.6), mz = lerp((r0 + r1) / 2, tipZ, 0.6);
      const c = v(sd * mx, 0.004, mz - w, 1), d = v(sd * mx, 0.004, mz + w, 1), e = v(sd * tipX, 0, tipZ, 1);
      if (sd > 0) { quad(a, d, c, b); idx.push(d, e, c); } else { quad(a, b, c, d); idx.push(d, c, e); }
    }
  }
  // averaged normals
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx2 = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx2 - ux * wz, nz = ux * wy - uy * wx2;
    for (const q of [a, b, c]) { nrm[q] += nx; nrm[q + 1] += ny; nrm[q + 2] += nz; }
  }
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  return { pos, part, nrm: Array.from(nrm), idx };
}

export function buildBirds(scene, env, t0) {
  const { pos, part, nrm, idx } = birdMesh();
  // Ep39: a small skein of birds crossing the dawn sky, plus a pair low over the grass. Pure functions of time (seekable).
  const R = mulberry(77), BIRDS = [];
  for (const g of env.groups) for (let i = 0; i < g.n; i++) {
    const side = i === 0 ? 0 : (i % 2 ? 1 : -1), rank = Math.ceil(i / 2);
    BIRDS.push({ g, off: [side * rank * g.gap * 0.85 + (R() - 0.5) * 1.2, (R() - 0.5) * 1.0 - rank * 0.25, -rank * g.gap + (R() - 0.5) * 1.4], ph: R() * 6.28, fr: g.flap * (0.9 + R() * 0.2), size: g.size * (0.9 + R() * 0.2), w: [R() * 6.28, R() * 6.28] });
  }
  const N = BIRDS.length;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aPos = mk(3), aFw = mk(3), aUp = mk(3), aWing = mk(4);
  g.setAttribute('aPos', aPos); g.setAttribute('aFw', aFw); g.setAttribute('aUp', aUp); g.setAttribute('aWing', aWing);
  g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aPart; attribute vec3 aPos, aFw, aUp; attribute vec4 aWing; varying vec3 vW; varying vec3 vUp; varying float vSpan; varying float vBlur; varying vec3 vN;
      void main(){
        vec3 fw = normalize(aFw), up = normalize(aUp - fw*dot(aUp, fw)), rt = cross(fw, up);
        vec3 lp = position; float sx = sign(lp.x), span = abs(lp.x);
        vec3 ln = normal;
        if (aPart > 0.5) {   // shoulder and wrist bend smoothly (soft hinge), the normal turns with the surface
          float k = smoothstep(0.28, 0.46, span), inner = mix(span, 0.37, k), outer = span - inner;
          float y0 = lp.y;
          lp.y = y0 + sin(aWing.x)*inner + sin(aWing.y)*outer;
          lp.x = sx*(cos(aWing.x)*inner + cos(aWing.y)*outer);
          float ang = sx*mix(aWing.x, aWing.y, k), c = cos(ang), sn = sin(ang);
          ln = vec3(normal.x*c - normal.y*sn, normal.x*sn + normal.y*c, normal.z);
        }
        vW = aPos + (rt*lp.x + up*lp.y + fw*lp.z) * aWing.z;
        vN = rt*ln.x + up*ln.y + fw*ln.z;
        vUp = up; vSpan = span * aPart; vBlur = aWing.w * aPart * smoothstep(0.1, 0.7, span);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec3 vUp; varying float vSpan; varying float vBlur; varying vec3 vN;
      ${ATMO}
      void main(){
        vec3 n = normalize(vN);
        if (dot(n, cameraPosition - vW) < 0.0) n = -n;
        float upper = step(0.0, dot(n, vUp));
        vec3 base = mix(vec3(0.36, 0.29, 0.22), vec3(0.17, 0.115, 0.075), upper);
        base *= mix(1.0, 0.55, smoothstep(0.45, 0.74, vSpan));
        vec3 amb = mix(vec3(0.46, 0.36, 0.24), vec3(0.52, 0.56, 0.62), n.y*0.5 + 0.5);
        float thru = (1.0 - upper) * smoothstep(0.2, 0.7, vSpan) * max(dot(-n, uSunDir), 0.0);   // light through the flight feathers
        vec3 col = base * (amb + uSunCol*2.1*max(dot(n, uSunDir), 0.0) + uSunCol*vec3(1.0, 0.8, 0.55)*0.9*thru);
        // against the sun the flight feathers let light through, golden, more toward the free edge and the tip; the body and
        // the stacked coverts stay a dark silhouette (idea from akella's raptor in "Under the beeches")
        float back = pow(clamp(dot(normalize(vW - cameraPosition), normalize(uSunDir)), 0.0, 1.0), 4.0);
        col += uSunCol*vec3(1.0, 0.68, 0.34)*0.6*back*smoothstep(0.28, 0.85, vSpan);
        gl_FragColor = vec4(atmoApply(col, vW, cameraPosition), 1.0 - 0.6*clamp(vBlur, 0.0, 1.0));   // fast wing tips smear (coverage)
      }`,
  });
  m.alphaToCoverage = true;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  const write = (t) => {
    BIRDS.forEach((b, k) => {
      const g = b.g, p = g.path(t), q = g.path(t + 0.05), fx = (q[0] - p[0]) / 0.05, fy = (q[1] - p[1]) / 0.05, fz = (q[2] - p[2]) / 0.05, l = Math.hypot(fx, fy, fz) || 1;
      const F = [fx / l, fy / l, fz / l], Rt = [-F[2], 0, F[0]], rl = Math.hypot(Rt[0], Rt[2]) || 1; Rt[0] /= rl; Rt[2] /= rl;
      const wob = [Math.sin(t * 0.7 + b.w[0]) * 0.6, Math.sin(t * 0.9 + b.w[1]) * 0.4, Math.sin(t * 0.5 + b.w[0] * 2) * 0.5];
      const x = p[0] + Rt[0] * b.off[0] + F[0] * b.off[2] + wob[0], y = p[1] + b.off[1] + wob[1], z = p[2] + Rt[2] * b.off[0] + F[2] * b.off[2] + wob[2];
      const k3 = k * 3, k4 = k * 4;
      aPos.array[k3] = x; aPos.array[k3 + 1] = y; aPos.array[k3 + 2] = z;
      aFw.array[k3] = F[0]; aFw.array[k3 + 1] = F[1]; aFw.array[k3 + 2] = F[2];
      aUp.array[k3] = 0; aUp.array[k3 + 1] = 1; aUp.array[k3 + 2] = 0;
      // flap in bouts, glide between them
      const am = 0.25 + 0.75 * Math.max(0, Math.min(1, 0.5 + 1.4 * Math.sin(t * 0.55 + b.ph))), ph = t * b.fr * 6.283 + b.ph;
      aWing.array[k4] = am * (0.44 * Math.sin(ph) + 0.06) + (1 - am) * 0.17;
      aWing.array[k4 + 1] = am * (0.66 * Math.sin(ph - 0.8) - 0.04) + (1 - am) * 0.03;
      aWing.array[k4 + 2] = b.size;
      aWing.array[k4 + 3] = am * Math.abs(Math.cos(ph - 0.8));
    });
    aPos.needsUpdate = aFw.needsUpdate = aUp.needsUpdate = aWing.needsUpdate = true;
  };
  write(t0);
  const update = (t) => write(t);
  return { update };
}

