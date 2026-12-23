// «Білий бус заїхав у двір. Всі чоловіки району:» — 3D, three.js, рендер кадр за кадром (frame(t)).
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mesh,ell,rbox,smin,smax,ss,mix,clamp,len} from './sdf.js';
import {man,van} from './chars.js';

const Q=new URLSearchParams(location.search), SC=+(Q.get('s')||1);
const W=Math.round(1080*SC),H=Math.round(1920*SC);
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};

const R=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
R.setSize(W,H);R.setPixelRatio(1);document.body.appendChild(R.domElement);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(34,W/H,.1,600);
const pm=new THREE.PMREMGenerator(R);
scene.fog=new THREE.FogExp2(0xc9c3ba,.006);
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.35;

/* ---------- canvas textures ---------- */
const cv=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const noiseFill=(g,w,h,base,amp,n=4000,sz=3)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=(rnd()-.5)*amp;g.fillStyle=`rgba(${v>0?255:0},${v>0?255:0},${v>0?255:0},${Math.abs(v)})`;g.fillRect(rnd()*w,rnd()*h,sz*(.5+rnd()),sz*(.5+rnd()))}};

// фасад панельной 9-этажки: панели, швы, окна (часть светится), подтёки
const FLOORS=9,BAYS=16,FW=48,FH=27.5;
const facadeTex=cv(2048,1200,(g,w,h)=>{
  noiseFill(g,w,h,'#9c9a93',.10,60000,2);
  const fh=h/FLOORS-2,bw=w/BAYS;
  for(let f=0;f<FLOORS;f++)for(let b=0;b<BAYS;b++){const x=b*bw,y=h-(f+1)*(h/FLOORS);
    g.fillStyle=`rgba(${120+rnd()*30|0},${118+rnd()*28|0},${110+rnd()*25|0},.35)`;g.fillRect(x+2,y+2,bw-4,fh);
    g.strokeStyle='rgba(60,58,55,.55)';g.lineWidth=3;g.strokeRect(x+1,y+1,bw-2,fh+2);
    // окно
    const ww=bw*.46,wh=fh*.52,wx=x+(bw-ww)/2,wy=y+fh*.2;const lit=rnd()<.045;
    const gr=g.createLinearGradient(wx,wy,wx+ww,wy+wh);
    if(lit){gr.addColorStop(0,'#ffcf86');gr.addColorStop(1,'#d98a3c')}else{gr.addColorStop(0,'#5d6f80');gr.addColorStop(.5,'#2b3540');gr.addColorStop(1,'#46525d')}
    g.fillStyle=gr;g.fillRect(wx,wy,ww,wh);
    if(rnd()<.55){g.fillStyle=['rgba(240,236,220,.55)','rgba(200,120,110,.5)','rgba(150,170,200,.45)','rgba(230,210,160,.5)'][rnd()*4|0];g.fillRect(wx+2,wy+2,ww*(.25+rnd()*.25),wh-4);g.fillRect(wx+ww*(.7-rnd()*.1),wy+2,ww*.3,wh-4)}
    g.strokeStyle=rnd()<.6?'#e8e6df':'#8a6a48';g.lineWidth=5;g.strokeRect(wx,wy,ww,wh);g.beginPath();g.moveTo(wx+ww*.5,wy);g.lineTo(wx+ww*.5,wy+wh);g.moveTo(wx,wy+wh*.3);g.lineTo(wx+ww,wy+wh*.3);g.lineWidth=3;g.stroke();
    // подтёки под окном
    const st=g.createLinearGradient(0,wy+wh,0,wy+wh+fh*.45);st.addColorStop(0,'rgba(40,38,35,.35)');st.addColorStop(1,'rgba(40,38,35,0)');g.fillStyle=st;g.fillRect(wx+ww*.15,wy+wh,ww*.7,fh*.45);
  }
});
const asphaltTex=cv(1024,1024,(g,w,h)=>{noiseFill(g,w,h,'#3f3f40',.22,140000,2);
  for(let i=0;i<40;i++){g.strokeStyle='rgba(18,18,18,.7)';g.lineWidth=1+rnd()*2;g.beginPath();let x=rnd()*w,y=rnd()*h;g.moveTo(x,y);for(let k=0;k<8;k++){x+=(rnd()-.5)*90;y+=(rnd()-.5)*90;g.lineTo(x,y)}g.stroke()}
  for(let i=0;i<25;i++){g.fillStyle=`rgba(${rnd()<.5?20:90},${rnd()<.5?20:80},${30},.18)`;g.beginPath();g.ellipse(rnd()*w,rnd()*h,20+rnd()*90,10+rnd()*40,rnd()*3,0,7);g.fill()}});
