// Общие кирпичики сцен: инстансы, деревья, листья, травы, столбы
import * as THREE from 'three';
import {mergeGeometries as mg} from 'three/addons/utils/BufferGeometryUtils.js';
import {cv,rnd} from './world.js';import {clamp} from './sdf.js';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),merge=l=>mg(l.map(g=>g.index?g.toNonIndexed():g));
export const std=o=>new THREE.MeshStandardMaterial(o),box=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);
export const T=(x,y,z,ry=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),typeof s==='number'?V(s,s,s):s);
export const limb=(a,b,r0,r1,n=9)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),n,1);g.translate(0,d.length()/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()));g.translate(a.x,a.y,a.z);return g};
export function kit(scene){const K={uT:{value:0}};
 K.add=(g,m,x=0,y=0,z=0,p=scene)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
 K.inst=(g,m,l,c,p=scene)=>{const im=new THREE.InstancedMesh(g,m,l.length);l.forEach((M,i)=>{im.setMatrixAt(i,M);if(c)im.setColorAt(i,c[i])});im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();p.add(im);return im};
 K.chunk=(g,m,l,c,st)=>{const b={};l.forEach((M,i)=>{const k=Math.floor(M.elements[12]/st)+'_'+Math.floor(M.elements[14]/st);(b[k]||(b[k]=[[],[]]))[0].push(M);c&&b[k][1].push(c[i])});return Object.values(b).map(([l,q])=>K.inst(g,m,l,c?q:null))};
 // ветер для всего растительного
 K.sway=(m,amp=.02,glow=0)=>{m.onBeforeCompile=s=>{s.uniforms.uT=K.uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;vec3 iq=instanceMatrix[3].xyz;mvPosition.xyz+=${amp.toFixed(3)}*max(mvPosition.y-iq.y+.2,0.)*sin(uT*vec3(1.3,1.7,1.5)+iq*vec3(.35,1.,.4));
#endif
 mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);if(glow)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.17,.05)*${glow.toFixed(2)};`)};m.customProgramCacheKey=()=>'sway'+amp+glow;return m};
 const leafC=(n,rw,rh)=>cv(256,256,(g,w,h)=>{for(let i=0;i<n;i++){g.save();g.translate(rw+rnd()*(w-2*rw),rw+rnd()*(h-2*rw));g.rotate(rnd()*6.28);const c=.72+rnd()*.28;g.fillStyle=`rgb(${205*c|0},${225*c|0},${170*c|0})`;g.beginPath();g.moveTo(-rw,0);g.bezierCurveTo(-rw*.4,-rh*1.3,rw*.5,-rh*1.2,rw,0);g.bezierCurveTo(rw*.5,rh*1.2,-rw*.4,rh*1.3,-rw,0);g.fill();g.restore()}});
 const nomip=t=>{t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return t};
 K.clusterM=K.sway(std({map:nomip(leafC(17,28,12)),alphaTest:.5,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.62}),.02,1);
 K.leafM=K.sway(std({map:leafC(1,120,62),alphaTest:.5,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.62}),.02,1);K.card=new THREE.PlaneGeometry(1,1);
 const bark=std({map:cv(128,256,(g,w,h)=>{g.fillStyle='#7a6652';g.fillRect(0,0,w,h);for(let i=0;i<420;i++){g.strokeStyle=`rgba(${rnd()<.5?'35,26,18':'165,145,120'},.35)`;g.lineWidth=1+rnd()*2.5;const x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*8,y+12+rnd()*36);g.stroke()}},[2,3]),roughness:.95});
 K.tree=(x,y,z,h,r,hue,{n=46,poplar=0,ls=1}={})=>{const gs=[],tips=[],lean=V((rnd()-.5)*.4,h*.5,(rnd()-.5)*.4),top=V(lean.x*1.5,h*.88,lean.z*1.5);gs.push(limb(V(),lean,h*.022+.06,h*.015+.03),limb(lean,top,h*.015+.03,.03));
  for(let i=0;i<14;i++){const k=(poplar?.12:.3)+(poplar?.85:.62)*i/14,b=k<.58?lean.clone().multiplyScalar(k/.58):lean.clone().lerp(top,(k-.58)/.42),a=i*2.4+rnd(),l=r*(poplar?.8-.45*k:1.05-.55*Math.abs(k-.55)*1.6)*(.8+rnd()*.35),e=b.clone().add(V(Math.cos(a)*l,l*(poplar?1.6:.55),Math.sin(a)*l));gs.push(limb(b,e,.05,.018,6));tips.push(e,b.clone().lerp(e,.6))}tips.push(top);
  K.add(merge(gs),bark,x,y,z);const L=[],C=[],q=new THREE.Quaternion(),e=new THREE.Euler();tips.forEach(p=>{const cr=r*(poplar?.42:.44);for(let i=0;i<n;i++){let o;do o=V(rnd()*2-1,rnd()*2-1,rnd()*2-1);while(o.length()>1);const pp=p.clone().add(o.multiply(V(cr,cr*(poplar?1.5:.75),cr)));q.setFromEuler(e.set(rnd()*6,rnd()*6,rnd()*6));const s=(.55+rnd()*.35)*ls;L.push(new THREE.Matrix4().compose(pp.add(V(x,y,z)),q,V(s,s,s)));C.push(new THREE.Color().setHSL(hue+(rnd()-.5)*.04,.5+rnd()*.15,(.2+rnd()*.13)*(.75+.35*clamp(o.y+.5))))}});K.inst(K.card,K.clusterM,L,C)};
 return K}
