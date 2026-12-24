// Двор: панельная 9-этажка с аркой, дорога, тротуар, живая изгородь, площадка, деревья, машины. Метры. x — вдоль дома, z — от дома.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries as mergeG} from 'three/addons/utils/BufferGeometryUtils.js';
import {mesh,ell,rbox,smin,smax,ss,mix,clamp,len} from './sdf.js';
import {car} from './car.js';
export const L={faceZ:-26,arch:-13,archW:4.8,curbZ:-2,walkY:.12,hedge:{x0:-7.5,x1:11.5,h:1.2,d:.55}};
let seed=77;export const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI;
export const cv=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep)}return t};
const speck=(g,w,h,n,a,s0,s1)=>{for(let i=0;i<n;i++){const v=rnd();g.fillStyle=v>.5?`rgba(255,250,240,${a*rnd()})`:`rgba(0,0,0,${a*rnd()})`;const s=s0+rnd()*(s1-s0);g.fillRect(rnd()*w,rnd()*h,s,s)}};
const mergeGeometries=l=>mergeG(l.map(g=>g.index?g.toNonIndexed():g));
const std=(o)=>new THREE.MeshStandardMaterial(o);
// крупные пятна/подтёки в мировых координатах, чтобы ничего не выглядело «пластиком»
export function weather(m,amp=.25,sc=.35,warm=0){m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wPp;').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nwPp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;\n#else\nwPp=(modelMatrix*vec4(position,1.)).xyz;\n#endif');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 wPp;float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wf(vec3 p){return wn(p)*.5+wn(p*2.1)*.27+wn(p*4.3)*.15+wn(p*9.1)*.08;}`).replace('#include <color_fragment>',`#include <color_fragment>
 {float q=wf(wPp*vec3(${sc.toFixed(3)}));float st=wn(vec3(wPp.x*3.1,wPp.y*.22,wPp.z*3.1));diffuseColor.rgb*=1.+${amp.toFixed(3)}*(q-.5)*2.-${(amp*.35).toFixed(3)}*smoothstep(.55,.9,st);diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,1.,.92),q*${warm.toFixed(2)});}`)};
 m.customProgramCacheKey=()=>'w'+amp+'_'+sc+'_'+warm;return m}
const box=(w,h,d,x=0,y=0,z=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g};

export function world(scene){const W={uT:{value:0},uS:{value:[...Array(8)].map(()=>new THREE.Vector3(0,0,2))}};
 const add=(g,m,x=0,y=0,z=0,p=scene)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
 const inst=(g,m,list,cols,p=scene)=>{const im=new THREE.InstancedMesh(g,m,list.length);list.forEach((M,i)=>{im.setMatrixAt(i,M);if(cols)im.setColorAt(i,cols[i])});im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();p.add(im);return im};
 // большие массивы режем на куски по x — чтобы камера отсекала невидимое
 const chunk=(g,m,list,cols,st)=>{const b={};list.forEach((M,i)=>{const k=Math.floor(M.elements[12]/st)+'_'+(M.elements[14]>0?1:0);(b[k]||(b[k]=[[],[]]));b[k][0].push(M);b[k][1].push(cols[i])});return Object.values(b).map(([l,c])=>inst(g,m,l,c))};
 const T=(x,y,z,ry=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),typeof s==='number'?V(s,s,s):s);
 /* ---- текстуры ---- */
 const panelT=cv(512,512,(g,w,h)=>{g.fillStyle='#b3ab9b';g.fillRect(0,0,w,h);speck(g,w,h,42000,.16,1,3);g.fillStyle='rgba(70,62,52,.85)';g.fillRect(0,0,w,5);g.fillRect(0,0,5,h);g.fillStyle='rgba(255,250,235,.25)';g.fillRect(5,5,w,2);for(let i=0;i<14;i++){g.fillStyle='rgba(60,52,44,.05)';g.fillRect(rnd()*w,0,4+rnd()*20,h*(.3+rnd()*.7))}},[1/3.1,1/3]);
 const asph=cv(1024,1024,(g,w,h)=>{g.fillStyle='#5b5a59';g.fillRect(0,0,w,h);speck(g,w,h,170000,.3,1,3.2);for(let i=0;i<9;i++){g.fillStyle=`rgba(30,30,32,${.12+rnd()*.16})`;g.fillRect(rnd()*w,rnd()*h,60+rnd()*200,40+rnd()*130)}
  for(let i=0;i<16;i++){g.strokeStyle='rgba(18,17,16,.75)';g.lineWidth=1+rnd()*1.6;let x=rnd()*w,y=rnd()*h,a=rnd()*7;g.beginPath();g.moveTo(x,y);for(let k=0;k<26;k++){a+=(rnd()-.5)*1.1;x+=Math.cos(a)*13;y+=Math.sin(a)*13;g.lineTo(x,y)}g.stroke()}},[1/7,1/7]);
 const tileT=cv(1024,1024,(g,w,h)=>{g.fillStyle='#5c564e';g.fillRect(0,0,w,h);const n=8,s=w/n;for(let y=0;y<n*2;y++)for(let x=-1;x<n;x++){const v=150+rnd()*34|0,r=rnd()<.16;g.fillStyle=r?`rgb(${v},${v*.72|0},${v*.62|0})`:`rgb(${v},${v*.965|0},${v*.9|0})`;const ox=(y%2)*s/2;g.beginPath();g.roundRect(x*s+ox+3,y*s/2+3,s-5,s/2-5,5);g.fill()}speck(g,w,h,60000,.15,1,3)},[1/1.6,1/1.6]);
 const grassT=cv(1024,1024,(g,w,h)=>{g.fillStyle='#4d5a2b';g.fillRect(0,0,w,h);for(let i=0;i<42000;i++){const k=rnd();g.strokeStyle=`rgba(${70+k*75|0},${88+k*70|0},${34+k*30|0},.55)`;const x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*8,y-4-rnd()*11);g.stroke()}for(let i=0;i<26;i++){g.fillStyle='rgba(105,84,55,.16)';g.beginPath();g.ellipse(rnd()*w,rnd()*h,20+rnd()*70,14+rnd()*40,rnd()*3,0,7);g.fill()}},[1/3,1/3]);
 const leafC=(n,rw,rh)=>cv(256,256,(g,w,h)=>{for(let i=0;i<n;i++){g.save();g.translate(rw+rnd()*(w-2*rw),rw+rnd()*(h-2*rw));g.rotate(rnd()*6.28);const c=.72+rnd()*.28;g.fillStyle=`rgb(${205*c|0},${225*c|0},${170*c|0})`;g.beginPath();g.moveTo(-rw,0);g.bezierCurveTo(-rw*.4,-rh*1.3,rw*.5,-rh*1.2,rw,0);g.bezierCurveTo(rw*.5,rh*1.2,-rw*.4,rh*1.3,-rw,0);g.fill();g.strokeStyle='rgba(235,245,205,.55)';g.lineWidth=rh*.12;g.beginPath();g.moveTo(-rw,0);g.lineTo(rw*.95,0);g.stroke();g.restore()}});
 const clusterT=leafC(17,28,12),leafT=leafC(1,120,62);
 const leafMat=(map)=>{const m=std({map,alphaTest:.5,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.62});m.onBeforeCompile=s=>{s.uniforms.uT=W.uT;s.uniforms.uS=W.uS;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;uniform vec3 uS[8];').replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;
 vec3 iq=instanceMatrix[3].xyz;mvPosition.xyz+=.012*sin(uT*vec3(1.7,2.1,1.9)+iq*vec3(2.,1.3,1.7)+iq.zxy)*smoothstep(.2,2.,iq.y+.6);if(iq.y<1.6&&abs(iq.z)<.8){for(int i=0;i<8;i++){float k=uS[i].y*exp(-pow((iq.x-uS[i].x)*uS[i].z,2.));mvPosition.xyz+=k*vec3(sin(uT*17.+iq.y*2.5+iq.x*2.),.5*sin(uT*14.+iq.x*3.),sin(uT*15.+iq.x*2.6));}}\n#endif\n mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.17,.05);')};return m}; // просвет листа
 W.clusterM=leafMat(clusterT);W.leafM=leafMat(leafT);
 /* ---- земля ---- */
 const asM=weather(std({map:asph,roughness:.93}),.3,.5);const uvW=(g)=>{const p=g.attributes.position,u=g.attributes.uv,n=g.attributes.normal;g.computeVertexNormals();for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));u.setXY(i,ny>.5?p.getX(i):nx>.5?p.getZ(i):p.getX(i),ny>.5?p.getZ(i):p.getY(i))}return g};
 const gp=new THREE.PlaneGeometry(400,400);gp.rotateX(-PI/2);add(uvW(gp),asM).castShadow=false;
 const tileM=weather(std({map:tileT,roughness:.88}),.22,.6),grassM=weather(std({map:grassT,roughness:1}),.4,.5,.6),curbM=weather(std({color:0xb9b4a8,roughness:.9}),.3,1.4);
 const slab=(x0,x1,z0,z1,m,y=L.walkY)=>add(uvW(box(x1-x0,y,z1-z0,(x0+x1)/2,y/2,(z0+z1)/2)),m);
 const curbL=[],curbG=new RoundedBoxGeometry(.985,.2,.15,2,.025);const curb=(x0,x1,z,ax='x')=>{for(let a=x0+.5;a<x1;a++)curbL.push(ax==='x'?T(a,.055,z):T(z,.055,a,PI/2))};
 slab(-60,60,L.curbZ,-.62,tileM);slab(-60,60,-.62,3.6,grassM,.125);slab(-60,60,3.6,5.4,tileM,.12);slab(-60,60,5.4,60,grassM,.125);
 curb(-45,45,L.curbZ-.075);
 // северная сторона: газон у дома, отмостка-тротуар вдоль дома
 slab(-9.5,60,-22.6,-8.2,grassM);slab(-60,-16.5,-22.6,-8.2,grassM);slab(-10.4,60,-26,-24.2,tileM);slab(-60,-15.6,-26,-24.2,tileM);
 curb(-9.5,45,-8.2);curb(-45,-16.5,-8.2);curb(-22.6,-8.2,-9.5,'z');curb(-22.6,-8.2,-16.5,'z');
 inst(curbG,curbM,curbL);
 // люк, решётка ливнёвки
 {const m=add(new THREE.CylinderGeometry(.34,.34,.02,32),std({color:0x3a3836,metalness:.6,roughness:.6}),-4,.006,-5.6);const l=[];for(let i=0;i<24;i++)l.push(T(-4+Math.cos(i*2.4)*Math.sqrt(i/24)*.28,.018,-5.6+Math.sin(i*2.4)*Math.sqrt(i/24)*.28));inst(new THREE.CylinderGeometry(.018,.02,.012,8),m.material,l)}
 /* ---- панельный дом (фасад смотрит в +z) ---- */
 const wallM=weather(std({map:panelT,roughness:.95}),.24,.22,.5),conc=weather(std({color:0x9a9488,roughness:.95}),.35,.8);
 const frameG=(w,h)=>{const t=.07,d=.07;return mergeGeometries([box(w,t,d,0,h/2-t/2),box(w,t,d,0,-h/2+t/2),box(t,h,d,-w/2+t/2),box(t,h,d,w/2-t/2),box(t*.9,h,d*.9,w*.08),box(w*.42,t*.7,d*.8,-w*.21+.02,h*.2),box(w+.16,.035,.17,0,-h/2-.02,.05)])};
 const winT=[0,1,2,3,4].map(k=>cv(256,256,(g,w,h)=>{const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,k==4?'#ffd9a0':'#33393d');r.addColorStop(1,k==4?'#e0a050':'#1c2023');g.fillStyle=r;g.fillRect(0,0,w,h);
  if(k===1||k===4){for(let i=0;i<w;i+=7){g.fillStyle=`rgba(236,230,214,${.28+.25*Math.sin(i*.31)**2})`;g.fillRect(i,0,7,h)}}
  if(k===2){for(const x0 of[0,w*.68])for(let i=0;i<w*.32;i+=6){const c=Math.sin(i*.5)*18;g.fillStyle=`rgb(${150+c|0},${84+c|0},${70+c|0})`;g.fillRect(x0+i,0,6,h)}}
  if(k===3){g.fillStyle='rgba(225,222,210,.8)';g.fillRect(0,0,w,h*.42);g.fillStyle='#6d4a34';g.fillRect(w*.6,h*.8,w*.16,h*.2);for(let i=0;i<30;i++){g.fillStyle=`rgb(${40+rnd()*30|0},${80+rnd()*50|0},40)`;g.beginPath();g.ellipse(w*.68+(rnd()-.5)*70,h*.68+(rnd()-.5)*60,16,6,rnd()*3,0,7);g.fill()}}}));
 const winM=winT.map((t,k)=>new THREE.MeshPhysicalMaterial({map:t,roughness:.12,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.3,emissiveMap:t,emissive:k===4?new THREE.Color(.5,.4,.25):new THREE.Color(0,0,0)}));
 const F=9,FH=3,BW=3.1;
 function house(x0,nb,floors,o={}){const g=new THREE.Group();scene.add(g);const w=nb*BW,h=floors*FH+.9,x1=x0+w;
  const sh=new THREE.Shape([new THREE.Vector2(x0,0),new THREE.Vector2(x1,0),new THREE.Vector2(x1,h),new THREE.Vector2(x0,h)]);const aw=L.archW/2,ah=3.0;
  if(o.arch!=null){const p=new THREE.Path();p.moveTo(o.arch-aw,0);p.lineTo(o.arch+aw,0);p.lineTo(o.arch+aw,ah);p.absellipse(o.arch,ah,aw,1.7,0,PI,false);p.lineTo(o.arch-aw,0);sh.holes.push(p)}
  add(new THREE.ShapeGeometry(sh,24),wallM,0,0,0,g);
  const D=12;const bm=(xa,xb,ya,yb)=>add(uvW(box(xb-xa,yb-ya,D-.02,(xa+xb)/2,(ya+yb)/2,-D/2-.01)),wallM,0,0,0,g);
  if(o.arch!=null){bm(x0,o.arch-aw,0,h);bm(o.arch+aw,x1,0,h);bm(o.arch-aw,o.arch+aw,ah+1.72,h);
   const vs=new THREE.CylinderGeometry(1,1,D,28,1,true,-PI/2,PI);vs.rotateX(PI/2);vs.scale(aw,1.7,1);vs.rotateZ(0);const v=add(vs,weather(std({color:0x8d8374,roughness:.95,side:THREE.DoubleSide}),.4,.7),o.arch,ah,-D/2,g);
   if(true){const p=vs.attributes.position;let my=9;for(let i=0;i<p.count;i++)my=Math.min(my,p.getY(i));if(my<-.5){v.rotation.z=PI/2*0;v.scale.y=-1}}
   const rim=[];for(let i=0;i<=22;i++){const a=i/22*PI;rim.push(new THREE.Matrix4().compose(V(o.arch+Math.cos(a)*(aw+.12),ah+Math.sin(a)*(1.7+.12),.03),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,a)),V(1,1,1)))}for(const s of[-1,1])for(let i=0;i<8;i++)rim.push(T(o.arch+s*(aw+.12),.19+i*.375,.03));inst(new RoundedBoxGeometry(.24,.36,.12,1,.02),conc,rim,null,g)}
  else bm(x0,x1,0,h);
  add(box(w+.3,.25,.5,(x0+x1)/2,h,.0),conc,0,0,0,g);add(uvW(box(w+.02,.75,.08,(x0+x1)/2,.37,.03)),weather(std({color:0x6e675e,roughness:.95}),.4,1),0,0,0,g).visible=o.arch==null;
  if(o.arch!=null){const pl=weather(std({color:0x6e675e,roughness:.95}),.4,1);add(box(o.arch-aw-.26-x0,.75,.08,(x0+o.arch-aw-.26)/2,.37,.03),pl,0,0,0,g);add(box(x1-o.arch-aw-.26,.75,.08,(x1+o.arch+aw+.26)/2,.37,.03),pl,0,0,0,g)}
  const ww=1.55,wh=1.45,WN=[[],[],[],[],[]],FR=[],FC=[],BS=[],BR=[],BC=[],BG=[],BF=[],AC=[],DI=[],LA=[],LC=[],SH=[];const pal=[0x8a9a7a,0x9c8f78,0x7c93a6,0xb09a6a,0xa8776a,0xcfc8b6];
  const ents=o.ents||[];
  for(let f=0;f<floors;f++)for(let b=0;b<nb;b++){const x=x0+(b+.5)*BW,y=f*FH+1.85;if(o.arch!=null&&Math.abs(x-o.arch)<aw+1.0&&f<2)continue;const en=ents.some(e=>Math.abs(e-x)<BW/2);if(en&&f===0)continue;
   const col=en?0:(b*7+3)%5;const isB=!en&&(col===1||col===3)&&f>0;const lit=rnd()<.05;const k=lit?4:rnd()*4|0;
   if(!isB||rnd()<2){WN[k].push(T(x,y,.02));FR.push(T(x,y,.035));FC.push(new THREE.Color(rnd()<.68?0xe9e7e0:rnd()<.6?0x7a5236:0xa9b0b4))}
   if(isB){BS.push(T(x,f*FH+.42,.55));const cc=new THREE.Color(pal[(rnd()*pal.length)|0]);BR.push(T(x,f*FH+.95,1.05));BC.push(cc);SH.push(T(x-1.38,f*FH+.95,.55,PI/2,V(.4,1,1)),T(x+1.38,f*FH+.95,.55,PI/2,V(.4,1,1)));
    if(rnd()<.45){BF.push(T(x,f*FH+2.2,1.04));BG.push(T(x,f*FH+2.2,1.0))}else for(let j=0;j<4;j++)if(rnd()<.6){LA.push(T(x-.95+j*.6+rnd()*.1,f*FH+1.75-rnd()*.1,1.13,0,V(.8+rnd()*.4,.8+rnd()*.5,1)));LC.push(new THREE.Color([0xd8d4c8,0xa84a40,0x4a6fa5,0xd0b060,0x7a9a6a,0xe8e8e8,0x3a3f4a][rnd()*7|0]))}}
   else if(f>0&&!en&&rnd()<.14)AC.push(T(x+1.12,y-.35,.2));else if(!en&&rnd()<.06)DI.push(T(x+1.1,y+.2,.3,rnd()-.5))}
  WN.forEach((l,i)=>l.length&&inst(new THREE.PlaneGeometry(ww,wh),winM[i],l,null,g));inst(frameG(ww,wh),std({color:0xffffff,roughness:.6}),FR,FC,g);
  if(BS.length){inst(box(2.8,.14,1.1),conc,BS,null,g);const rt=cv(256,128,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);for(let i=0;i<w;i+=16){const q=c.createLinearGradient(i,0,i+16,0);q.addColorStop(0,'#bbb');q.addColorStop(.5,'#fff');q.addColorStop(1,'#999');c.fillStyle=q;c.fillRect(i,0,16,h)}c.fillStyle='rgba(60,50,40,.35)';for(let i=0;i<14;i++)c.fillRect(rnd()*w,h*.5+rnd()*h*.3,3,h)});
   const rg=mergeGeometries([box(2.8,.92,.05),box(2.84,.06,.09,0,.49)]);inst(rg,weather(std({map:rt,roughness:.75}),.25,.9),BR,BC,g);inst(rg,std({map:rt,color:0x9a958a,roughness:.8}),SH,null,g);
   if(BG.length){inst(box(2.76,1.5,.02),winM[1],BG,null,g);inst(mergeGeometries([0,1,2,3,4].map(i=>box(.06,1.6,.07,-1.36+i*.68)).concat([box(2.8,.07,.07,0,.78),box(2.8,.07,.07,0,-.75)])),std({color:0xe4e2da,roughness:.6}),BF,null,g)}
   if(LA.length)inst(new THREE.PlaneGeometry(.45,.6,3,3),std({side:THREE.DoubleSide,roughness:.95}),LA,LC,g)}
  if(AC.length){inst(mergeGeometries([new RoundedBoxGeometry(.78,.55,.3,2,.03),new THREE.CylinderGeometry(.2,.2,.32,24).rotateX(PI/2).translate(-.12,0,.005)]),std({color:0xd9d8d2,roughness:.6}),AC,null,g)}
  if(DI.length)inst(new THREE.SphereGeometry(.42,20,8,0,7,0,.75).rotateX(PI/2).translate(0,0,-.25),std({color:0xcfcfca,roughness:.5,side:THREE.DoubleSide}),DI,null,g);
  // газовая труба
  for(const [a,b] of o.arch!=null?[[x0,o.arch-aw-.5],[o.arch+aw+.5,x1]]:[[x0,x1]]){const p=add(new THREE.CylinderGeometry(.035,.035,b-a,10).rotateZ(PI/2),std({color:0xd9a92a,roughness:.6}),(a+b)/2,3.12,.12,g)}
  // подъезды
  ents.forEach((x,i)=>{const dm=weather(std({color:0x4f3a2c,roughness:.6,metalness:.3}),.25,2);add(new RoundedBoxGeometry(1.15,2.15,.08,2,.015),dm,x,1.32,.06,g);add(new RoundedBoxGeometry(1.4,2.35,.06,2,.02),conc,x,1.36,.02,g);add(new RoundedBoxGeometry(.14,.24,.04,1,.01),std({color:0x9da2a6,metalness:.8,roughness:.35}),x+.85,1.6,.05,g);
   add(new THREE.CylinderGeometry(.015,.015,.3,8),std({color:0xb8bcc0,metalness:.9,roughness:.3}),x+.42,1.3,.14,g);add(new RoundedBoxGeometry(3.2,.18,1.9,2,.03),conc,x,2.95,.95,g);for(const s of[-1,1])add(new THREE.CylinderGeometry(.05,.05,2.8,12),std({color:0x5a5f55,roughness:.7}),x+s*1.4,1.5,1.7,g);
   for(let k=0;k<2;k++)add(new THREE.BoxGeometry(2.4-.0*k,.12,1.5-k*.35),conc,x,.18-k*.0+k*.06,.75-k*.17,g)
   add(new THREE.PlaneGeometry(.6,.3),std({map:cv(256,128,(c,w,h)=>{c.fillStyle='#24508f';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='bold 54px Inter';c.textAlign='center';c.fillText('під’їзд '+(i+1),w/2,82)}),roughness:.4}),x-1.05,2.35,.03,g)});
  return g}
 house(-13-1.55-BW*9,25,F,{arch:L.arch,ents:[-13+BW*3,-13+BW*7,-13+BW*11]}).position.z=L.faceZ;
 {const b=house(-34,22,9,{ents:[-34+BW*4.5,-34+BW*10.5]});b.position.z=46;b.rotation.y=PI;const c=house(-20,14,5,{ents:[-20+BW*5.5]});c.position.set(44,0,6);c.rotation.y=-PI/2;const d=house(-30,20,9);d.position.set(-14,0,-74)}
 // тротуарчик к подъездам
 for(const x of[-13+BW*3,-13+BW*7,-13+BW*11])slab(x-1.1,x+1.1,-24.2,-8.2,tileM,.128);
 /* ---- деревья ---- */
 const barkT=cv(128,256,(g,w,h)=>{g.fillStyle='#7a6652';g.fillRect(0,0,w,h);for(let i=0;i<420;i++){g.strokeStyle=`rgba(${rnd()<.5?'35,26,18':'165,145,120'},.35)`;g.lineWidth=1+rnd()*2.5;const x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*8,y+12+rnd()*36);g.stroke()}},[2,3]);
 const birchT=cv(128,256,(g,w,h)=>{g.fillStyle='#ddd8cc';g.fillRect(0,0,w,h);for(let i=0;i<70;i++){g.fillStyle=`rgba(35,30,26,${.4+rnd()*.5})`;g.fillRect(rnd()*w,rnd()*h,6+rnd()*26,1.5+rnd()*4)}},[2,3]);
 const barkM=std({map:barkT,roughness:.95}),birchM=std({map:birchT,roughness:.85});
 const limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),9,1,true);g.translate(0,d.length()/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()));g.translate(a.x,a.y,a.z);return g};
 const cardG=new THREE.PlaneGeometry(1,1);
 function tree(x,z,h,r,hue,birch){const gs=[],tips=[];const lean=V((rnd()-.5)*.5,h*.5,(rnd()-.5)*.5),top=V(lean.x*1.6,h*.86,lean.z*1.6);gs.push(limb(V(),lean,h*.024+.06,h*.017+.03),limb(lean,top,h*.017+.03,.03));
  for(let i=0;i<13;i++){const k=.3+.62*i/13,b=k<.58?lean.clone().multiplyScalar(k/.58):lean.clone().lerp(top,(k-.58)/.42);const a=i*2.4+rnd(),l=r*(1.05-.55*Math.abs(k-.55)*1.6)*(.8+rnd()*.35);const e=b.clone().add(V(Math.cos(a)*l,l*.55,Math.sin(a)*l));gs.push(limb(b,e,.05,.018));tips.push(e,b.clone().lerp(e,.6));
   for(let j=0;j<2;j++){const m=b.clone().lerp(e,.5+j*.25),a2=a+(j?1:-1)*.9,e2=m.clone().add(V(Math.cos(a2)*l*.45,l*.25,Math.sin(a2)*l*.45));gs.push(limb(m,e2,.025,.01));tips.push(e2)}}tips.push(top);
  const t=add(mergeGeometries(gs),birch?birchM:barkM,x,.1,z);const Ls=[],C=[];const q=new THREE.Quaternion(),e=new THREE.Euler();
  tips.forEach(p=>{const cr=r*.4;for(let i=0;i<62;i++){let o;do o=V(rnd()*2-1,rnd()*2-1,rnd()*2-1);while(o.length()>1);const pp=p.clone().add(o.multiply(V(cr,cr*.75,cr)));q.setFromEuler(e.set(rnd()*6,rnd()*6,rnd()*6));const s=.5+rnd()*.32;Ls.push(new THREE.Matrix4().compose(pp.add(V(x,.1,z)),q,V(s,s,s)));C.push(new THREE.Color().setHSL(hue+(rnd()-.5)*.05,.5+rnd()*.2,(.2+rnd()*.13)*(.75+.35*clamp(o.y+.5))))}});
  inst(cardG,W.clusterM,Ls,C);return t}
 tree(-5.5,-13.5,11,2.6,.19,1);tree(1.5,-17,13,3.1,.24);tree(9.5,-13,10,2.5,.14,1);tree(17,-16,13,3.2,.25);tree(-21,-13,12,3,.22);tree(-28,-15,11,2.8,.13);
 tree(-9,8.5,11,2.8,.23);tree(-3,14.5,12,3,.13,1);tree(6.5,9.5,10.5,2.7,.25);tree(14,7.5,12,3,.18);tree(-17,5,12,3.1,.24);tree(-26,9,13,3.2,.21);tree(-33,2,11,2.9,.13,1);for(let i=0;i<7;i++)tree(-55-rnd()*5,-18+i*6.5,10+rnd()*4,3.4,.2+rnd()*.05);tree(23,12,12,3,.24);tree(1,24,13,3.3,.25);tree(-14,24,12,3,.2);tree(14,26,12,3.1,.22);tree(30,-3+5,11,2.8,.24);
 /* ---- живая изгородь ---- */
 const H=L.hedge;{const n=(x,y,z)=>Math.sin(x*2.3+z*3)*.03+Math.sin(x*5.1+y*4)*.02+Math.sin(x*11+y*7+z*5)*.012;W.hedgeTop=x=>.12+H.h+Math.sin(x*2.3)*.03+Math.sin(x*5.1+4)*.02;
  add(new RoundedBoxGeometry(H.x1-H.x0-.1,H.h-.12,H.d*2-.2,3,.15),std({color:0x141c0c,roughness:1}),(H.x0+H.x1)/2,.12+(H.h-.12)/2,0);
  const Ls=[],C=[],l2=[],c2=[],q=new THREE.Quaternion(),e=new THREE.Euler();const pt=()=>{const f=rnd()*3.45,x=H.x0+rnd()*(H.x1-H.x0);let p;if(f<1.2)p=V(x,rnd()*H.h,H.d);else if(f<2.4)p=V(x,rnd()*H.h,-H.d);else if(f<3.38)p=V(x,H.h,(rnd()*2-1)*H.d);else p=V(rnd()<.5?H.x0:H.x1,rnd()*H.h,(rnd()*2-1)*H.d);
   if(Math.abs(p.z)>H.d-.12&&p.y>H.h-.12){const a=rnd()*1.57;p.y=H.h-.12+Math.sin(a)*.12;p.z=Math.sign(p.z)*(H.d-.12+Math.cos(a)*.12)}const o=n(p.x,p.y,p.z);p.y=p.y>.3?p.y+(p.y>H.h-.1?o:0):p.y;if(Math.abs(p.z)>H.d-.06)p.z+=Math.sign(p.z)*o;p.y+=.12;return p};
  for(let i=0;i<30000;i++){const p=pt();q.setFromEuler(e.set(rnd()*6,rnd()*6,rnd()*6));const s=.13+rnd()*.07;Ls.push(new THREE.Matrix4().compose(p,q,V(s,s,s)));const ao=.45+.55*ss(.1,.9,p.y);C.push(new THREE.Color().setHSL(.255+rnd()*.045,.5,(.13+rnd()*.10)*ao))}
  for(let i=0;i<34000;i++){const p=pt();const k=V(0,p.y>H.h+.02?1:.25,Math.abs(p.z)>H.d-.14?Math.sign(p.z):0).add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(1.5)).normalize();p.addScaledVector(k,.025);q.setFromUnitVectors(V(0,0,1),k).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),rnd()*6.28));const s=.05+rnd()*.03;l2.push(new THREE.Matrix4().compose(p,q,V(s,s,s)));const ao=.5+.5*ss(.1,.9,p.y);c2.push(new THREE.Color().setHSL(rnd()<.03?.13:.25+rnd()*.05,.52,(.19+rnd()*.15)*ao))}
  chunk(cardG,W.clusterM,Ls,C,2.2);chunk(cardG,W.leafM,l2,c2,2.2)}
 /* ---- трава и опавшие листья ---- */
 {const g=mergeGeometries([0,1,2].map(i=>{const b=new THREE.PlaneGeometry(.012,.13,1,2);b.translate(0,.06,0);const p=b.attributes.position;for(let k=0;k<p.count;k++){const y=p.getY(k);p.setZ(k,y*y*3*(i-.7));p.setX(k,p.getX(k)*(1-y*6)+i*.02)}b.rotateY(i*2.1);return b}));const l=[],c=[];for(let i=0;i<17000;i++){const f=rnd();let x,z;if(f<.55){x=-9+rnd()*22;z=.6+rnd()*3}else if(f<.75){x=-14+rnd()*30;z=5.4+rnd()*5}else{x=-9.4+rnd()*24;z=-8.4-rnd()*4}l.push(T(x,.115,z,rnd()*6,.7+rnd()*.7));c.push(new THREE.Color().setHSL(.2+rnd()*.06,.45,.16+rnd()*.14))}
  chunk(g,std({side:THREE.DoubleSide,roughness:.9}),l,c,4).forEach(o=>{o.castShadow=false});
  const m=[],mc=[],q=new THREE.Quaternion(),e=new THREE.Euler();for(let i=0;i<1100;i++){const x=-16+rnd()*34,z=-8.5+rnd()*15;if(Math.abs(z)<.6)continue;const y=z<-8.2?.14:z<-2.1?.012:z<-1.98?.17:.14;q.setFromEuler(e.set(-PI/2+(rnd()-.5)*.5,(rnd()-.5)*.5,rnd()*6));const s=.06+rnd()*.05;m.push(new THREE.Matrix4().compose(V(x,y,z),q,V(s,s,s)));mc.push(new THREE.Color().setHSL(.08+rnd()*.07,.65,.3+rnd()*.15))}inst(cardG,W.leafM,m,mc)}
 /* ---- площадка, лавки, фонари, урны, баки ---- */
 const metal=(c)=>weather(std({color:c,roughness:.55,metalness:.35}),.3,2),pole=(a,b,r,m)=>add(limb(a,b,r,r),m);
 {const red=metal(0xb5392c),blu=metal(0x2f6fa8),yel=metal(0xe0b02a);const X=2,Z=11.5;for(const s of[-1,1]){pole(V(X+s*1.6,.1,Z-.8),V(X+s*1.5,2.4,Z),.04,red);pole(V(X+s*1.6,.1,Z+.8),V(X+s*1.5,2.4,Z),.04,red)}pole(V(X-1.6,2.4,Z),V(X+1.6,2.4,Z),.04,yel);for(const s of[-.7,.7]){for(const d of[-.22,.22])pole(V(X+s+d,.6,Z+.1),V(X+s+d,2.4,Z),.012,metal(0x777777));add(new RoundedBoxGeometry(.5,.05,.25,2,.02),blu,X+s,.6,Z+.1)}
  const A=-4,B=11;add(new RoundedBoxGeometry(1,.08,1,2,.02),yel,A,1.5,B);for(const a of[-.45,.45])for(const b of[-.45,.45])pole(V(A+a,.1,B+b),V(A+a,2.5,B+b),.035,blu);const sl=add(new RoundedBoxGeometry(.55,.05,2.6,2,.02),red,A,.82,B-1.65);sl.rotation.x=-.58;for(const s of[-.28,.28]){const k=add(new RoundedBoxGeometry(.05,.18,2.6,2,.02),blu,A+s,.88,B-1.65);k.rotation.x=-.58}const rf=add(new THREE.ConeGeometry(.95,.55,4),red,A,2.75,B);rf.rotation.y=PI/4;for(let i=0;i<5;i++)pole(V(A-.4,.3+i*.28,B+.5),V(A+.4,.3+i*.28,B+.5),.018,yel);
  // песочница с грибком
  for(const s of[0,1,2,3]){const w=add(new RoundedBoxGeometry(2.4,.22,.16,2,.03),[red,yel,blu,yel][s],8+Math.sin(s*PI/2)*1.2,.2,12+Math.cos(s*PI/2)*1.2);w.rotation.y=s*PI/2}add(new THREE.BoxGeometry(2.3,.06,2.3),std({color:0xc9b083,roughness:1}),8,.16,12);pole(V(8,.1,12),V(8,2.1,12),.06,metal(0xe8e4da));const cap=add(new THREE.SphereGeometry(1.25,28,10,0,7,0,1.1),red,8,1.45,12);for(let i=0;i<9;i++){const a=i*2.4,r=.35+.55*(i%3)/3;const p=V(Math.cos(a)*Math.sin(r),Math.cos(r),Math.sin(a)*Math.sin(r));const d=add(new THREE.CircleGeometry(.12,16),std({color:0xf0ede4,roughness:.7}),8+p.x*1.262,1.45+p.y*1.262,12+p.z*1.262);d.lookAt(8+p.x*3,1.45+p.y*3,12+p.z*3)}
  const wood=weather(std({color:0x8a5a34,roughness:.75}),.35,3);const bench=(x,z,r)=>{const g=new THREE.Group();g.position.set(x,.12,z);g.rotation.y=r;scene.add(g);for(let i=0;i<4;i++)add(new RoundedBoxGeometry(1.8,.035,.095,2,.012),wood,0,.45,i*.115-.17,g);for(let i=0;i<3;i++){const b=add(new RoundedBoxGeometry(1.8,.095,.03,2,.012),wood,0,.62+i*.12,-.25-i*.03,g);b.rotation.x=-.2}for(const s of[-.7,.7]){add(new RoundedBoxGeometry(.05,.45,.42,1,.01),metal(0x2c3330),s,.22,-.02,g);const k=add(new RoundedBoxGeometry(.05,.55,.04,1,.01),metal(0x2c3330),s,.68,-.28,g);k.rotation.x=-.2}};
  bench(-2,6.1,PI);bench(5,6.1,PI);bench(-13+BW*3-2.1,-23.6,0);bench(-13+BW*3+2.1,-23.6,0);bench(-13+BW*7+2.1,-23.6,0);
  const urn=(x,z)=>{add(new THREE.CylinderGeometry(.2,.16,.55,20,1,true),metal(0x4a5a48),x,.42,z).material.side=THREE.DoubleSide};urn(-.6,6.1);urn(6.4,6.1);urn(-13+BW*3+.0-3.4,-23.6);
  const lamp=(x,z,d)=>{const m=metal(0x4b5054);add(new THREE.CylinderGeometry(.055,.09,6.6,14),m,x,3.4,z);add(new THREE.CylinderGeometry(.13,.15,.7,14),m,x,.45,z);const a=add(new THREE.CylinderGeometry(.03,.035,1.3,10).rotateX(PI/2),m,x,6.7,z+d*.6);add(new RoundedBoxGeometry(.24,.1,.6,3,.04),m,x,6.7,z+d*1.35)};lamp(-8.6,.0,-1);lamp(12.4,.0,-1);lamp(-1,-8.9,1);lamp(18,-8.9,1);
  // контейнеры и гаражи слева
  for(let i=0;i<3;i++){const gm=metal([0x4f6a4a,0x4f6a4a,0x3a6a90][i]);add(new RoundedBoxGeometry(1.1,1.0,1.0,2,.04),gm,-24+i*1.35,.62,-9.2);add(new RoundedBoxGeometry(1.14,.08,1.04,2,.03),std({color:0x33402f,roughness:.7}),-24+i*1.35,1.17,-9.2)}
  for(let i=0;i<6;i++){const g=new THREE.Group();g.position.set(-46,0,-14+i*3.3);g.rotation.y=PI/2;scene.add(g);const c=[0x7d3b2e,0x5a6a58,0x8b8272,0x6f4a38,0x54687a,0x80786a][i];add(new THREE.BoxGeometry(3.25,2.5,6),weather(std({color:0xa59c8c,roughness:.95}),.35,.6),0,1.25,-3,g);add(new RoundedBoxGeometry(2.6,2.1,.08,1,.01),metal(c),0,1.08,.03,g);add(new THREE.BoxGeometry(.03,2.1,.1),std({color:0x222222}),0,1.08,.04,g)}}
 // припаркованные машины у северного бордюра (носом туда же, куда едет правый ряд напротив — в -x)
 for(const [x,z,c,r] of [[9.2,-7.15,0x8c1f1c,-PI/2],[15.2,-7.1,0xa8adb0,-PI/2],[21.5,-7.15,0x27435f,-PI/2],[-23,-7.1,0x5d6b52,-PI/2]]){const k=car(c);k.position.set(x,0,z);k.rotation.y=r;scene.add(k)}
 return W}
