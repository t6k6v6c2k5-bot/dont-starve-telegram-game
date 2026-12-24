// «Вийшов по хліб» — полный фильм. Всё — чистая функция времени t. Взгляды считаются из мировых координат целей.
import * as THREE from 'three';
import {core} from './core.js';import {person,gait} from './people.js';import {CAST} from './cast.js';import {van,WB} from './van.js';import {loaf} from './props.js';import {L,rnd,cv,world} from './world.js';
import {ss,mix,clamp,mesh,rbox,smin,smax,len} from './sdf.js';
const C=core({world}),{scene,cam,W}=C;window.C=C;const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI;window.DUR=50;
const at=(t,a,b)=>clamp((t-a)/(b-a)),E=(t,a,b)=>ss(a,b,t),eo=x=>1-Math.pow(1-clamp(x),3),back=x=>{x=clamp(x);return 1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2)};
const key=(t,K)=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<K[i][0]){const a=K[i-1],b=K[i];return mix(a[1],b[1],ss(a[0],b[0],t))}return K[K.length-1][1]};
/* ---- кинематика буса: передняя ось идёт по траектории, задняя тянется за ней (велосипедная модель) ---- */
const LB=WB.f-WB.r,R0=6,AX=L.arch,ZR=-3.4,S1=30.75,S2=S1+R0*PI/2;
const front=s=>s<S1?[AX,-40+s]:s<S2?(()=>{const a=(s-S1)/R0;return[AX+R0-Math.cos(a)*R0,-40+S1+Math.sin(a)*R0]})():[AX+R0+s-S2,ZR];
const TR=(()=>{const a=[],ds=.02;let r=[AX,-40-LB];for(let s=0;s<60;s+=ds){const f=front(s);const d=[f[0]-r[0],f[1]-r[1]],l=Math.hypot(...d);r=[f[0]-d[0]/l*LB,f[1]-d[1]/l*LB];const n=front(s+.01);a.push([f[0],f[1],Math.atan2(d[0],d[1]),Math.atan2(n[0]-f[0],n[1]-f[1])])}return a})();
const setVan=(v,s,nod=0)=>{const q=TR[Math.min(TR.length-1,Math.max(0,s/.02|0))];const h=q[2];v.rotation.y=h;v.position.set(q[0]-Math.sin(h)*WB.f,0,q[1]-Math.cos(h)*WB.f);v.wheels.forEach(w=>{w.spin.rotation.x=s/WB.R;w.st.rotation.y=w.front?q[3]-h:0});v.body.rotation.x=nod;v.body.position.y=Math.sin(s*2.1)*.006*Math.min(1,nod===0?1:0);v.s=s};
const mono=(K)=>{const n=K.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((K[i+1][1]-K[i][1])/(K[i+1][0]-K[i][0]));m[0]=d[0];m[n-1]=0;for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]);return t=>{if(t<=K[0][0])return K[0][1];if(t>=K[n-1][0])return K[n-1][1];let i=0;while(t>K[i+1][0])i++;const h=K[i+1][0]-K[i][0],u=(t-K[i][0])/h;return(2*u*u*u-3*u*u+1)*K[i][1]+(u*u*u-2*u*u+u)*h*m[i]+(-2*u*u*u+3*u*u)*K[i+1][1]+(u*u*u-u*u)*h*m[i+1]}};
const SV1=mono([[3.2,0],[4.4,8],[6.5,24],[9.2,37],[11.0,43],[12.3,47.4],[13.5,49.70]]),SV2=mono([[40.0,0],[41.2,8],[42.75,24],[43.7,33.2],[44.6,38],[46.9,41.7]]);
const V1=van({plate:'ХЛ 2804 ІБ',bread:true,dirt:.45}),V2=van({plate:null,dirt:.7});scene.add(V1,V2);
const DOORX=.98; // мировой x центра двери, когда бус стоит
/* ---- люди ---- */
const SEE2=()=>V(Math.max(-10.5,Math.min(V2.position.x+1.5,-4.5)),1.45,-6);
const PP={};for(const k in CAST){PP[k]=person(CAST[k]);scene.add(PP[k])}
const HX={vitok:1.2,m1:1.9,m4:.25,m5:-.6,m3:2.95,m6:-1.6,m2:3.95},POP={vitok:14.75,m1:18.9,m4:21.6,m5:22.0,m3:22.4,m6:22.75,m2:23.1};
const MEN=Object.keys(HX);const SEED=Object.fromEntries(Object.keys(CAST).map((k,i)=>[k,i*1.73+.4]));
// маскировка: веточки с листьями на голове
const cardG=new THREE.PlaneGeometry(1,1),twM=new THREE.MeshStandardMaterial({color:0x4d3a24,roughness:.9});
for(const k of[...MEN,'baker']){const p=PP[k],g=new THREE.Group();p.head.add(g);p.camo=g;const n=34,im=new THREE.InstancedMesh(cardG,W.leafM,n),q=new THREE.Quaternion(),e=new THREE.Euler();im.castShadow=true;const tw=[0,1,2].map(i=>{const a=SEED[k]*2+i*2.2,b=V(Math.cos(a)*.07,.265,Math.sin(a)*.07-.01),d=V(Math.cos(a)*.5,1,Math.sin(a)*.5).normalize();const m=new THREE.Mesh(new THREE.CylinderGeometry(.0016,.003,.13,6).translate(0,.05,0),twM);m.position.copy(b);m.quaternion.setFromUnitVectors(V(0,1,0),d);m.castShadow=true;g.add(m);return[b,d]});
 for(let i=0;i<n;i++){const [b,d]=tw[i%3];const pos=i<27?b.clone().addScaledVector(d,.02+.1*((i/3|0)/9)).add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.045)):V(Math.cos(i*2.1)*.1,.23+rnd()*.05,Math.sin(i*2.1)*.1-.01);q.setFromEuler(e.set(rnd()*6,rnd()*6,rnd()*6));const s=.034+rnd()*.018;im.setMatrixAt(i,new THREE.Matrix4().compose(pos,q,V(s,s,s)));im.setColorAt(i,new THREE.Color().setHSL(.25+rnd()*.05,.52,.2+rnd()*.14))}g.add(im);im.frustumCulled=false}
