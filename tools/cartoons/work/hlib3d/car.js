// Легковой хэтчбек/седан ~4.1 м для парковки во дворе. Нос +z.
import * as THREE from 'three';
import {mesh,ss,smin,smax,clamp,len} from './sdf.js';
const PR=[[-1.98,.34],[-2.0,.85],[-1.86,.93],[-1.25,.98],[-.72,1.33],[.35,1.34],[1.02,.93],[1.82,.78],[1.98,.62],[1.98,.34]],r=.07;
const poly=(px,py)=>{let d=1e9,s=1;const n=PR.length;for(let i=0,j=n-1;i<n;j=i++){const a=PR[i],b=PR[j],ex=b[0]-a[0],ey=b[1]-a[1],wx=px-a[0],wy=py-a[1],h=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey)),bx=wx-ex*h,by=wy-ey*h;d=Math.min(d,bx*bx+by*by);const c1=py>=a[1],c2=py<b[1],c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s}return s*Math.sqrt(d)};
let G;const geo=()=>G||(G=mesh((x,y,z)=>{const ax=Math.abs(x),w=.82-.2*ss(.9,1.42,y)-.03*ss(.6,.3,y)-.13*Math.pow(ss(1.0,2.1,Math.abs(z)),1.8);let d=smax(poly(z,y)-r,ax-w,.12);for(const c of[1.24,-1.24]){const q=len(z-c,y-.3);d=smin(d,smax(smax(q-.39,-(q-.33),.02),ax-w-.01,.02),.03);d=smax(d,-Math.max(q-.34,.52-ax),.015)}return d},[-.95,.2,-2.15],[.95,1.5,2.15],.026));
export function car(col){const g=new THREE.Group();const m=new THREE.MeshPhysicalMaterial({color:col,roughness:.32,clearcoat:.9,clearcoatRoughness:.08});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vNl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vNl=normal;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 vP,vNl;float gM,pM;float rr(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`).replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 p=vP,n=normalize(vNl);float ax=abs(p.x),side=step(.5,abs(n.x)),a=.005;vec2 s=p.zy;gM=0.;pM=0.;
 float cab=max(max(s.y-1.31,.97-s.y),max((s.x-(.38+(1.32-s.y)*1.62)),(-(s.x)-(.70+(1.32-s.y)*1.45))));float w=max(cab,-(abs(s.x+.08)-.03));w=max(w,-(abs(s.x+.92)-.025));gM=side*smoothstep(a,-a,w+.02);
 float ws=max(max(p.y-1.33,.99-p.y),ax-(.66-(p.y-1.)*.25));gM=max(gM,step(.25,n.z)*step(.25,p.z)*step(p.z,1.05)*smoothstep(a,-a,ws));gM=max(gM,step(n.z,-.3)*step(p.z,-.6)*step(-1.3,p.z)*smoothstep(a,-a,ws+.02));
 float ln=min(min(abs(s.x+.08),abs(s.x-.98-(.0))),abs(s.x+1.02));float gap=side*smoothstep(.007,.003,ln)*step(.42,p.y)*step(p.y,1.3);gap=max(gap,step(.4,n.y)*step(.95,p.z)*smoothstep(.007,.003,abs(ax-.62)));
 pM=smoothstep(.44,.43,p.y)+side*smoothstep(a,-a,abs(p.y-.62)-.02);pM=clamp(pM,0.,1.);
 float fr=step(1.7,p.z),bk=step(p.z,-1.75);float hl=fr*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(.55,.70),vec2(.16,.075),.04)),gr=fr*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(0.,.70),vec2(.33,.05),.03)),tl=bk*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(.58,.76),vec2(.14,.085),.03));
 vec3 c=diffuseColor.rgb;c=mix(c,c*.6+vec3(.09,.075,.055),smoothstep(.75,.3,p.y)*.6);c=mix(c,vec3(.03),max(pM,max(gap,gr)));c=mix(c,vec3(.7,.73,.75)*(.7+.3*sin(p.x*200.)),hl);c=mix(c,vec3(.38,.02,.015),tl);c=mix(c,vec3(.012,.016,.02),gM);float pl=(fr+bk)*smoothstep(a,-a,rr(vec2(p.x,p.y),vec2(0.,.5),vec2(.25,.055),.01));c=mix(c,vec3(.85),pl);c=mix(c,vec3(.05),pl*step(.5,fract(p.x*17.))*step(abs(p.y-.5),.03)*step(ax,.2));diffuseColor.rgb=c;}`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(roughness,.8,pM),.05,gM);').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-pM;')};m.customProgramCacheKey=()=>'car';
 const b=new THREE.Mesh(geo(),m);b.castShadow=b.receiveShadow=true;g.add(b);const ty=new THREE.MeshStandardMaterial({color:0x161618,roughness:.9}),rm=new THREE.MeshStandardMaterial({color:0xa5a9ac,metalness:.8,roughness:.35});
 const fl=new THREE.Mesh(new THREE.BoxGeometry(1.2,.12,3.7),ty);fl.position.y=.3;g.add(fl);
 for(const s of[-1,1])for(const z of[1.24,-1.24]){const t=new THREE.Mesh(new THREE.TorusGeometry(.225,.075,12,32),ty);t.scale.z=1.25;t.position.set(s*.7,.3,z);t.rotation.y=Math.PI/2;t.castShadow=true;const d=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.1,24).rotateZ(Math.PI/2),rm);d.position.copy(t.position);g.add(t,d);for(let i=0;i<5;i++){const h=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.104,10).rotateZ(Math.PI/2),ty);h.position.set(s*.7,.3+Math.cos(i*1.257)*.12,z+Math.sin(i*1.257)*.12);g.add(h)}}
 for(const s of[-1,1]){const k=new THREE.Mesh(new THREE.SphereGeometry(.09,16,10),ty);k.scale.set(1,.75,.6);k.position.set(s*.86,1.0,.72);g.add(k)}
 return g}