asphaltTex.wrapS=asphaltTex.wrapT=THREE.RepeatWrapping;asphaltTex.repeat.set(10,10);
const puddleRough=cv(512,512,(g,w,h)=>{g.fillStyle='#e0e0e0';g.fillRect(0,0,w,h);for(let i=0;i<9;i++){const r=g.createRadialGradient(0,0,0,0,0,1);g.save();g.translate(rnd()*w,rnd()*h);g.scale(30+rnd()*70,14+rnd()*30);r.addColorStop(0,'#101010');r.addColorStop(.8,'#202020');r.addColorStop(1,'#e0e0e0');g.fillStyle=r;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()}});
puddleRough.colorSpace=THREE.NoColorSpace;puddleRough.wrapS=puddleRough.wrapT=THREE.RepeatWrapping;puddleRough.repeat.set(3,3);
const leafTex=cv(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<14;i++){g.save();g.translate(30+rnd()*196,30+rnd()*196);g.rotate(rnd()*6.28);const c=55+rnd()*50|0;g.fillStyle=`rgb(${c*.55|0},${c+30},${c*.45|0})`;g.beginPath();g.ellipse(0,0,26,13,0,0,7);g.fill();g.strokeStyle='rgba(20,40,15,.6)';g.lineWidth=1.5;g.beginPath();g.moveTo(-24,0);g.lineTo(24,0);g.stroke();g.restore()}});
leafTex.colorSpace=THREE.SRGBColorSpace;

/* ---------- свет ---------- */
const sun=new THREE.DirectionalLight(0xffd9a8,3.1);sun.position.set(-38,22,30);sun.target.position.set(2,0,-6);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-26;sc.right=26;sc.top=26;sc.bottom=-26;sc.near=1;sc.far=140;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=4;
scene.add(sun,sun.target);
scene.add(new THREE.HemisphereLight(0x9db6d6,0x4a4036,1.05));

