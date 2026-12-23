// Персонажи и бусик: головы из SDF (surface nets), кепки, глаза с веками и зрачками, щетина в шейдере.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,ell,rbox,smin,smax,clamp,len} from './sdf.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

// --- форма головы (м), начало координат у основания шеи, лицо смотрит в +z
export function headSDF(o={}){const jw=o.jaw??1,nz=o.nose??1,ch=o.chub??1;
 return (x,y,z)=>{const ax=Math.abs(x);
  let d=ell(x,y,z,0,.175,-.005,.086*ch,.104,.098);                    // череп
  d=smin(d,ell(x,y,z,0,.105,.018,.079*ch*jw,.072,.083),.035);          // щёки/челюсть
  d=smin(d,ell(x,y,z,0,.058,.058,.038*jw,.032,.036),.03);              // подбородок
  d=smin(d,ell(x,y,z,0,.02,-.012,.052,.085,.05),.03);                  // шея
  d=smin(d,ell(ax,y,z,.03,.163,.082,.036,.014,.024),.02);              // надбровья
  d=smin(d,ell(x,y,z,0,.128,.1,.017*nz,.03*nz,.03*nz),.014);           // нос
  d=smin(d,ell(x,y,z,0,.112,.11,.021*nz,.014*nz,.018*nz),.01);         // кончик носа
  d=smin(d,ell(ax,y,z,.087*ch,.145,.0,.013,.03,.021),.012);            // уши
  d=smax(d,-ell(ax,y,z,.034,.146,.092,.02,.016,.016),.012);            // глазницы
  d=smax(d,-ell(x,y,z,0,.083,.098,.02,.004,.02),.006);                 // щель рта
  return d}}
