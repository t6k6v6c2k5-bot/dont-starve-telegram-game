// Микроавтобус ~5.9×2.0×2.6 м. Нос +z, правый борт = -x (сдвижная дверь справа, руль слева — как в жизни).
// Кузов — SDF (профиль сбоку × сечение × сужение носа), стёкла/фары/зазоры панелей — аналитические маски в шейдере.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mesh,ell,rbox,smin,smax,ss,mix,clamp,len} from './sdf.js';
import {loaf} from './props.js';
const r=.09,PR=[[-2.86,.46],[-2.86,1.3],[-2.78,2.36],[-2.62,2.49],[.95,2.49],[1.22,2.42],[2.02,1.42],[2.62,1.2],[2.8,1.02],[2.86,.8],[2.84,.46]];
const poly=(px,py)=>{let d=1e9,s=1;const n=PR.length;for(let i=0,j=n-1;i<n;j=i++){const a=PR[i],b=PR[j],ex=b[0]-a[0],ey=b[1]-a[1],wx=px-a[0],wy=py-a[1],h=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey)),bx=wx-ex*h,by=wy-ey*h;d=Math.min(d,bx*bx+by*by);
 const c1=py>=a[1],c2=py<b[1],c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s}return s*Math.sqrt(d)};
export const WB={f:1.92,r:-1.78,R:.355};
export const DOOR={z0:-.28,z1:1.0,y0:.52,y1:2.28};
const hw=(y,z)=>1.0-.15*ss(1.3,2.6,y)-.035*ss(.95,.4,y)-.2*Math.pow(ss(1.75,3.0,z),1.6)-.03*ss(-2.4,-2.95,z);
const hull=(x,y,z)=>{const ax=Math.abs(x),w=hw(y,z);
 let d=smax(poly(z,y)-r,(ax-w)*.97,.2);
 for(const wz of[WB.f,WB.r]){const wd=len(z-wz,y-.36);d=smin(d,smax(smax(wd-.49,-(wd-.41),.02),ax-w-.012,.02),.03);d=smax(d,-Math.max(wd-.43,.62-ax),.015)}
 return d};