/* взгляд: цель в мире → поворот головы + остаток глазами */
const tmp=V(),AIM={};const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function gaze(p,tgt,o={}){const eye=V(p.position.x,p.position.y+1.58,p.position.z);const d=tgt.clone().sub(eye);const yaw=wrap(Math.atan2(d.x,d.z)-p.rotation.y),pit=-Math.atan2(d.y,Math.hypot(d.x,d.z));const h=o.head??.72;const hy=clamp(yaw*h,-1.25,1.25),hp=clamp(pit*.55,-.5,.6);return{ry:hy,rx:hp,lx:clamp((yaw-hy)/.62,-1,1),ly:clamp(-(pit-hp)/.42,-1,1)}}
const mixG=(a,b,k)=>({ry:mix(a.ry,b.ry,k),rx:mix(a.rx,b.rx,k),lx:mix(a.lx,b.lx,k),ly:mix(a.ly,b.ly,k)});
const blink=(k,t)=>{const s=SEED[k];const p=((t+s*1.9)%(2.7+s%1.3));return p<.14?Math.sin(p/.14*PI):0};
const headPos=p=>V(p.position.x,p.position.y+1.6,p.position.z);
/* ---- реквизит ---- */
const bag=new THREE.Group();{const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,map:cv(512,512,(g,w,h)=>{g.fillStyle='#d8c7a2';g.fillRect(0,0,w,h);for(let i=0;i<h;i+=4){g.fillStyle=`rgba(90,70,40,${.05+Math.random()*.08})`;g.fillRect(0,i,w,1.5);g.fillRect(i,0,1.5,h)}g.strokeStyle='#8a5a1e';g.fillStyle='#b9812c';g.lineWidth=7;g.beginPath();g.moveTo(256,440);g.quadraticCurveTo(250,280,262,120);g.stroke();for(let i=0;i<7;i++)for(const s of[-1,1]){g.save();g.translate(256+s*26,150+i*34);g.rotate(s*.55);g.beginPath();g.ellipse(0,0,13,26,0,0,7);g.fill();g.restore()}})});
 const g=mesh((x,y,z)=>rbox(x,y,z,0,-.42,0,.17,.19,.028+.018*ss(-.25,-.55,y)+Math.sin(x*30+y*14)*.004,.025),[-.2,-.64,-.08],[.2,-.2,.08],.008);const p=g.attributes.position,u=[];for(let i=0;i<p.count;i++)u.push(.5+p.getX(i)/.34,(p.getY(i)+.62)/.4);g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));const b=new THREE.Mesh(g,m);bag.add(b);
 for(const s of[-1,1]){const c=new THREE.CatmullRomCurve3([V(-.09,-.25,s*.022),V(-.07,-.1,s*.018),V(-.02,-.005,s*.008),V(.02,-.005,s*.008),V(.07,-.1,s*.018),V(.09,-.25,s*.022)]);bag.add(new THREE.Mesh(new THREE.TubeGeometry(c,30,.007,8),new THREE.MeshStandardMaterial({color:0xb89a66,roughness:.95})))}bag.traverse(o=>{o.castShadow=o.receiveShadow=true});scene.add(bag)}