const skinMat=(tone,stub)=>{const m=new THREE.MeshPhysicalMaterial({color:tone,roughness:.52,sheen:.4,sheenColor:new THREE.Color(1,.6,.5),sheenRoughness:.6});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vL;float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
  {float fz=smoothstep(.0,.06,vL.z);float low=smoothstep(.125,.095,vL.y)*smoothstep(.02,.05,vL.y);float ups=smoothstep(.09,.1,vL.y)*smoothstep(.115,.1,vL.y)*smoothstep(.03,.012,abs(vL.x))*0.;
   float st=(low)*fz*${stub.toFixed(2)};float dots=step(.55,hh(floor(vL*1400.)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.5,.48),st*(.55+.45*dots));
   float lip=smoothstep(.012,.0,abs(vL.y-.083))*smoothstep(.03,.02,abs(vL.x))*step(.09,vL.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.12,.1),lip*.8);
   float blush=smoothstep(.035,.0,length(vec2(abs(vL.x)-.05,vL.y-.11)))*step(.04,vL.z);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,.82,.8),blush*.5);}`)};
 return m};
const geoCache={};
function headGeo(key,o){return geoCache[key]||(geoCache[key]=mesh(headSDF(o),[-.13,-.08,-.13],[.13,.3,.15],.0045))}

// --- головные уборы
const knit=(col)=>{const m=new THREE.MeshStandardMaterial({color:col,roughness:.95});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=.8+.2*abs(sin(atan(vL.x,vL.z)*40.));')};return m};
function hat(type,col){const g=new THREE.Group();
 if(type==='beanie'){const b=mesh((x,y,z)=>{let d=ell(x,y,z,0,.2,-.01,.094,.098,.104);d=smax(d,-(y-.17),.01);return smin(d,rbox(x,y,z,0,.178,-.01,.096,.022,.106,.02),.01)},[-.13,.12,-.13],[.13,.32,.13],.004);g.add(new THREE.Mesh(b,knit(col)))}
 if(type==='flat'){const b=mesh((x,y,z)=>{let d=ell(x,y,z,0,.215,.0,.1,.05,.11);d=smax(d,-(y-.185),.01);const v=ell(x,y,z,0,.19,.11,.085,.012,.06);return smin(d,smax(v,-(z-.06),.01),.01)},[-.13,.15,-.13],[.13,.28,.2],.004);g.add(new THREE.Mesh(b,new THREE.MeshStandardMaterial({color:col,roughness:.9})))}
 if(type==='cap'){const b=mesh((x,y,z)=>{let d=ell(x,y,z,0,.19,-.01,.093,.092,.102);d=smax(d,-(y-.18),.01);const v=ell(x,y,z,0,.19,-.13,.075,.01,.075);return smin(d,smax(v,z+.06,.01),.012)},[-.13,.14,-.22],[.13,.3,.13],.004);
  const cm=new THREE.MeshStandardMaterial({color:col,roughness:.7});g.add(new THREE.Mesh(b,cm));const bt=new THREE.Mesh(new THREE.SphereGeometry(.012,10,8),cm);bt.position.set(0,.28,-.01);g.add(bt);
  const strap=new THREE.Mesh(new THREE.TorusGeometry(.03,.005,6,16,Math.PI),new THREE.MeshStandardMaterial({color:0x222222}));strap.position.set(0,.2,.095);g.add(strap)}
 if(type==='hood'){const b=mesh((x,y,z)=>{let d=ell(x,y,z,0,.17,-.02,.12,.135,.13);d=smax(d,-ell(x,y,z,0,.13,.07,.08,.11,.1),.02);return d},[-.15,.0,-.16],[.15,.32,.16],.005);g.add(new THREE.Mesh(b,new THREE.MeshStandardMaterial({color:col,roughness:.95,side:THREE.DoubleSide})))}
 g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});return g}

// --- глаза: склера + радужка + зрачок + блик, веки (сферы цвета кожи), брови
function eyes(tone,browCol){const G=new THREE.Group();G.eyes=[];G.lids=[];G.brows=[];
 const sclera=new THREE.MeshPhysicalMaterial({color:0xf4efe8,roughness:.15,clearcoat:1,clearcoatRoughness:.05});
 const iris=new THREE.MeshStandardMaterial({color:0x4d3a26,roughness:.3}),pup=new THREE.MeshBasicMaterial({color:0x050505}),hl=new THREE.MeshBasicMaterial({color:new THREE.Color(3,3,3)});
 const lidM=new THREE.MeshPhysicalMaterial({color:tone,roughness:.5,sheen:.4,sheenColor:new THREE.Color(1,.6,.5)});
 for(const s of[-1,1]){const e=new THREE.Group();e.position.set(s*.034,.146,.083);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.0205,24,18),sclera);e.add(ball);
  const look=new THREE.Group();e.add(look);const ir=new THREE.Mesh(new THREE.SphereGeometry(.0105,18,12),iris);ir.position.z=.0168;ir.scale.z=.45;look.add(ir);
  const p=new THREE.Mesh(new THREE.SphereGeometry(.0055,12,8),pup);p.position.z=.0202;p.scale.z=.4;look.add(p);const h=new THREE.Mesh(new THREE.SphereGeometry(.0022,8,6),hl);h.position.set(-.004,.005,.0212);e.add(h);
  const lid=new THREE.Mesh(new THREE.SphereGeometry(.0225,24,12,0,Math.PI*2,0,Math.PI/2),lidM);lid.rotation.x=-1.9;e.add(lid);
  const lid2=new THREE.Mesh(new THREE.SphereGeometry(.0222,24,12,0,Math.PI*2,0,Math.PI/2),lidM);lid2.rotation.x=1.9+Math.PI;e.add(lid2);
  const brow=new THREE.Mesh(new RoundedBoxGeometry(.034,.0075,.01,2,.003),new THREE.MeshStandardMaterial({color:browCol,roughness:1}));brow.position.set(s*.034,.171,.098);
  G.add(e,brow);G.eyes.push({e,look,lid,lid2,s});G.brows.push(brow)}
 return G}

// --- человек: голова + шапка + глаза + воротник
export function man(o){const g=new THREE.Group(),tone=new THREE.Color(o.tone||0xe0ad8c);
 const head=new THREE.Mesh(headGeo(o.key||'d',o),skinMat(tone,o.stub??.9));head.castShadow=head.receiveShadow=true;g.add(head);
 const E=eyes(tone,o.brow||0x2a1d14);g.add(E);g.E=E;
 if(o.hat)g.add(hat(o.hat,o.hatCol));
 if(o.collar){const c=mesh((x,y,z)=>{let d=ell(x,y,z,0,-.02,-.01,.13,.06,.11);return smax(d,-ell(x,y,z,0,.0,-.0,.06,.09,.055),.02)},[-.16,-.1,-.15],[.16,.06,.15],.006);
  const cm=new THREE.Mesh(c,new THREE.MeshStandardMaterial({color:o.collar,roughness:.9}));cm.castShadow=true;g.add(cm)}
 // руки, держащие ветки у лица
 if(o.hands){const hm=skinMat(tone,0);for(const s of[-1,1]){const h=mesh((x,y,z)=>smin(ell(x,y,z,0,0,0,.034,.048,.03),ell(x,y,z,0,.035,.006,.03,.022,.024),.02),[-.05,-.06,-.05],[.05,.07,.05],.004);
   const hd=new THREE.Mesh(h,hm);hd.position.set(s*.1,.06,.075);hd.rotation.z=-s*.25;hd.castShadow=true;g.add(hd);
   const br=new THREE.Mesh(new THREE.CylinderGeometry(.003,.004,.13,6),new THREE.MeshStandardMaterial({color:0x4a3a26}));br.position.set(s*.13,.11,.08);br.rotation.z=-s*.5;g.add(br);g.br=g.br||[];g.br.push(br)}}
 // мимика: look [-1..1], blink 0..1, brow up 0..1
 g.set=(lx,ly,blink,bu)=>{for(const k of E.eyes){k.look.rotation.set(-ly*.35,lx*.5,0);const c=clamp(blink);k.lid.rotation.x=-1.9+c*1.75;k.lid2.rotation.x=1.9+Math.PI-c*.55}
  E.brows.forEach((b,i)=>{b.position.y=.171+bu*.01;b.rotation.z=(i?-1:1)*bu*.25})};
 g.set(0,0,0,0);return g}

// --- белый микроавтобус (без номеров и логотипов)
export function van(){const g=new THREE.Group();
 const paint=new THREE.MeshPhysicalMaterial({color:0xd6d6d2,roughness:.38,clearcoat:1,clearcoatRoughness:.12,metalness:.05});
 const glass=new THREE.MeshPhysicalMaterial({color:0x0b0f14,roughness:.05,metalness:.2,clearcoat:1,envMapIntensity:2.2});
 const blk=new THREE.MeshStandardMaterial({color:0x1b1c1e,roughness:.7});
 const add=(geo,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;g.add(o);return o};
 // кузов (длина вдоль z, нос в +z)
 add(new RoundedBoxGeometry(2.0,2.05,4.3,4,.22),paint,0,1.45,-.55);
 add(new RoundedBoxGeometry(1.96,1.15,1.6,4,.28),paint,0,.98,2.0);                 // капот/нос
 add(new RoundedBoxGeometry(1.94,1.0,1.05,4,.3),paint,0,1.7,1.25,-.5);             // лобовая часть
 add(new RoundedBoxGeometry(1.78,.82,.06,2,.03),glass,0,1.83,1.62,-.52);           // лобовое стекло
 for(const s of[-1,1]){add(new RoundedBoxGeometry(.04,.62,.95,2,.03),glass,s*1.0,1.86,1.05);      // окна кабины
  for(let i=0;i<3;i++)add(new RoundedBoxGeometry(.04,.6,1.05,2,.04),glass,s*1.0,1.92,-.1-i*1.2)}  // окна салона (тонированные)
 add(new RoundedBoxGeometry(1.9,.22,.18,2,.06),blk,0,.52,2.8);                    // бампер
 add(new RoundedBoxGeometry(1.2,.3,.06,2,.04),blk,0,.95,2.79);                    // решётка
 add(new RoundedBoxGeometry(1.9,.24,.16,2,.06),blk,0,.5,-2.7);
 const hlM=new THREE.MeshStandardMaterial({color:0xffffff,emissive:new THREE.Color(1,.95,.85),emissiveIntensity:2.2,roughness:.1});g.hl=hlM;
 for(const s of[-1,1]){add(new RoundedBoxGeometry(.38,.18,.08,2,.04),hlM,s*.7,1.06,2.78);
  for(const z of[1.85,-1.9]){const w=add(new THREE.CylinderGeometry(.36,.36,.26,24),blk,s*.92,.36,z,0,0,Math.PI/2);const rim=add(new THREE.CylinderGeometry(.2,.2,.27,16),new THREE.MeshStandardMaterial({color:0x9aa0a6,metalness:.8,roughness:.3}),s*.93,.36,z,0,0,Math.PI/2)}
  add(new RoundedBoxGeometry(.04,.05,1.3,1,.01),blk,s*1.01,1.55,-.6)}             // направляющая сдвижной двери
 const mir=new THREE.Mesh(new RoundedBoxGeometry(.06,.2,.14,1,.03),blk);
 for(const s of[-1,1]){const m=mir.clone();m.position.set(s*1.12,1.7,1.45);g.add(m)}
 // сдвижная дверь (правый борт, x+)
 const door=add(new RoundedBoxGeometry(.05,1.55,1.25,2,.06),paint,1.015,1.25,.1);g.door=door;
 const dw=add(new RoundedBoxGeometry(.04,.55,1.0,2,.04),glass,1.04,1.9,.1);g.dw=dw;
 const dark=add(new THREE.BoxGeometry(.02,1.5,1.2),new THREE.MeshBasicMaterial({color:0x050505}),.99,1.25,.1);g.dark=dark;
 return g}
