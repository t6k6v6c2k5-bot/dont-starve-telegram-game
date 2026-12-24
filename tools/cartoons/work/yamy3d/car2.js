// Стара світло-блакитна легковичка з реальним салоном: вікна вирізані, видно водія. Ніс +z, кермо зліва (+x). Довжина 4.4 м.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,ss,smin,smax,clamp,len,rbox,mix} from '../hlib3d/sdf.js';
const PR=[[-2.05,.38],[-2.1,.92],[-1.95,1.02],[-1.42,1.07],[-.98,1.53],[.28,1.55],[1.0,1.05],[1.9,.90],[2.1,.72],[2.1,.38]],r=.07;
const poly=(P,px,py)=>{let d=1e9,s=1;const n=P.length;for(let i=0,j=n-1;i<n;j=i++){const a=P[i],b=P[j],ex=b[0]-a[0],ey=b[1]-a[1],wx=px-a[0],wy=py-a[1],h=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey)),bx=wx-ex*h,by=wy-ey*h;d=Math.min(d,bx*bx+by*by);const c1=py>=a[1],c2=py<b[1],c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s}return s*Math.sqrt(d)};
export const CW={f:1.32,r:-1.30,R:.315,x:.74};
const hw=(y,z)=>.86-.17*ss(1.0,1.65,y)-.03*ss(.65,.35,y)-.14*Math.pow(ss(1.05,2.2,Math.abs(z)),1.8);
const WINF=[[-.08,1.10],[-.08,1.48],[.22,1.48],[.80,1.10]],WINR=[[-1.12,1.10],[-.92,1.48],[-.2,1.48],[-.2,1.10]];
const hull=(x,y,z)=>{const ax=Math.abs(x),w=hw(y,z);let d=smax(poly(PR,z,y)-r,ax-w,.12);for(const c of[CW.f,CW.r]){const q=len(z-c,y-.32);d=smin(d,smax(smax(q-.42,-(q-.355),.02),ax-w-.01,.02),.03);d=smax(d,-Math.max(q-.365,.54-ax),.015)}return d};
const CAV=[[-1.55,.42],[-1.55,1.0],[-.95,1.53],[.26,1.55],[.98,1.0],[1.0,.42]];
let G;const geo=()=>G||(G=mesh((x,y,z)=>{const ax=Math.abs(x),d=hull(x,y,z);if(d>.05)return d;let c=smax(poly(CAV,z,y)-.02,ax-hw(y,z)+.06,.05);let e=smax(d,-c,.012);
 const sw=Math.min(poly(WINF,z,y),poly(WINR,z,y))-.02;e=smax(e,-smax(sw,.5-ax,.01),.012);
 e=smax(e,-smax(smax(Math.abs(y-1.275)-.195,ax-(.62-(y-1.1)*.24),.03),smax(.1-z,z-1.15,.01),.01),.012); // лобове
 return smax(e,-smax(smax(Math.abs(y-1.29)-.175,ax-(.6-(y-1.1)*.24),.03),smax(z+.75,-1.5-z,.01),.01),.012)},[-1.0,.22,-2.28],[1.0,1.74,2.28],.021));