const LF=[0,0,0].map((_,i)=>{const l=loaf(0,i);l.scale.setScalar(1.25);scene.add(l);return l}); // 0 — батон Вітька, 1 — у пекаря, 2 — упавший
const BL=new THREE.Mesh(new THREE.PlaneGeometry(.52,.24).rotateX(-PI/2),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:cv(128,64,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=Math.hypot((x/w-.5)*2,(y/h-.5)*2);im.data[(y*w+x)*4+3]=215*ss(1,.45,d)}g.putImageData(im,0,0)})}));BL.renderOrder=1;scene.add(BL);
// листва: взрывы при нырках + редкий листопад
const BU=[];const FN=1500,FALL=new THREE.InstancedMesh(cardG,W.leafM,FN);FALL.frustumCulled=false;FALL.castShadow=true;scene.add(FALL);const fs=[...Array(FN)].map(()=>[rnd(),rnd(),rnd(),rnd(),rnd()]);for(let i=0;i<FN;i++)FALL.setColorAt(i,new THREE.Color().setHSL(i<60?.09+rnd()*.06:.25+rnd()*.05,.55,.24+rnd()*.14));
const DIVE0=9.72,DROP=27.9,SCAT=44.35;BU.push([DIVE0+.42,1.45,0,300,1.25]);MEN.forEach((k,i)=>BU.push([DROP+.04+i*.012,HX[k],0,55,.8]));for(const k of MEN)BU.push([POP[k],HX[k],-.1,28,.6]);
const Qx={baker:1.12,vitok:1.98,m1:2.78,m4:3.55,m5:4.3,m3:5.05,m6:5.85,m2:6.6};const LAND={baker:.35,vitok:1.35,m1:2.2,m4:3.0,m5:3.8,m3:4.6,m6:5.4,m2:6.2};Object.keys(Qx).forEach((k,i)=>BU.push([SCAT+.5+i*.05,LAND[k],-.1,110,1.1]));
const M4=new THREE.Matrix4(),QQ=new THREE.Quaternion(),EE=new THREE.Euler();
function leaves(t){let n=0;const put=(x,y,z,a,s,flat)=>{if(flat)QQ.setFromEuler(EE.set(-PI/2+Math.sin(a*7)*.22,Math.sin(a*5)*.22,a*3));else QQ.setFromEuler(EE.set(a*3,a*2.3,a*1.7));M4.compose(V(x,y,z),QQ,V(s,s,s));FALL.setMatrixAt(n++,M4)};
 for(;n<60;){const r=fs[n],T=9+r[4]*6,u=((t+r[3]*T)/T)%1;put(-10+r[0]*18+Math.sin(t*1.3+r[1]*9)*.4+u*1.5,8*(1-u)+.15,-7+r[2]*12+Math.cos(t*1.1+r[0]*9)*.3,t*1.2+r[1]*20,.07)}
 for(const [t0,x,z,c,pw] of BU){const a=t-t0;if(a<0||a>4.5)continue;for(let i=0;i<c&&n<FN;i++){const r=fs[n],an=r[0]*6.28,sp=(.3+r[1]*1.1)*pw,vy=(1.2+r[2]*2.6)*pw,k=2.2,d=(1-Math.exp(-k*a))/k;let y=1.15+r[3]*.3+(vy+1.1)*d-1.1*a;const zz=z+Math.sin(an)*sp*d*1.3+(r[4]-.5)*.7,gr=Math.abs(zz)<.6?1.33:zz<-2.15?.012:.137;const on=y<gr;y=Math.max(y,gr);put(x+Math.cos(an)*sp*d*1.6+(r[3]-.5)*.5+(on?0:Math.sin(a*4+i)*.05),y,zz,on?r[1]*20:a*(2+r[1]*3)+r[1]*20,.055+r[4]*.03,on&&gr<1)}}
 while(n<FN){M4.makeScale(0,0,0);FALL.setMatrixAt(n++,M4)}FALL.instanceMatrix.needsUpdate=true}
/* ---- позы ---- */
const stand=(k,t,o={})=>{const s=SEED[k],b=Math.sin(t*1.7+s)*.004,w=Math.sin(t*.55+s)*.014;return{hip:[w,.845+b,0],hr:[0,0,0],cr:[.03+b*2,Math.sin(t*.4+s)*.03,0],nr:[0,0,0],hs:1,hands:[[.215,-.31,.08],[-.215,-.31,.08]],feet:[{p:[.115,.09,.02]},{p:[-.115,.09,-.02]}],...o}};
const inHedge=(k,t,drop)=>stand(k,t,{hands:[[.235,.285,.25],[-.235,.285,.25]],hq:[[-1.2,0,0],[-1.2,0,0]],elb:[[1,-.6,-.2],[-1,-.6,-.2]]});
const hipPlace=(p,hx,hy,hz,yaw,pitch)=>{p.rotation.set(0,0,0);p.quaternion.setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));p.position.copy(V(hx,hy,hz).sub(V(0,.86,0).applyQuaternion(p.quaternion)))};
// нырок головой в изгородь: u 0..1 полёт, потом ноги торчат и дрыгаются, затем исчезают
function dive(p,k,t,t0,x0,z0,x1,legs,yaw0,h0,e0,low=0){const a=t-t0,kb=ss(0,.13,a);const yaw=yaw0+wrap(Math.atan2(x1-x0,.05-z0)-yaw0)*ss(0,.24,a);if(a<0)return false;const u=clamp(a/.46);const x=mix(x0,x1,u),z=mix(z0,.0,u),y=.97+Math.sin(u*PI*.62)*.95+(u>.55?-(u-.55)*.9:0);const pit=mix(.35,2.75,ss(0,1,u));const out=t0+.46+legs;let yy=y;if(a>.46){const b=t-out;yy=mix(1.42,1.38,ss(0,.3,a-.46))-(b>0?eo(b/.16)*1.3:0)}
 hipPlace(p,x,(u<1?mix(y,1.42,ss(.6,1,u)):yy)-low*(1-kb),z,yaw,pit);const kx=u<1?0:Math.sin(a*17)*.30,ky=u<1?0:Math.cos(a*17)*.16;p.pose({hip:[0,.86,0],hr:[0,0,0],cr:[.12,0,0],nr:[-.3*(1-u),0,0],hs:1,hands:[[.13,.62,.16],[-.13,.62,.16]].map((h,i)=>h.map((q,j)=>mix(h0[i][j],q,kb))),elb:[[1,0,0],[-1,0,0]].map((h,i)=>h.map((q,j)=>mix(e0?e0[i][j]:[(i?-1:1)*.35,-.25,-1][j],q,kb))),feet:u<1?[{p:[.1,.14-.0*u,-.18*u],r:.7},{p:[-.1,.10,-.05-.34*u],r:.7}]:[{p:[.12,.22+ky,kx],r:.6},{p:[-.12,.22-ky,-kx],r:.6}]});
 p.head.set({op:1,wide:1,bu:1});p.visible=!(t>out+.2);return true}