/* ---------- небо ---------- */
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sd:{value:sun.position.clone().normalize()}},
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform vec3 sd;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
 void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=mix(vec3(.93,.80,.68),vec3(.42,.58,.80),pow(y,.55));
  float s=max(dot(r,sd),0.);c+=vec3(1.,.72,.42)*pow(s,8.)*.55+vec3(1.,.9,.7)*pow(s,400.)*4.;
  vec2 q=r.xz/(r.y+.12)*1.6;float cl=smoothstep(.48,.82,fb(q+vec2(3.,1.)));c=mix(c,mix(vec3(.98,.9,.82),vec3(.75,.72,.74),fb(q*2.)),cl*.75*smoothstep(.02,.18,y));
  gl_FragColor=vec4(c,1.);}`}));scene.add(sky);

/* ---------- земля ---------- */
const ground=new THREE.Mesh(new THREE.PlaneGeometry(160,160),new THREE.MeshStandardMaterial({map:asphaltTex,roughnessMap:puddleRough,roughness:1,metalness:0,envMapIntensity:1.4}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
// бордюр + газон перед изгородью
const curbM=new THREE.MeshStandardMaterial({color:0xb8b3a8,roughness:.9});
const curb=new THREE.Mesh(new RoundedBoxGeometry(40,.18,.22,2,.04),curbM);curb.position.set(2,.09,1.05);curb.castShadow=curb.receiveShadow=true;scene.add(curb);
const grassTex=cv(512,512,(g,w,h)=>{noiseFill(g,w,h,'#4b5a2c',.25,40000,2);for(let i=0;i<3000;i++){g.strokeStyle=`rgba(${80+rnd()*60|0},${100+rnd()*60|0},${40+rnd()*20|0},.6)`;g.beginPath();const x=rnd()*w,y=rnd()*h;g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*6,y-6-rnd()*8);g.stroke()}});grassTex.wrapS=grassTex.wrapT=THREE.RepeatWrapping;grassTex.repeat.set(20,1);
const lawn=new THREE.Mesh(new THREE.BoxGeometry(40,.12,1.9),new THREE.MeshStandardMaterial({map:grassTex,roughness:.95}));lawn.position.set(2,.06,0);lawn.receiveShadow=true;scene.add(lawn);

/* ---------- дом с аркой ---------- */
const bZ=-48;
const facM=new THREE.MeshStandardMaterial({map:facadeTex,roughness:.92,emissiveMap:facadeTex,emissive:new THREE.Color(.0,.0,.0)});
// фасад из двух частей + перемычка над аркой
const ARX=9,ARW=5.2,ARH=5.6;
{const left=new THREE.Mesh(new THREE.BoxGeometry(FW,FH,12),[facM.clone(),facM.clone(),facM.clone(),facM.clone(),facM,facM.clone()]);
 left.position.set(-FW/2+ARX-ARW/2,FH/2,bZ-6);left.castShadow=left.receiveShadow=true;
 // UV лицевой грани — фасад повторяется
 scene.add(left);
 const right=left.clone();right.position.x=ARX+ARW/2+FW/2;scene.add(right);
 const top=new THREE.Mesh(new THREE.BoxGeometry(ARW+.02,FH-ARH,12),new THREE.MeshStandardMaterial({color:0x96938c,roughness:.95}));top.position.set(ARX,ARH+(FH-ARH)/2,bZ-6);top.castShadow=true;scene.add(top);
 // тёмный тоннель арки и свет в конце
 const tun=new THREE.Mesh(new THREE.BoxGeometry(ARW,ARH,12),new THREE.MeshStandardMaterial({color:0x2a2622,roughness:1,side:THREE.BackSide}));tun.position.set(ARX,ARH/2,bZ-6);scene.add(tun);
 const end=new THREE.Mesh(new THREE.PlaneGeometry(ARW,ARH),new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,1.45,1.25)}));end.position.set(ARX,ARH/2,bZ-11.9);scene.add(end);
 const archRim=new THREE.Mesh(new THREE.TorusGeometry(ARW/2,.18,8,24,Math.PI),new THREE.MeshStandardMaterial({color:0x8d8a84,roughness:.9}));archRim.position.set(ARX,ARH-ARW/2+.4,bZ+.05);scene.add(archRim);
}
// балконы: плиты, ограждения, бельё
{const slab=new THREE.BoxGeometry(2.6,.16,1.2),rail=new THREE.BoxGeometry(2.6,1.0,.05),side=new THREE.BoxGeometry(.05,1.0,1.2);
 const sM=new THREE.MeshStandardMaterial({color:0x8f8c86,roughness:.95});
 const rM=new THREE.MeshStandardMaterial({map:cv(256,128,(g,w,h)=>{g.fillStyle='#6d7a62';g.fillRect(0,0,w,h);for(let i=0;i<w;i+=10){g.fillStyle='#4a5444';g.fillRect(i,0,3,h)}g.fillStyle='#55604c';g.fillRect(0,0,w,10)}),roughness:.8});
 const bal=[];for(let f=1;f<FLOORS;f++)for(let b=0;b<BAYS*2;b++){const x=-FW+ARX-ARW/2+(b+.5)*(FW/BAYS);if(Math.abs(x-ARX)<ARW/2+1||x>ARX+ARW/2+FW-1)continue;if(rnd()<.55||b%3===1)continue;bal.push([x,f*(FH/FLOORS)+.3])}
 const mk=(g,m)=>{const im=new THREE.InstancedMesh(g,m,bal.length);im.castShadow=im.receiveShadow=true;scene.add(im);return im};
 const A=mk(slab,sM),B=mk(rail,rM),C=mk(side,sM),M=new THREE.Matrix4();
 bal.forEach(([x,y],i)=>{M.makeTranslation(x,y,bZ+.6);A.setMatrixAt(i,M);M.makeTranslation(x,y+.55,bZ+1.18);B.setMatrixAt(i,M);M.makeTranslation(x-1.28,y+.55,bZ+.6);C.setMatrixAt(i,M)});
 // бельё на верёвках
 const lc=['#d8d4c8','#b94a40','#4a6fa5','#e0c060','#7a9a6a','#e8e8e8'];const cl=new THREE.PlaneGeometry(.32,.45);
 const clM=new THREE.MeshStandardMaterial({vertexColors:false,side:THREE.DoubleSide,roughness:.9});const n=bal.length*3;const im=new THREE.InstancedMesh(cl,clM,n);let k=0;
 bal.forEach(([x,y])=>{for(let j=0;j<3;j++){if(rnd()<.4){M.makeScale(0,0,0)}else{M.makeTranslation(x-.8+j*.7+rnd()*.1,y+1.25,bZ+1.25)}im.setMatrixAt(k,M);im.setColorAt(k,new THREE.Color(lc[rnd()*lc.length|0]));k++}});im.castShadow=true;scene.add(im)}
// дальние дома по бокам
for(const [x,z,w,d,h,r] of [[-34,-8,14,40,22,.25],[36,-6,14,36,25,-.2]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({map:facadeTex.clone(),roughness:.95}));b.position.set(x,h/2,z);b.rotation.y=r;b.castShadow=b.receiveShadow=true;scene.add(b)}

/* ---------- деревья (тополя/берёзы): ствол + кроны из листовых карточек ---------- */
const leafM=new THREE.MeshStandardMaterial({map:leafTex,alphaTest:.45,side:THREE.DoubleSide,roughness:.8,color:0xffffff});
const cardG=new THREE.PlaneGeometry(.9,.9);
function tree(x,z,h,r,yellow){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 const tr=new THREE.Mesh(new THREE.CylinderGeometry(.14,.26,h*.75,10),new THREE.MeshStandardMaterial({color:yellow?0xd9d4c6:0x5a4a3a,roughness:.9}));tr.position.y=h*.37;tr.castShadow=true;g.add(tr);
 const n=700,im=new THREE.InstancedMesh(cardG,leafM,n),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
 for(let i=0;i<n;i++){let p;do{p=V(rnd()*2-1,rnd()*2-1,rnd()*2-1)}while(p.length()>1);p.multiply(V(r,h*.33,r)).add(V(0,h*.68,0));e.set(rnd()*3,rnd()*3,rnd()*3);q.setFromEuler(e);const s=.6+rnd()*.6;M.compose(p,q,V(s,s,s));im.setMatrixAt(i,M);
  const c=yellow?new THREE.Color().setHSL(.11+rnd()*.03,.7,.45+rnd()*.15):new THREE.Color().setHSL(.22+rnd()*.06,.45,.32+rnd()*.12);im.setColorAt(i,c)}
 im.castShadow=true;im.receiveShadow=true;g.add(im);return g}
tree(-7,-22,12,3.4,true);tree(22,-26,14,3.8,false);tree(-16,-30,11,3.2,false);tree(2,-34,10,2.8,true);tree(15,-12,9,2.6,true);

/* ---------- живая изгородь: тёмное тело + тысячи листьев ---------- */
const HX0=-9,HX1=13,HY=1.25,HD=1.1;
const hedge=new THREE.Group();scene.add(hedge);
{const body=new THREE.Mesh(new RoundedBoxGeometry(HX1-HX0,HY,HD,3,.3),new THREE.MeshStandardMaterial({color:0x1d2b14,roughness:1}));body.position.set((HX0+HX1)/2,HY/2,0);body.castShadow=body.receiveShadow=true;hedge.add(body);
 const n=34000,im=new THREE.InstancedMesh(new THREE.PlaneGeometry(.17,.17),leafM,n),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
 for(let i=0;i<n;i++){const face=rnd();let p;
  if(face<.45)p=V(HX0+rnd()*(HX1-HX0),HY-.03+rnd()*.07,(rnd()-.5)*HD);
  else if(face<.8)p=V(HX0+rnd()*(HX1-HX0),rnd()*HY,HD/2+.02+rnd()*.08);
  else p=V(HX0+rnd()*(HX1-HX0),rnd()*HY,-HD/2-.02-rnd()*.08);
  e.set(rnd()*6,rnd()*6,rnd()*6);q.setFromEuler(e);const s=.7+rnd()*.6;M.compose(p,q,V(s,s,s));im.setMatrixAt(i,M);
  im.setColorAt(i,new THREE.Color().setHSL(.24+rnd()*.05,.42+rnd()*.15,.2+rnd()*.14+(p.y>HY-.1?.06:0)))}
 im.castShadow=true;im.receiveShadow=true;hedge.add(im);hedge.leaves=im}

/* ---------- фонарный столб, лавка, урна ---------- */
{const m=new THREE.MeshStandardMaterial({color:0x3a3d40,metalness:.6,roughness:.5});const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,7,12),m);p.position.set(-5.5,3.5,-3.2);p.castShadow=true;scene.add(p);
 const arm=new THREE.Mesh(new THREE.BoxGeometry(1.4,.08,.08),m);arm.position.set(-4.9,6.95,-3.2);scene.add(arm);
 const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.25,.35,.25,12),m);lamp.position.set(-4.3,6.85,-3.2);scene.add(lamp);
 const bench=new THREE.Group();const wd=new THREE.MeshStandardMaterial({map:cv(256,64,(g,w,h)=>{noiseFill(g,w,h,'#7a5a3a',.25,3000,2);for(let i=0;i<40;i++){g.strokeStyle='rgba(40,25,10,.4)';g.beginPath();g.moveTo(0,rnd()*h);g.lineTo(w,rnd()*h);g.stroke()}}),roughness:.85});
 for(let i=0;i<4;i++){const s=new THREE.Mesh(new RoundedBoxGeometry(2.2,.06,.14,1,.02),wd);s.position.set(0,.48,i*.16-.24);if(i==3){s.position.set(0,.85,-.36);s.rotation.x=.25}s.castShadow=true;bench.add(s)}
 for(const sx of[-.95,.95]){const l=new THREE.Mesh(new THREE.BoxGeometry(.08,.48,.5),m);l.position.set(sx,.24,-.1);bench.add(l)}
 bench.position.set(-12.5,0,2.8);bench.rotation.y=.35;scene.add(bench)}


/* ---------- бусик и мужики ---------- */
const VAN=van();VAN.scale.setScalar(1);scene.add(VAN);
const MEN=[];
const cast=[ // x вдоль изгороди (дальние → ближние), внешний вид
 {x:3.4,hat:'beanie',hatCol:0x2b2f3a,tone:0xd9a184,collar:0x3d4a3a,key:'a',jaw:1.1},
 {x:2.25,hat:'flat',hatCol:0x5a4a3a,tone:0xe3b394,collar:0x5a3a2a,key:'b',nose:1.3},
 {x:1.1,hat:'beanie',hatCol:0x7a1f1f,tone:0xcf9878,collar:0x2a2a30,key:'c',chub:1.12},
 {x:-0.05,hat:null,tone:0xe8b896,collar:0x445566,key:'d',jaw:1.15},
 {x:-.1,hat:'hood',hatCol:0x2e3440,tone:0xd6a080,key:'e'},
 {x:-2.35,hat:'beanie',hatCol:0x1f3a2a,tone:0xe0ae90,collar:0x6a5a40,key:'f',nose:1.2},
 {x:-3.5,hat:'flat',hatCol:0x30302e,tone:0xc99070,collar:0x333333,key:'g',chub:1.08},
 {x:-4.65,hat:'cap',hatCol:0xf2c20c,tone:0xf0c0a0,collar:0x2f8a4f,key:'v',vitok:true}, // Вітьок — жёлтая кепка
];
for(const c of cast){const m=man({...c,hands:true,stub:c.vitok?.7:1});m.scale.setScalar(1.18);scene.add(m);MEN.push(m);m.c=c}
// кепку Вітька повернуть козырьком назад: вся шапка развёрнута, голова смотрит вперёд

// листья, прилипшие к шапкам
{const n=MEN.length*5,im=new THREE.InstancedMesh(new THREE.PlaneGeometry(.09,.09),leafM,n);im.castShadow=true;scene.add(im);window.stuck=im}
// листопад при «нырке»
const FALL=new THREE.InstancedMesh(new THREE.PlaneGeometry(.12,.12),leafM,260);FALL.frustumCulled=false;scene.add(FALL);
const fallSeed=[...Array(260)].map(()=>[rnd(),rnd(),rnd(),rnd()]);

/* ---------- post ---------- */
const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});
const comp=new EffectComposer(R,rt);comp.addPass(new RenderPass(scene,cam));
const bokeh=new BokehPass(scene,cam,{focus:12,aperture:.0016,maxblur:.006});comp.addPass(bokeh);
comp.addPass(new UnrealBloomPass(new THREE.Vector2(W/2,H/2),.28,.6,1.05));
const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0},fade:{value:1}},vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float t,fade;varying vec2 u;
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec2 c=u-.5;vec3 o=vec3(texture2D(tDiffuse,u+c*.0018).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-c*.0018).b);
  o*=.95;o*=1.-.42*dot(c*vec2(1.,.62),c*vec2(1.,.62))*2.4;o=aces(o);o=pow(o,vec3(1./2.2));
  float l=dot(o,vec3(.3,.59,.11));o*=mix(vec3(.97,1.,1.04),vec3(1.04,1.,.93),smoothstep(.15,.75,l));o=mix(o,o*vec3(.92,.98,1.07),(1.-smoothstep(0.,.35,l))*.6);
  o=mix(o,o*o*(3.-2.*o),.35);o=mix(vec3(l),o,1.08);
  o+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.9898,78.233)))*43758.5453)-.5)*.03;gl_FragColor=vec4(o*fade,1.);}`});