export function car2(col=[.13,.33,.47]){const g=new THREE.Group(),B=new THREE.Group();g.add(B);g.body=B;const hl={value:0};g.hl=hl;const add=(ge,m,x=0,y=0,z=0,p=B)=>{const o=new THREE.Mesh(ge,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
 const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.34,clearcoat:.8,clearcoatRoughness:.12});
 m.onBeforeCompile=s=>{s.uniforms.hl=hl;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vNl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vNl=normal;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 vP,vNl;uniform float hl;float pM,eM,gR;float rr(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
 .replace('#include <color_fragment>',`{vec3 p=vP,n=normalize(vNl);float ax=abs(p.x),side=step(.5,abs(n.x)),a=.004;vec2 s=p.zy;pM=0.;eM=0.;float w=.86-.17*smoothstep(1.,1.65,p.y);
 float inn=step(ax,w-.045)*step(-1.58,p.z)*step(p.z,1.0)*step(.40,p.y)*step(p.y,1.585);
 vec3 c=vec3(${col.join(',')});float d1=vn(s*4.),d2=vn(s*19.+p.x*7.);c*=.94+.12*d1;
 float rust=smoothstep(.62,.8,d1*.55+d2*.45+.22*smoothstep(.62,.40,p.y));c=mix(c,vec3(.23,.10,.04)*(.6+.8*d2),rust*step(p.y,.75)*.85);
 c=mix(c,c*.55+vec3(.11,.085,.055),smoothstep(.85,.32,p.y+.15*d1)*.65);
 float ln=min(min(abs(s.x+.14),abs(s.x-.90)),abs(s.x+1.06));float dl=side*smoothstep(.007,.003,ln)*step(.46,p.y)*step(p.y,1.52);dl=max(dl,side*smoothstep(.007,.003,abs(p.y-.46))*step(-1.06,p.z)*step(p.z,.9));dl=max(dl,step(.4,n.y)*step(1.0,p.z)*smoothstep(.007,.003,abs(ax-.66)));
 pM=smoothstep(.45,.44,p.y);float fr=step(1.8,p.z),bk=step(p.z,-1.8);float mol=side*smoothstep(a,-a,abs(p.y-.70)-.022);
 float bm=(fr+bk)*smoothstep(a,-a,abs(p.y-.56)-.085);pM=clamp(pM+mol+bm,0.,1.);
 float hd=rr(vec2(ax,p.y),vec2(.56,.795),vec2(.155,.078),.02),hM=fr*smoothstep(a,-a,hd),gr=fr*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(0.,.795),vec2(.36,.062),.02)),tl=bk*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(.60,.84),vec2(.13,.085),.02));
 c=mix(c,vec3(.035),max(pM,dl));c=mix(c,vec3(.05)+.2*step(.55,fract(p.y*42.)),gr);c=mix(c,vec3(.72,.74,.76)*(.7+.3*sin(p.x*190.)),hM);c=mix(c,vec3(.5,.52,.53),fr*smoothstep(a,-a,abs(hd-.008)-.007));c=mix(c,vec3(.40,.02,.015),tl);
 c=mix(c,vec3(.17,.155,.14)*(.8+.4*d2),inn);pM=max(pM,inn);eM=hM*(1.-inn);diffuseColor.rgb=c;}`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.8,pM);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.93,.78)*eM*hl;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-pM;')};m.customProgramCacheKey=()=>'car2'+col.join();
 add(geo(),m);const blk=new THREE.MeshStandardMaterial({color:0x17181a,roughness:.7}),grey=new THREE.MeshStandardMaterial({color:0x4b4640,roughness:.9}),chr=new THREE.MeshStandardMaterial({color:0xb4b8bc,metalness:.85,roughness:.3});
 const gl=new THREE.MeshPhysicalMaterial({color:0xbfd6dc,transparent:true,opacity:.07,roughness:.03,depthWrite:false,specularIntensity:.12,envMapIntensity:.7,side:THREE.DoubleSide});const ws=add(new THREE.PlaneGeometry(1.24,.56),gl,0,1.285,.665);ws.rotation.x=-.965;g.ws=ws;ws.castShadow=false;const rw=add(new THREE.PlaneGeometry(1.2,.5),gl,0,1.29,-1.2);rw.rotation.set(.77,PIy(),0);rw.castShadow=false;
 // салон
 add(new RoundedBoxGeometry(1.42,.26,.34,3,.08),blk,0,.93,.80);const sw=new THREE.Group();sw.position.set(.36,.98,.50);sw.rotation.x=-.45;B.add(sw);g.wheelS=sw;const sp=new THREE.Group();sw.add(sp);g.steer=sp;add(new THREE.TorusGeometry(.185,.016,10,40),blk,0,0,0,sp);for(const a of[0,2.3,4.0]){const k=add(new THREE.BoxGeometry(.17,.03,.014),blk,Math.cos(a)*.09,Math.sin(a)*.09,0,sp);k.rotation.z=a}add(new THREE.CylinderGeometry(.05,.05,.04,20).rotateX(Math.PI/2),blk,0,0,0,sp);
 for(const x of[.36,-.36]){add(new RoundedBoxGeometry(.50,.16,.50,3,.06),grey,x,.50,.0);const b=add(new RoundedBoxGeometry(.48,.62,.14,3,.06),grey,x,.83,-.30);b.rotation.x=-.2}add(new RoundedBoxGeometry(1.25,.18,.45,3,.06),grey,0,.55,-.95);
 const mr=add(new RoundedBoxGeometry(.22,.06,.03,2,.015),blk,0,1.46,.36);const tr=new THREE.Group();tr.position.set(-.30,1.43,.36);B.add(tr);g.tree=tr;const ts=new THREE.Shape();[[0,0],[.035,-.05],[.018,-.05],[.05,-.095],[.012,-.095],[.012,-.115],[-.012,-.115],[-.012,-.095],[-.05,-.095],[-.018,-.05],[-.035,-.05]].forEach((p,i)=>i?ts.lineTo(...p):ts.moveTo(...p));add(new THREE.ExtrudeGeometry(ts,{depth:.004,bevelEnabled:false}),new THREE.MeshStandardMaterial({color:0x2f8a3c,roughness:.8}),0,-.04,0,tr);add(new THREE.CylinderGeometry(.0012,.0012,.05,5),blk,0,-.02,0,tr);
 for(const s of[-1,1]){add(new THREE.SphereGeometry(.1,18,12).scale(1,.72,.6),blk,s*.93,1.10,.72);for(const z of[-.02,-1.0])add(new RoundedBoxGeometry(.03,.03,.14,1,.01),chr,s*.85,.95,z)}
 // верхній багажник з валізою — силует упізнається здалеку
 for(const z of[-.62,.02])add(new RoundedBoxGeometry(1.25,.03,.04,1,.01),chr,0,1.68,z);const cs=add(new RoundedBoxGeometry(.72,.24,.5,3,.04),new THREE.MeshStandardMaterial({color:0x8a4a26,roughness:.7}),-.1,1.815,-.3);for(const x of[-.22,.22])add(new RoundedBoxGeometry(.045,.25,.51,1,.01),new THREE.MeshStandardMaterial({color:0x3c2414,roughness:.8}),-.1+x,1.816,-.3);
 g.wheels=[];const ty=new THREE.MeshStandardMaterial({color:0x18181a,roughness:.9});for(const s of[-1,1])for(const z of[CW.f,CW.r]){const st=new THREE.Group();st.position.set(s*CW.x,CW.R,z);g.add(st);const spn=new THREE.Group();st.add(spn);const t=new THREE.Mesh(new THREE.TorusGeometry(CW.R-.078,.078,14,40),ty);t.rotation.y=Math.PI/2;t.scale.z=1.15;t.castShadow=true;spn.add(t);const d=new THREE.Mesh(new THREE.CylinderGeometry(.205,.205,.1,28).rotateZ(Math.PI/2),chr);spn.add(d);for(let i=0;i<6;i++){const h=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.106,10).rotateZ(Math.PI/2),ty);h.position.set(0,Math.cos(i*1.047)*.13,Math.sin(i*1.047)*.13);spn.add(h)}const hb=new THREE.Mesh(new THREE.SphereGeometry(.055,14,10).scale(1.1,1,1),chr);hb.position.x=s*.045;spn.add(hb);g.wheels.push({st,spin:spn,front:z>0,s,z})}
 add(new THREE.BoxGeometry(1.2,.1,3.8),blk,0,.33,0);return g}
function PIy(){return Math.PI}