const cav=(x,y,z)=>smax(rbox(x,y,z,0,1.45,-.84,1.2,.93,1.86,.03),Math.abs(x)-hw(y,z)+.075,.06);
const opn=(x,y,z,g)=>rbox(x,y,z,-1.0,(DOOR.y0+DOOR.y1)/2,(DOOR.z0+DOOR.z1)/2,.26,(DOOR.y1-DOOR.y0)/2-g,(DOOR.z1-DOOR.z0)/2-g,.07);
const NG=`float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.3)*.3+vn(p*5.1)*.2;}float rr(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`;
function paintMat(hl,uIn,dirt,col=[.80,.80,.785]){const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.3,clearcoat:.8,clearcoatRoughness:.08,envMapIntensity:1.0});
 m.onBeforeCompile=s=>{s.uniforms.hl=hl;s.uniforms.uIn=uIn;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vNl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vNl=normal;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vNl;uniform float hl,uIn;float gM,pM,eM,tM,iM;'+NG)
 .replace('#include <color_fragment>',`{vec3 p=vP,n=normalize(vNl);float ax=abs(p.x);vec2 s=p.zy;float side=step(.55,abs(n.x));float right=step(p.x,0.);
  float a=.004;gM=0.;pM=0.;eM=0.;tM=0.;iM=0.;
  vec3 c=vec3(${col.join(',')});
  // салон
  iM=step(ax,1.-.15*smoothstep(1.3,2.6,p.y)-.035*smoothstep(.95,.4,p.y)-.055)*step(.5,p.y)*step(p.y,2.42)*step(p.z,1.04)*step(-2.75,p.z);
  // стёкла бортов
  float w1=rr(s,vec2(1.58,1.8),vec2(.5,.31),.07);w1=max(w1,(s.x-(2.33-(s.y-1.42)*.8))*.78);
  float w2=rr(s,vec2(.36,1.8),vec2(.53,.31),.07),w3=rr(s,vec2(-.93,1.8),vec2(.55,.31),.07),w4=rr(s,vec2(-2.12,1.8),vec2(.52,.31),.07);
  float g=min(min(w1,w2),min(w3,w4));gM=max(gM,side*smoothstep(a,-a,g));float rub=side*smoothstep(a,-a,abs(g-.008)-.012);
  // лобовое
  float ws=max(max(p.y-2.36,1.5-p.y),ax-(.90-(p.y-1.42)*.14));float fw=step(.35,n.z)*step(1.0,p.z)*step(p.z,2.12);gM=max(gM,fw*smoothstep(a,-a,ws));rub=max(rub,fw*smoothstep(a,-a,abs(ws-.012)-.016));
  // задние стёкла
  float bk=step(n.z,-.6)*step(p.z,-2.6);float rw=rr(vec2(ax,p.y),vec2(.43,1.8),vec2(.36,.31),.06);gM=max(gM,bk*smoothstep(a,-a,rw));rub=max(rub,bk*smoothstep(a,-a,abs(rw-.008)-.012));
  // пластик: бампера, молдинг, решётка
  float low=smoothstep(.74+a,.74-a,p.y)*step(2.42,p.z)+smoothstep(.64+a,.64-a,p.y)*step(p.z,-2.7)+smoothstep(.52+a,.52-a,p.y);
  float mol=side*smoothstep(a,-a,abs(p.y-.93)-.045)*step(-2.75,p.z)*step(p.z,2.5);
  float ar=min(length(s-vec2(${WB.f},.36)),length(s-vec2(${WB.r},.36)));float arch=side*smoothstep(.492,.484,ar);
  pM=clamp(low+mol+arch,0.,1.);
  float fr=step(2.3,p.z)*step(.15,n.z);float gr=rr(vec2(ax,p.y),vec2(0.,.96),vec2(.5,.105),.04);float gri=fr*smoothstep(a,-a,gr);
  float slat=smoothstep(.35,.6,abs(fract((p.y-.855)/.052)-.5)*2.);
  // фары
  float hd=rr(vec2(ax,p.y+(ax-.7)*-.12),vec2(.715,.985),vec2(.185,.12),.05);float hM=step(2.2,p.z)*smoothstep(a,-a,hd);
  float bulb=min(length(vec2(ax-.66,p.y-.975))-.075,length(vec2(ax-.82,p.y-.995))-.05);
  // задние фонари
  float tl=step(n.z,-.45)*step(p.z,-2.6)*step(ax,.94)*step(.83,ax)*smoothstep(a,-a,rr(vec2(ax,p.y),vec2(.885,1.28),vec2(.05,.27),.03));tM=tl;
  // зазоры панелей
  float ln=1e3;ln=min(ln,abs(rr(s,vec2(.36,1.40),vec2(.64,.88),.08)));                                  // сдвижная дверь
  if(p.x>0.)ln=1e3;float seal=side*smoothstep(.019,.016,ln);
  float fd=rr(s,vec2(1.57,1.38),vec2(.52,.86),.08);fd=max(fd,(s.x-(2.42-(s.y-1.42)*.8))*.78);fd=max(fd,-(ar-.53));ln=min(ln,abs(fd));
  float gap=side*smoothstep(.0075,.0035,ln);
  gap=max(gap,step(.2,n.z)*step(2.0,p.z)*smoothstep(.007,.003,abs(p.y-(1.13+.0*ax)))*step(ax,.95)*step(p.y,1.3));
  gap=max(gap,step(.3,n.y)*step(2.05,p.z)*smoothstep(.007,.003,abs(ax-.8)));
  gap=max(gap,bk*smoothstep(.007,.003,ax));
  float rail=side*right*smoothstep(a,-a,abs(p.y-1.37)-.018)*step(p.z,-.3)*step(-2.55,p.z);
  float dn=fbm(s*vec2(2.,3.)+p.x*3.);float di=${dirt.toFixed(2)}*(smoothstep(1.25,.45,p.y+dn*.35)*.75+smoothstep(.75,.45,ar)*.35);
  c=mix(c,vec3(.36,.30,.23),clamp(di,0.,.8)*.6);
  c=mix(c,vec3(.045,.047,.05)+.02*dn,pM);c=mix(c,vec3(.012),gri*mix(1.,.6,slat));c=mix(c,vec3(.10),gri*slat);
  c=mix(c,vec3(.018),seal);c=mix(c,vec3(.02),max(gap,max(rail*.95,rub)));c=mix(c,vec3(.010,.014,.018),gM);
  vec3 lens=mix(vec3(.30,.32,.34),vec3(.75,.78,.8),smoothstep(.02,-.02,bulb));lens*=.75+.25*sin(p.x*220.);c=mix(c,lens,hM);c=mix(c,vec3(.02),step(2.2,p.z)*smoothstep(a,-a,abs(hd)-.006));
  c=mix(c,vec3(.42,.02,.015)*(.7+.3*step(.5,fract(p.y*30.))),tl);
  c=mix(c,vec3(.55,.42,.28)*(.75+.35*vn(vec2(p.z*3.,p.y*60.)))*uIn,iM);
  c=mix(c,vec3(.02),step(ax,.955)*step(ar,.47)*step(p.y,.9)*(1.-iM));
  eM=hM*(smoothstep(.03,-.03,bulb)*2.6+.2);if(iM>.5){gM=0.;pM=1.;eM=0.;tM=0.;}
  diffuseColor.rgb=c;}`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(roughness,.75,pM),.04,gM);')
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.93,.78)*eM*hl+vec3(1.,.03,.02)*tM*hl*.25;')
 .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>')
 .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-pM;')};
 m.customProgramCacheKey=()=>'van'+dirt+col.join();return m}