const setG=(P,g,o)=>{P.nr=[g.rx+(P.nr?.[0]||0)*0,g.ry,P.nr?.[2]||0];return{lx:g.lx,ly:g.ly,...o}};
/* ---- режиссура ---- */
const VX=t=>-8.2+1.18*Math.min(t,7.05)+.18*eo(at(t,7.05,7.4));
function people(t){for(const k in PP){const p=PP[k];p.visible=false;p.headG.visible=true;p.rotation.set(0,0,0);p.camo.visible=k==='baker'?t>46:t>14}
 const v=PP.vitok,vanPos=V1.position.clone().add(V(0,1.5,0)),door=V(DOORX,1.45,-2.2);bag.visible=true;
 if(t<9.25){ // идёт по хлеб, слышит мотор, оборачивается НА БУС
  const x=VX(t),d=x+8.2;v.visible=true;v.position.set(x,.12,-1.3);v.rotation.y=PI/2+.95*E(t,7.95,8.5);const wk=1-E(t,6.95,7.35);const G=gait(d,0),S=stand('vitok',t);const P=wk>.02?{...G,hip:[G.hip[0],mix(.845,G.hip[1],wk),0],feet:G.feet.map((f,i)=>({p:[f.p[0],mix(.09,f.p[1],wk),mix(i?.04:-.02,f.p[2],wk)],r:f.r*wk})),hands:G.hands.map((h,i)=>h.map((q,j)=>mix(S.hands[i][j],q,wk)))}:S;
  const ahead=gaze(v,t<6.4?V(x+7,1.45,.6):V(x+4,1.35,2.2)),toVan=gaze(v,vanPos,{head:.8});const k1=E(t,7.25,7.4),k2=E(t,7.75,8.3);const g=mixG(ahead,toVan,k2);if(k2<1)g.lx=mix(g.lx,.95,k1*(1-k2));P.cr=[P.cr[0]-.03*k2,(P.cr[1]||0)*wk+.62*k2,0];P.nr=[0,0,0];const gg=k2>0?mixG(ahead,{...toVan,ry:clamp(toVan.ry-.62,0,1.25)},k2):g;if(k2<1){gg.lx=mix(gg.lx,.95,k1*(1-k2));if(gg!==ahead)gg.ry=mix(gg.ry,0,k1*(1-k2));else gg.ry=mix(ahead.ry,0,k1)}P.hands=P.hands.slice();P.hands[1]=[-.29,-.27+.02*Math.cos(d*5.3),mix(.08,P.hands[1][2],.6*wk)];P.fist=[0,1];
  const f=setG(P,gg,t<7.4?{op:0,sm:1,bl:Math.max(.12,blink('vitok',t)),wide:-.35,bu:.15}:{op:key(t,[[8.1,0],[8.35,.5],[8.8,1]]),wide:E(t,7.5,8.3),bu:E(t,7.5,8.2),bl:t<7.9?blink('vitok',t):0});v.pose(P);v.head.set(f)}
 else if(t<DIVE0){const u=t-9.25,x=.31+u*1.2+u*u*2.36;const z=-1.3+.0*u;v.visible=true;v.position.set(x,.12,z);v.rotation.y=PI/2+.95*(1-E(t,9.25,9.4))-.5*E(t,9.45,9.72);const P=gait(.9+x-.31,E(t,9.25,9.45));const q=E(t,9.25,9.43),S=stand('vitok',t);S.hands[1]=[-.29,-.27,.08];P.hands=P.hands.map((h,i)=>h.map((a,j)=>mix(S.hands[i][j],a,q)));P.elb=[1,-1].map((s,i)=>[.6*s,-.2,-1].map((a,j)=>mix([.35*s,-.25,-1][j],a,q)));P.fist=[t>9.33,t>9.33];v.pose(P);v.head.set({op:1,wide:1,bu:1})}
 else if(t<14){const G=gait(.9+1.085,1);dive(v,'vitok',t,DIVE0,1.395,-1.3,1.55,.75,PI/2-.5,G.hands,G.elb)};
 // сумка: в руке → падает на тротуар
 if(t<9.25){v.updateMatrixWorld(true);const h=v.hands[1].localToWorld(V(-.0,-.085,0));bag.position.copy(h);bag.rotation.set(0,-.6,Math.sin(VX(t)*5.3)*.10*(1-E(t,7,7.5)))}
 else{const a=t-9.25,th=PI/2*Math.pow(at(t,9.46,9.84),1.7),y=Math.max(.84-4.9*a*a,.12+.62*Math.cos(th)+.035*Math.sin(th));bag.rotation.set(-th,mix(-.6,.25,th/1.571),0);bag.position.set(.4,y,-1.02-.62*Math.sin(th))}
 if(t>=14&&t<36.2){ // из кустов: все смотрят на бус / на дверь / друг на друга
  const drop=(k)=>{const h=1.02;if(t<DROP+.02){const u=k==='vitok'?E(t,POP[k],POP[k]+1.3):back(at(t,POP[k],POP[k]+.24));return mix(h,.2,u)}const d=eo(at(t,DROP+MEN.indexOf(k)*.015,DROP+.16));if(t<33.6)return mix(.2,h,d);const j=MEN.indexOf(k)*.07;return mix(h,.2-.03*E(t,34.9,35.3),E(t,33.45+j,34.15+j))};
  for(const k of MEN){const p=PP[k];const dr=drop(k);p.visible=dr<1.0;if(!p.visible)continue;p.position.set(HX[k],.12-dr,0);p.rotation.y=PI;const P=inHedge(k,t,dr);
   let tg=gaze(p,V(HX[k]*.6+.3,1.75,-2.3)),f={bl:blink(k,t),wide:.35,bu:.55,ba:0};
   const a=gaze(p,V(3.0,1.5,-2.4)),b=gaze(p,V(-1.9,1.6,-2.4)),dg=gaze(p,door);
   const nose=gaze(p,V(3.6,1.5,-2.4));if(t<21.1){ // Вітьок: осматривает бус от носа до кормы, потом замечает соседа
    if(k==='vitok'){tg=mixG(a,b,key(t,[[17.25,0],[17.5,1],[18.35,1],[18.75,0]]));const n=gaze(p,V(HX.m1,1.55,-.35),{head:.8});if(t>19.05)tg=mixG(tg,n,E(t,19.2,19.7)*(1-E(t,20.35,20.6)));f.wide=.45+.55*E(t,18.9,19.1)*(1-E(t,20,20.3));f.op=t>19.15&&t<19.9?.25:0;f.bl=t>17.25&&t<17.5||t>18.45&&t<18.62?1:t>19?0:f.bl}
    if(k==='m1'){const n=gaze(p,V(HX.vitok,1.55,-.35),{head:.8});tg=mixG(nose,n,E(t,19.3,19.85)*(1-E(t,20.35,20.6)))}
    const nod=t>19.95&&t<20.4?Math.sin((t-19.95)/.45*PI)*.18:0;tg.rx+=nod*(k==='vitok'||k==='m1'?1:0);f.sm=-.5}
   else{const w=Math.sin(t*.9+SEED[k]*3);tg=mixG(tg,w>0?a:b,.35*Math.abs(w));if(t<POP[k]+.5){f.wide=1;f.bu=1}
    const c=E(t,24.85+SEED[k]*.012,25.0+SEED[k]*.012);tg=mixG(tg,dg,c);f.wide=mix(f.wide,1,c);f.bu=mix(f.bu,1,c);f.op=t>26.4?(t>27.3?.75:.25):0;if(c>.5)f.bl=0;f.sm=c>.5?-.5:0}
   if(t>33.5){const bk=gaze(p,V(1.08,1.3,-1.4),{head:.75});tg=bk;const h=E(t,35.0,35.5);f={bl:t<35?blink(k,t):0,wide:.9-.7*h,bu:1-.4*h,op:h>.5?.5:0,sm:h>.5?1:0}}
   const e=setG(P,tg,f);p.pose(P);p.head.set(e)}}
 // пекарь
 const bk=PP.baker;if(t>28.6&&t<SCAT+.3){bk.visible=true;const s=E(t,30.6,31.7);const x=mix(-.2,DOORX,E(t,29.35,30.3))+.1*s,z=mix(-3.1,-1.72,E(t,30.2,31.7)),y=mix(.53,.12,E(t,31.05,31.45));bk.position.set(x,y,z);const q=E(t,36,36.2);bk.rotation.y=PI/2*q+1.0*E(t,43.0,43.45)+1.15*(1-E(t,30.0,30.35))-.42*E(t,36.6,37.1)*(1-E(t,38.5,39));
  const st=E(t,30.2,31.7),side=t<30.3,G=gait(side?x+.2:z+3.1,0),S=stand('baker',t);const wk=side?Math.sin(at(t,29.35,30.3)*PI)**.5:st<1?Math.sin(at(t,30.3,31.7)*PI):0;const duck=.0+.42*E(t,29.65,30.1)*(1-E(t,31.0,31.6));const P={...S,hip:[0,.845-duck*.62,-duck*.12],cr:[S.cr[0]+duck*1.05,0,0],feet:S.feet.map((f,i)=>({p:[f.p[0],mix(.09,G.feet[i].p[1],wk),mix(f.p[2],G.feet[i].p[2],wk)],r:G.feet[i].r*wk}))};
  let tg=gaze(bk,V(.7,1.2,.0)),f={bl:blink('baker',t),sm:.5,bu:.2};
  const hold=[[.10,-.02,.33],[-.13,-.02,.33]];P.hands=S.hands.map((h,i)=>h.map((a,j)=>mix(a,hold[i][j],E(t,29.4,30))));P.hq=[[-.9,0,.4],[-.9,0,-.4]];
  if(t>31.8&&t<36){const w=key(t,[[31.8,0],[32.05,-1],[32.5,-1],[32.8,1],[33.25,1],[33.7,0]]);tg=gaze(bk,V(1.1+w*2.4,1.45,.1));f={bl:0,bu:.5+.5*E(t,33.95,34.3),wide:.7*E(t,33.95,34.3),sm:t>35.2?1:0,op:t>34&&t<34.9?.5:0}}
  if(t>=36){tg=gaze(bk,V(1.98,1.7,-1.32),{head:.8});f={bl:blink('baker',t),sm:1,bu:.4,op:t>37&&t<37.6?.25:0};const g=E(t,37.0,37.6)*(1-E(t,38.2,38.8));P.hands=[[mix(.12,.08,g),mix(-.06,.0,g),mix(.3,.46,g)],[mix(-.12,-.08,g),mix(-.06,.0,g),mix(.3,.46,g)]];if(t>38.4){const r=E(t,38.4,39);P.hands=P.hands.map((h,i)=>h.map((a,j)=>mix(a,S.hands[i][j],r)));P.hq=null}
   if(t>43.0){const n=gaze(bk,SEE2(),{head:.8});const c=E(t,43.0,43.45);P.cr=[.03,-.75*c,0];tg=mixG(tg,{...n,ry:clamp(n.ry+(n.ry>0?-1:1)*.75,-1.25,1.25)},c);if(n.ry>0){P.cr[1]=.75*c}f={wide:c,bu:c,op:c>.6?.5:0,sm:0}}}
  const e=setG(P,tg,f);bk.pose(P);bk.head.set(e)}
 // очередь
 if(t>=36.2&&t<SCAT+.6)MEN.forEach((k,i)=>{const p=PP[k];p.visible=true;p.position.set(Qx[k],.12,-1.32+Math.sin(SEED[k]*5)*.07);p.rotation.y=-PI/2;const P=stand(k,t);const lean=Math.sin(SEED[k]*7)*.5;let tg=i===0?gaze(p,V(1.12,1.7,-1.72),{head:.8}):gaze(p,V(1.5,1.3,i%2?-1.9:-2.2),{head:.8});if(i&&i%2)P.cr=[.03,0,.10*Math.sin(t*.8+i)];let f={bl:blink(k,t),sm:i%3===2?0:.5,bu:.2};
  if(i===0){const g=E(t,37.3,37.75),h=E(t,38.0,38.7);P.hands=P.hands.map((q,j)=>{const s=j?-1:1;const r=[s*.09,.02,.44],c=[s*.075,.075,.20];return q.map((a,n)=>mix(mix(a,r[n],g),c[n],h))});P.hq=[[-.9,0,.4],[-.9,0,-.4]];const sm=E(t,38.7,39.1)*(1-E(t,40.2,40.6));tg=mixG(tg,gaze(p,V(1.72,1.4,-1.32)),E(t,37.4,37.8)*.8);tg.rx+=sm*.12;f={bl:sm>.5?1:blink(k,t),sm:1,bu:.5,op:t>39.9&&t<43?.5:0}}
  if(t>43.0+i*.03){const c=E(t,43.05+i*.03,43.3+i*.03);tg=mixG(tg,gaze(p,SEE2(),{head:.85}),c);f={wide:c,bu:c,op:c>.6?(i%2?.5:.75):0,sm:0}}
  const cr=E(t,SCAT+(i+1)*.045-.17,SCAT+(i+1)*.045);P.hip=[P.hip[0],P.hip[1]-.17*cr,-.05*cr];P.cr=[(P.cr?.[0]||0)+.35*cr,P.cr?.[1]||0,P.cr?.[2]||0];const e=setG(P,tg,f);p.pose(P);p.head.set(e)});
 if(t>=SCAT)Object.keys(Qx).forEach((k,i)=>dive(PP[k],k,t,SCAT+i*.045,Qx[k],k==='baker'?-1.72:-1.32,LAND[k],.55+(i%3)*.12,k==='baker'?PI/2+1:-PI/2,k==='vitok'?[[.075,.075,.2],[-.075,.075,.2]]:[[.215,-.31,.08],[-.215,-.31,.08]],null,k==='baker'?0:.17));
 // батоны
 LF.forEach(l=>l.visible=false);BL.visible=false;const hold=(l,p,dz=.0)=>{p.updateMatrixWorld(true);const a=p.hands[0].localToWorld(V(0,-.06,0)),b=p.hands[1].localToWorld(V(0,-.06,0));l.position.copy(a).add(b).multiplyScalar(.5);l.position.y+=.045;const d=a.clone().sub(b);l.rotation.set(0,Math.atan2(-d.z,d.x),0);l.visible=true};
 if(t>28.6&&t<37.5)hold(LF[1],bk);if(t>=37.5&&t<SCAT+.02){hold(LF[0],PP.vitok);if(t<37.92){const l=LF[0],p=l.position.clone(),ry=l.rotation.y;hold(l,bk);const k=E(t,37.5,37.92);l.position.lerp(p,k);l.rotation.y+=wrap(ry-l.rotation.y+PI/2)%PI*0+Math.atan(Math.tan(ry-l.rotation.y))*k}}
 if(t>=SCAT+.02){const l=LF[2];l.visible=true;const a=t-SCAT-.02;const y=Math.max(.163,1.17+3.0*a-4.9*a*a),q=ss(.25,.85,a);l.position.set(mix(1.74,1.72,q),y,mix(-1.36,-.86,q)-.30*Math.sin(PI*at(a,0,.85)));l.rotation.set(0,mix(-1.571,-.75-PI*2,at(a,0,.85)),Math.sin(at(a,0,.85)*PI*2)*.25);l.position.y+=.022*E(t,48.36,48.5);
  if(t>47.6){const h=PP.vitok;h.visible=t<49.25;h.headG.visible=false;h.position.set(1.52,-.85,-.36);h.rotation.set(0,PI,0);const r=key(t,[[47.65,0],[48.15,1],[48.55,1],[49.2,0]]);const wz=mix(-.42,-.86,r),grab=t>48.32;h.pose(stand('vitok',t,{hs:0,hip:[0,.84,0],hands:[[.25,.95,.05],[-.2,1.155-.03*E(t,48.1,48.3),-wz-.36]],elb:[null,[-1,.5,-.3]],fist:[0,grab]}));if(t>48.5)l.position.z=wz;l.visible=t<49.2}
  BL.visible=l.visible&&a>.84;BL.position.set(l.position.x,.1235,l.position.z);BL.rotation.y=l.rotation.y;}
}
/* ---- камеры: [t0, fn(t,u) → {p,l,f,foc,a,fill}] ---- */
const row=(u)=>({p:V(-3.95+u*.05,1.80,-1.0),l:V(1.2,1.46,.36),f:35,foc:4.2,a:.005,fill:.9});
const SH=[
 [0,(t,u)=>{const x=VX(t);return{p:V(x+3.0-u*.1,1.42,-2.15),l:V(x,1.10,-1.36),f:40,foc:3,a:.012,fill:1.3}}],
 [3.6,(t,u)=>{const v=V1.position,k=E(t,4.9,6.4);return{p:V(-10.2,.75,-1.35),l:V(-13,2.6,-26).lerp(V(v.x,1.3,v.z),.25+.55*k),f:40,foc:Math.max(4,Math.hypot(v.x+10.2,v.z+1.35)-2),a:.006,fill:.9}}],
 [6.4,(t,u)=>({p:V(2.25-u*.06,1.6,-1.08),l:V(.3,1.5,-1.47),f:40,foc:mix(1.85,1.75,u/3),a:.010,fill:1.2})],
 [8.25,(t,u)=>({p:V(-.45+u*.05,1.58,-3.15+u*.08),l:V(.3,1.44,-1.3),f:38,foc:1.95,a:.009,fill:1.1})],
 [9.25,(t,u)=>({p:V(.78+u*.18,1.55,-6.7),l:V(.95+u*.18,1.12,-.8),f:42,foc:5.6,a:.006,fill:.9})],
 [11.1,(t,u)=>({p:V(7.4-u*.1,1.35,-1.15),l:V(mix(.2,.6,E(t,11.4,13.4)),1.12,mix(-2.35,-3.0,E(t,11.4,13.4))),f:mix(36,46,E(t,11.4,13.4)),foc:6,a:.006,fill:.9})],
 [14.4,(t,u)=>({p:V(.55,1.66,-1.98),l:V(1.2,1.5,.0),f:33,foc:1.95,a:.012,fill:1.1})],
 [18.45,(t,u)=>({p:V(1.55,1.66,-2.08),l:V(1.55,1.5,0),f:54,foc:1.95,a:.010,fill:1.1})],
 [21.1,(t,u)=>row(u)],
 [25.4,(t,u)=>({p:V(2.45-u*.05,1.62,-.78),l:V(1.32,1.38,-2.3),f:46,foc:1.9,a:.006,fill:.8})],
 [27.1,(t,u)=>row(u+4)],
 [28.75,(t,u)=>({p:V(1.0,2.02-.02*u,2.9-u*.06),l:V(1.02,1.45,-2.25),f:33,foc:mix(5.1,4.6,E(t,30.5,31.7)),a:.010,fill:.9})],
 [33.4,(t,u)=>({p:V(-3.4+u*.05,1.85,-1.05),l:V(1.2,1.44,-.82),f:54,foc:4.2,a:.005,fill:.9})],
 [36.2,(t,u)=>({p:V(-1.55+u*.05,2.0,-.15),l:V(1.9,1.28,-1.42),f:52,foc:3.7,a:.006,fill:1.1})],
 [40.6,(t,u)=>{const v=V2.position,k=E(t,41.8,43);return{p:V(-10.2,.75,-1.35),l:V(-13,2.6,-26).lerp(V(v.x,1.3,v.z),.25+.55*k),f:mix(38,27,E(t,41.3,42.6)),foc:Math.max(4,Math.hypot(v.x+10.2,v.z+1.35)-2),a:.006,fill:.9}}],
 [42.75,(t,u)=>({p:V(-1.3+u*.08,1.98,-.12),l:V(1.85,1.3,-1.45),f:54,foc:3.6,a:.006,fill:1.1})],
 [44.28,(t,u)=>({p:V(-1.15,1.86,1.3),l:V(2.35,1.34,-1.2),f:42,foc:4,a:.005,fill:1.1})],
 [45.35,(t,u)=>({p:V(-9.4,1.95,-.95),l:V(-1.0,.95,-2.3),f:42,foc:6.5,a:.005,fill:.6})],
 [47.5,(t,u)=>({p:V(3.05-u*.04,.62,-1.85),l:V(1.62,.42,-.75),f:40,foc:1.85,a:.008,fill:.9})]];
