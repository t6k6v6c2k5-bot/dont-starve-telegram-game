// Склейка множества мелких деталей в одну сетку с одним материалом: цвет, шероховатость, металл, свечение и шерсть лежат в вершинах.
import * as T from './three.module.min.js';
let mat, solid; const NOISE = `float hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function make(char) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .7 }); m.customProgramCacheKey = () => 'pack' + char; m.userData.flash = { value: 0 };
  m.onBeforeCompile = s => { s.uniforms.flash = m.userData.flash;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat;varying vec4 vM;varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aMat;vB=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float flash;varying vec4 vM;varying vec3 vB;\n' + NOISE)
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor*vColor;vec3 base=diffuseColor.rgb;' + (char ? 'if(vM.w>.05){vec3 q=vec3(abs(vB.x),vB.yz);float ff=vn(q*vec3(110.,26.,110.))*.6+vn(q*vec3(220.,50.,220.))*.4;diffuseColor.rgb*=mix(1.,.66+ff*.62,vM.w);}else diffuseColor.rgb*=.965+.07*vn(vB*9.);' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=base*vM.z*4.;')
      .replace('#include <opaque_fragment>', (char ? 'float rr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=vec3(.42,.3,.2)*rr*(.6+.9*saturate(normal.y+.35))+base*.22;outgoingLight=mix(outgoingLight,vec3(1.,.9,.85),flash);' : '') + '\n#include <opaque_fragment>'); };
  return m;
}
export const charMat = () => make(1), worldMat = () => solid ||= make(0);
const v = new T.Vector3(), c = new T.Color(), nm = new T.Matrix3(), e = new T.Color();
// bones: список костей; каждая деталь жёстко крепится к ближайшей
export function pack(root, { bones, skip = () => false, inv } = {}) {
  root.updateMatrixWorld(true); const R = (inv || root.matrixWorld.clone().invert()), P = [], N = [], K = [], A = [], SI = [], SW = [], I = []; let n = 0;
  const walk = o => { if (!o.visible || skip(o)) return; if (o.isMesh) {
      const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, vc = g.attributes.color, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight, m4 = R.clone().multiply(o.matrixWorld), ms = Array.isArray(o.material) ? o.material : [o.material]; nm.getNormalMatrix(m4); const flip = m4.determinant() < 0;
      const vm = new Array(p.count).fill(0); if (ms.length > 1) for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) vm[g.index ? g.index.getX(i) : i] = gr.materialIndex;
      let b = 0; if (bones) { let u = o; while (u && !bones.includes(u)) u = u.parent; b = u ? bones.indexOf(u) : 0; }
      for (let i = 0; i < p.count; i++) { const m = ms[vm[i]]; v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        c.copy(m.color); if (vc && m.vertexColors) { c.r *= vc.getX(i); c.g *= vc.getY(i); c.b *= vc.getZ(i); } K.push(Math.sqrt(Math.min(1, c.r)), Math.sqrt(Math.min(1, c.g)), Math.sqrt(Math.min(1, c.b)));
        let em = 0; if (m.emissive && m.emissiveIntensity) { e.copy(m.emissive); em = m.emissiveIntensity * (e.r + e.g + e.b) / Math.max(.3, m.color.r + m.color.g + m.color.b); } A.push(m.roughness ?? .8, m.metalness ?? 0, Math.min(1, em / 4), g.attributes.fl ? g.attributes.fl.getX(i) : 0);
        if (bones) { if (o.isSkinnedMesh) for (let k = 0; k < 4; k++) { SI.push(sk.array[i * 4 + k]); SW.push(sw.getComponent(i, k)); } else { SI.push(b, 0, 0, 0); SW.push(1, 0, 0, 0); } } }
      const ix = g.index, cnt = ix ? ix.count : p.count, dbl = ms[0].side === T.DoubleSide && !o.isSkinnedMesh; for (let i = 0; i < cnt; i += 3) { const a = n + (ix ? ix.getX(i) : i), b2 = n + (ix ? ix.getX(i + 1) : i + 1), d = n + (ix ? ix.getX(i + 2) : i + 2); flip ? I.push(a, d, b2) : I.push(a, b2, d); if (dbl) I.push(a, d, b2); } n += p.count; }
    for (const q of o.children) walk(q); };
  walk(root); return { n, P, N, K, A, SI, SW, I };
}
export function geo(d) {
  const g = new T.BufferGeometry(), u8 = (a, s) => new T.BufferAttribute(Uint8Array.from(a, x => Math.round(Math.max(0, Math.min(1, x)) * 255)), s, true);
  g.setAttribute('position', new T.Float32BufferAttribute(d.P, 3)); g.setAttribute('normal', new T.BufferAttribute(Int8Array.from(d.N, x => Math.round(x * 127)), 3, true)); g.setAttribute('color', u8(d.K, 3)); g.setAttribute('aMat', u8(d.A, 4)); g.setIndex(d.n > 65535 ? new T.Uint32BufferAttribute(d.I, 1) : new T.Uint16BufferAttribute(d.I, 1)); return g;
}
export function packMesh(root, o) { const m = new T.Mesh(geo(pack(root, o)), worldMat()); m.castShadow = m.receiveShadow = true; return m; }