let G=null;const geos=()=>{if(G)return G;const lo=[-1.12,.3,-3.02],hi=[1.12,2.66,3.02],h=.019;
 const body=mesh((x,y,z)=>{const d=hull(x,y,z);if(d>.06)return d;return smax(smax(d,-cav(x,y,z),.012),-opn(x,y,z,0),.01)},lo,hi,h);
 const door=mesh((x,y,z)=>smax(smax(hull(x,y,z),-cav(x,y,z)-.0,.01),opn(x,y,z,.008),.02),[-1.12,.42,-.4],[-.7,2.4,1.12],.011);
 return G={body,door}};
const V2=(x,y)=>new THREE.Vector2(x,y);
function wheel(){const g=new THREE.Group(),R=WB.R;const tyre=new THREE.Mesh(new THREE.LatheGeometry([V2(.20,-.1),V2(.30,-.115),V2(.335,-.105),V2(R,-.08),V2(R,-.03),V2(R-.009,-.028),V2(R-.009,-.018),V2(R,-.016),V2(R,.016),V2(R-.009,.018),V2(R-.009,.028),V2(R,.03),V2(R,.08),V2(.335,.105),V2(.30,.115),V2(.20,.1)],48),new THREE.MeshStandardMaterial({color:0x17171a,roughness:.85}));
 g.add(tyre);const sh=new THREE.Shape();sh.absarc(0,0,.205,0,7);for(let i=0;i<10;i++){const a=i/10*Math.PI*2,p=new THREE.Path();p.absellipse(Math.cos(a)*.145,Math.sin(a)*.145,.027,.021,0,7,false,a);sh.holes.push(p)}
 const st=new THREE.MeshStandardMaterial({color:0x9da1a5,metalness:.85,roughness:.38});const e=new THREE.ExtrudeGeometry(sh,{depth:.02,bevelSize:.006,bevelThickness:.006,bevelSegments:2,curveSegments:32});e.rotateX(-Math.PI/2);
 const d=new THREE.Mesh(e,st);d.position.y=.055;g.add(d);const back=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.02,32),new THREE.MeshStandardMaterial({color:0x0a0a0a,roughness:1}));back.position.y=.03;g.add(back);
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(.055,.065,.05,24),st);hub.position.y=.095;g.add(hub);for(let i=0;i<5;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.02,6),st);b.position.set(Math.cos(i*1.2566)*.085,.085,Math.sin(i*1.2566)*.085);g.add(b)}
 g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});return g} // ось колеса = y, наружу +y
const canvasTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
export function van({plate=null,bread=false,dirt=.5,col}={}){const g=new THREE.Group(),B=new THREE.Group();g.add(B);g.body=B;const hl={value:0};g.hl=hl;const uIn={value:.015},pm=paintMat(hl,uIn,dirt,col);const inside=[];g.setInside=k=>{uIn.value=mix(.015,1,k);inside.forEach(o=>{o.visible=k>.02})};const geo=geos();
 const add=(ge,m,x=0,y=0,z=0,p=B)=>{const o=new THREE.Mesh(ge,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
 add(geo.body,pm);const door=add(geo.door,pm);g.door=door;
 const blk=new THREE.MeshStandardMaterial({color:0x141517,roughness:.55}),glass=new THREE.MeshPhysicalMaterial({color:0x223038,roughness:.05,metalness:.6});
 // днище, чтобы под бусом не было дыр
 add(new THREE.BoxGeometry(1.5,.16,5.3),blk,0,.4,0);
 // ручки
 const hd=new RoundedBoxGeometry(.035,.04,.2,2,.014);add(hd,blk,-1.012,1.32,.82,door);add(hd,blk,-1.0,1.32,1.22);add(hd,blk,1.0,1.32,1.22);
 // зеркала
 for(const s of[-1,1]){const a=add(new RoundedBoxGeometry(.2,.05,.07,2,.02),blk,s*1.03,1.56,1.98);const m=add(new RoundedBoxGeometry(.2,.32,.12,3,.045),blk,s*1.2,1.68,1.98);const gl=add(new THREE.PlaneGeometry(.16,.26),glass,s*1.2,1.68,1.915);gl.rotation.y=Math.PI}
 // дворники
 for(const x of[-.05,.55]){const w=add(new RoundedBoxGeometry(.56,.016,.016,1,.006),blk,x-.05,1.535,2.045);w.rotation.z=.06}
 // бампер: противотуманки, номер
 for(const s of[-1,1])add(new THREE.CylinderGeometry(.05,.05,.02,20),new THREE.MeshStandardMaterial({color:0xb8bcc0,roughness:.15,metalness:.3}),s*.62,.6,2.9).rotation.x=Math.PI/2;
 if(plate){const pt=canvasTex(520,112,(c,w,h)=>{c.fillStyle='#f4f4f0';c.fillRect(0,0,w,h);c.strokeStyle='#111';c.lineWidth=6;c.strokeRect(5,5,w-10,h-10);c.fillStyle='#1450b4';c.fillRect(8,8,44,h/2-8);c.fillStyle='#f5d000';c.fillRect(8,h/2,44,h/2-8);c.fillStyle='#fff';c.font='bold 22px Inter';c.textAlign='center';c.fillStyle='#111';c.font='bold 82px "Inter"';c.fillText(plate,w/2+24,h/2+30)});
  const pl=new THREE.MeshStandardMaterial({map:pt,roughness:.4});add(new THREE.BoxGeometry(.52,.112,.012),[blk,blk,blk,blk,pl,blk],0,.6,2.955);const b=add(new THREE.BoxGeometry(.52,.112,.012),[blk,blk,blk,blk,pl,blk],0,.8,-2.965);b.rotation.y=Math.PI}
 // колёса
 g.wheels=[];for(const s of[-1,1])for(const z of[WB.f,WB.r]){const st=new THREE.Group();st.position.set(s*.83,WB.R,z);const w=wheel();w.rotation.z=-s*Math.PI/2;const spin=new THREE.Group();spin.add(w);st.add(spin);g.add(st);g.wheels.push({st,spin,front:z>0})}
 // салон с хлебом
 const lamp=new THREE.PointLight(0xffb765,0,4.5,1.6);lamp.position.set(-.35,2.15,.3);B.add(lamp);g.lamp=lamp;
 if(bread){const wood=new THREE.MeshStandardMaterial({color:0x9b7a50,roughness:.8}),met=new THREE.MeshStandardMaterial({color:0x8f9498,metalness:.7,roughness:.4});
  for(let l=0;l<5;l++){const y=.66+l*.33;for(let k=0;k<3;k++){const s=add(new RoundedBoxGeometry(.5,.02,.045,1,.006),wood,.52,y,0);s.rotation.y=0;s.scale.z=1;s.geometry=new RoundedBoxGeometry(.14,.02,2.5,1,.006);s.position.set(.36+k*.17,y,-.3)}
   add(new RoundedBoxGeometry(.02,.07,2.5,1,.006),wood,.27,y+.035,-.3);
   for(let i=0;i<14;i++){const lf=loaf(l%2,i*7+l*31);lf.position.set(.52,y+.065,-1.44+i*.175);lf.rotation.y=(l%2?Math.PI/2:0)+Math.sin(i*5.1+l)*.09;lf.scale.multiplyScalar(l%2?.98:1.04);B.add(lf)}}
  const i0=B.children.indexOf(lamp)+1;
  for(const z of[-1.5,.93])add(new THREE.BoxGeometry(.03,1.75,.03),met,.28,1.4,z);B.children.slice(i0).forEach(o=>inside.push(o))}
 // табличка над дверным проёмом, видна только когда дверь открыта
 if(bread){const t=canvasTex(1024,300,(c,w,h)=>{c.fillStyle='#23302a';c.fillRect(0,0,w,h);for(let i=0;i<900;i++){c.fillStyle='rgba(230,235,225,.05)';c.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*40,1)}c.fillStyle='#f4efe0';c.textAlign='center';c.font='800 118px Inter';c.fillText('СВІЖИЙ ХЛІБ',w/2,140);c.fillStyle='#ffd257';c.font='700 88px Inter';c.fillText('батон — 28 грн',w/2,248)});
  const fr=new THREE.MeshStandardMaterial({color:0x8a5f36,roughness:.7}),sg=new THREE.Group();sg.position.set(.10,2.27,.36);B.add(sg);g.sign=sg;inside.push(sg);const b=add(new THREE.BoxGeometry(.03,.32,1.02),fr,0,-.2,0,sg);const f=add(new THREE.PlaneGeometry(.98,.285),new THREE.MeshStandardMaterial({map:t,color:0x8c8c8c,roughness:.9}),-.0165,-.2,0,sg);f.rotation.y=-Math.PI/2;for(const s of[-1,1])add(new THREE.CylinderGeometry(.004,.004,.08,6),blk,0,-.02,s*.4,sg)}
 // нормальная кинематика двери: 0..1 → сначала наружу, потом назад по рельсу
 g.setDoor=k=>{const o=ss(0,.12,k),b=clamp((k-.06)/.94);door.position.set(-.085*o,0,-1.24*b)};
 // тень-контакт под кузовом
 const ao=new THREE.Mesh(new THREE.PlaneGeometry(2.7,6.6),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,map:canvasTex(128,256,(c,w,h)=>{const im=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=Math.max(Math.abs(x/w-.5)*2.7-.72,0),dy=Math.max(Math.abs(y/h-.5)*6.6-2.65,0);im.data[(y*w+x)*4+3]=200*Math.pow(1-clamp(len(dx,dy)/.6),2)}c.putImageData(im,0,0)})}));ao.rotation.x=-Math.PI/2;ao.position.y=.014;ao.renderOrder=1;g.add(ao);
 return g}