function camera(t){let i=0;while(i<SH.length-1&&t>=SH[i+1][0])i++;const s=SH[i],o=s[1](t,t-s[0]);cam.position.copy(o.p).add(V(Math.sin(t*.9)*.006,Math.sin(t*1.3)*.005,Math.cos(t*.7)*.006));const l=o.l.clone().add(V(Math.sin(t*.8)*.006,Math.cos(t*1.1)*.006,0));cam.fov=o.f;cam.lookAt(l);C.lens(o.foc,o.a);C.fill.intensity=o.fill;C.fill.position.copy(cam.position).add(V(0,1.6,0));C.fill.target.position.copy(l);C.fill.target.updateMatrixWorld()}
window.frame=(t,q)=>{t=Math.min(t,49.99);const s1=SV1(t),s2=SV2(t);const nod=(t0)=>{const a=t-t0;return a>0&&a<2?.022*Math.exp(-3.2*a)*Math.sin(a*9+.6):0};setVan(V1,s1,t>12.6&&t<13.5?.016*E(t,12.6,13.3):nod(13.5));setVan(V2,s2,t>46.2&&t<46.9?.016*E(t,46.2,46.8):nod(46.9));V1.visible=t>3;V2.visible=t>39.9;
 V1.hl.value=t<14.1?1:0;V2.hl.value=1;V1.setDoor(key(t,[[26.0,0],[26.75,.24],[28.7,.24],[29.9,1]]));V1.setInside(E(t,28.7,29.0));V1.lamp.intensity=3.2*E(t,28.7,29.2);V1.sign.rotation.z=.10*Math.sin(t*4.5)*Math.exp(-Math.max(0,t-29.9)*.35)*(t>28.7?1:0);
 people(t);leaves(t);W.uT.value=t;const S=W.uS.value;S.forEach(v=>v.set(0,0,2));const pulse=(t0,d)=>t>t0?Math.exp(-(t-t0)/d):0;S[0].set(1.45,.03*pulse(DIVE0+.44,.6)+.006*(t>13.6&&t<14.4?1:0),1.6);if(t>14&&t<DROP)MEN.forEach((k,i)=>S[i+1].set(HX[k],.022*pulse(POP[k]-.05,.25),2.6));else if(t<SCAT&&t>=DROP)S[1].set(1,.025*pulse(DROP,.35)+.012*(t>33.5?pulse(33.6,.8):0),.25);else if(t>=SCAT)S[1].set(3,.03*pulse(SCAT+.5,.8)+(t>46?.0015:0),.3);if(t>47.6&&t<49.3)S[2].set(1.6,.008*Math.sin((t-47.6)/1.7*PI),2.2);
 const cx=t>3.6&&t<6.4||t>40.6&&t<42.75?[-12,-12,19]:[1,-2,15];C.setSun(...cx);
 camera(t);const c=window.OV;if(c){cam.position.set(...c.slice(0,3));cam.lookAt(...c.slice(3,6));cam.fov=c[6]||40;C.lens(c[7]||5,0);C.fill.position.copy(cam.position)}return C.render(t,(1-at(t,49.5,49.95)),q)};window.ready=true;