comp.addPass(fin);

/* ---------- анимация ---------- */
const at=(t,a,b)=>clamp((t-a)/(b-a)),eo=x=>1-Math.pow(1-clamp(x),3),eio=x=>{x=clamp(x);return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2};
const back=x=>{x=clamp(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const TV=[V(9,0,-46),V(9,0,-12),V(8.6,0,-5.6),V(2.4,0,-5.6)];
const bz=(k)=>{const a=TV,u=1-k;return a[0].clone().multiplyScalar(u*u*u).add(a[1].clone().multiplyScalar(3*u*u*k)).add(a[2].clone().multiplyScalar(3*u*k*k)).add(a[3].clone().multiplyScalar(k*k*k))};
const POP=[7.8,8.2,8.55,8.85,9.15,9.45,9.75,11.6];   // порядок появления голов
const M4=new THREE.Matrix4(),QQ=new THREE.Quaternion(),EE=new THREE.Euler();
function pose(t){
 // бусик: выезд из арки 2.0–6.0, стоп, дверь 12.55–12.95, уезжает? — стоит
 const k=eo(at(t,2.0,6.0)*1.0);const p=bz(Math.min(.999,k)),p2=bz(Math.min(1,k+.001));VAN.position.copy(p);
 if(k<.999)VAN.rotation.y=Math.atan2(p2.x-p.x,p2.z-p.z);else VAN.rotation.y=-Math.PI/2;
 const brake=Math.exp(-Math.max(t-6.0,0)*4)*(t>6?1:0);VAN.rotation.x=-.04*brake*Math.sin((t-6)*10);
 VAN.hl.emissiveIntensity=t<1.2?0:2.4;
 const dop=eio(at(t,12.55,12.95));VAN.door.position.z=.1-dop*1.3;VAN.dw.position.z=.1-dop*1.3;VAN.dark.visible=dop>.02;
 // головы
 MEN.forEach((m,i)=>{const c=m.c,y0=HY-.45,y1=HY+.05;let u=t<POP[i]?0:back(at(t,POP[i],POP[i]+.22));
  let dn=t>12.75?1-eo(at(t,12.75,12.88)):1;               // все разом вниз, как дверь откроется
  if(c.vitok&&t>15.6){const r=t<17.25?eo(at(t,15.7,16.9))*1.02:(1-eo(at(t,17.25,17.36)))*1.02;u=r;dn=1}
  m.position.set(c.x,mix(y0,y1,u*dn),-.04);m.visible=u*dn>.01;
  const ph=i*1.7;let lx=Math.sin(t*1.9+ph)>0?.8:-.8,ly=0,bl=0,bu=.3;
  if(t<POP[i]+.6)lx=0,bu=.9;                             // только вылез — глаза прямо, брови вверх
  if(t>12.45&&t<12.8){lx=.9;bu=1}                         // все смотрят на дверь
  if(c.vitok&&t>15.6){lx=t<16.4?0:(Math.sin(t*5)>0?1:-1);bu=1;if(t>17.15)bu=1.3}
  for(const b of[2.3,5.1,9.9,10.8,14.2,16.7])if(Math.abs(t-b-i*.13)<.07)bl=1;
  m.set(lx,ly,bl,bu);m.rotation.z=Math.sin(t*2+ph)*.03;m.rotation.y=(c.vitok?0:0)+Math.sin(t*.9+ph)*.06});
 // прилипшие листья
 let n=0;MEN.forEach((m,i)=>{for(let j=0;j<5;j++){const a=j*1.3+i,r=.07;const lp=V(Math.cos(a)*r,.23+Math.sin(a*3)*.03,Math.sin(a)*r*.8).multiplyScalar(1.18).add(m.position);
  EE.set(a,a*2,a*3);QQ.setFromEuler(EE);const s=m.visible?1:0;M4.compose(lp,QQ,V(s,s,s));window.stuck.setMatrixAt(n++,M4)}});window.stuck.instanceMatrix.needsUpdate=true;
 // листопад после нырка
 const a=t-12.78;fallSeed.forEach((r,i)=>{let s=0,pp=V();if(a>0&&a<6){const x=-7+r[0]*15.5,vy=1.2+r[1]*2.2,vx=(r[2]-.5)*.8;const tt=a;const y=HY+.1+vy*tt-4.9*tt*tt*.18;pp.set(x+vx*tt+Math.sin(tt*3+i)*.15,Math.max(.12,y),.0+(r[3]-.5)*1.2+Math.cos(tt*2+i)*.1);s=y>.12?1:.8}
  EE.set(a*3+i,a*2+i*2,i);QQ.setFromEuler(EE);M4.compose(pp,QQ,V(s,s,s));FALL.setMatrixAt(i,M4)});FALL.instanceMatrix.needsUpdate=true;
 // ветер в листве изгороди — лёгкая дрожь при нырке
 hedge.position.y=t>12.75&&t<13.4?Math.sin((t-12.75)*60)*.012*(1-at(t,12.75,13.4)):0;
}
const SHOTS=[ // [t0, позиция, цель, fov, фокус]
 [0,   [-8.6,1.55,7.4],[6.5,5.2,-40],38,14],
 [7.4, [0,0,0],[0,0,0],30,4.6],
 [12.35,[-8.6,1.55,7.4],[5,3.2,-20],38,11],
 [15.5,[-4.2,1.6,1.15],[-4.65,1.5,-.05],28,1.3]];
function camera(t){let s=SHOTS[0];for(const x of SHOTS)if(t>=x[0])s=x;const u=t-s[0];
 const p=V(...s[1]),l=V(...s[2]);
 // медленное движение внутри плана + «ручная» камера
 if(s===SHOTS[0]){p.x+=u*.06;p.z-=u*.05;const vp=VAN.position,k=eio(at(t,1.4,2.6));l.lerp(V(vp.x-1.2,vp.y+1.4,vp.z+1.5),k)}
 if(s===SHOTS[2]){const vp=VAN.position;l.set(vp.x-.8,1.2,vp.z);p.set(-5.2,2.15,5.4+(-u*.08))}
 if(s===SHOTS[1]){let hx=MEN[0].c.x+.6;for(let i=0;i<POP.length;i++){const xi=MEN[i].c.x;const k=eio(at(t,POP[i]-.25,POP[i]+.15));hx=mix(hx,xi,k)}
  p.set(hx-1.5,1.46,4.4);l.set(hx-.15,1.3,0)}
 if(s===SHOTS[3]){p.z-=u*.03}
 p.x+=Math.sin(t*.7)*.012;p.y+=Math.sin(t*1.1)*.008;
 cam.position.copy(p);cam.lookAt(l);cam.fov=s[3];cam.updateProjectionMatrix();bokeh.uniforms.focus.value=s[4];bokeh.uniforms.aperture.value=s===SHOTS[3]?.004:.0018}
window.frame=(t,q=.92)=>{fin.uniforms.t.value=t;pose(t);camera(t);fin.uniforms.fade.value=clamp(t/.4)*(1-at(t,18.0,18.4));comp.render();return R.domElement.toDataURL('image/jpeg',q)};
window.ready=true;
