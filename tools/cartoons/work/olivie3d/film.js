// «Олів'є» — ювелірне пограбування навпаки. t → кадр.
import * as THREE from 'three';import {core} from '../hlib3d/core.js';import {world,CANH} from './set.js';import {person} from '../hlib3d/people.js';import {ss,mix,clamp} from '../hlib3d/sdf.js';import {rnd} from '../hlib3d/world.js';
import {PI,at,E,key,mono,gaze,mixG,blink,act} from '../hlib3d/act.js';import {STAND,WALK,SIT,lerpQ,norm,place,loc,reach,hand,mover,speed,turn} from '../hlib3d/rig.js';import {director} from '../hlib3d/room.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const C=core({world,sd:[.3,1,.45],sunCol:0xffe0b8,sunI:.0,hemi:[0xffe9cc,0x3a2a22,.52],fog:[0x100c0a,.004],sky:[[.03,.03,.04],[.01,.01,.02],0,0],env:[0,-1.7,-1],envI:.55,ex:1.12,bloom:[.32,.55,1.25]});const {scene,cam,W:S}=C;window.C=C;
const DUR=48;
const mk=o=>{const p=person({neck:-.05,...o});scene.add(p);return p};
const dad=mk({key:'od',tone:0xe0a27c,stub:.8,hat:'beanie',hatCol:0x2f5a86,hairCol:0x3a2618,eye:0x4a6a3a,top:'jacket',topCol:0xb8622a,pantCol:0x3a5276,shoeCol:0x5a3a24,w:1.08,belly:.55,chub:1.08,nose:1.2,must:1.0});
const mum=mk({key:'om',tone:0xeab795,stub:0,hairCol:0x7a2e1a,bun:1,eye:0x3a6a8a,top:'jacket',topCol:0x8a2a5a,pantCol:0x2c2e38,jeans:false,shoeCol:0x3a2028,w:.96,jaw:.92,nose:.9,chub:1.04});
const son=mk({key:'os',tone:0xf0c0a0,stub:0,hat:'beanie',hatCol:0x3fa04a,pom:0xffffff,hairCol:0x9a6a34,eye:0x4a80b0,top:'hoodie',topCol:0xe0b020,pantCol:0x3a5a86,shoeCol:0xd84030,w:.95,jaw:.9,nose:.7,chub:1.06});son.scale.setScalar(.76);
const G=[0,1].map(i=>mk({key:'og'+i,tone:i?0xc98a62:0xe2a684,stub:1,hair:false,brow:0x1a120c,shades:1,top:'suit',topCol:0x15161a,pantCol:0x15161a,jeans:false,shoeCol:0x0c0c0e,w:1.2,belly:.05,jaw:1.22,chub:1.08,nose:1.1,must:i?1.2:0,mustCol:0x1a120c}));
const jew=mk({key:'oj',tone:0xe6ae8c,stub:.3,hairCol:0xd6d2ca,brow:0xc8c4ba,glasses:1,must:1.1,mustCol:0xd6d2ca,top:'tux',topCol:0x1f5a44,bow:0xc79a4a,pantCol:0x2a2a30,jeans:false,shoeCol:0x1a1a1c,w:.92,nose:1.4});
const con=mk({key:'oc',tone:0xf0c4a8,stub:.05,hairCol:0x1a1614,glove:0xf4f4f2,must:.8,mustCol:0x1a1614,top:'tux',topCol:0x121318,pantCol:0x121318,jeans:false,shoeCol:0x08080a,w:.9,jaw:.95,nose:1.25});
const cas=mk({key:'ok',tone:0xe9b594,stub:0,hairCol:0xd8b060,bun:1,glasses:1,eye:0x5a7a9a,top:'tux',topCol:0x5c0d1c,bow:0xc79a4a,pantCol:0x1a1a20,jeans:false,shoeCol:0x0c0c0e,w:.94,jaw:.9,nose:.9});
const ALL=[dad,mum,son,...G,jew,con,cas];
const CR=S.canRest,top=V(CR.x,CR.y+CANH*.6,CR.z);
/* ---- хронологія ---- */
const T={in0:3.2,pov:6.4,cav:8.4,cav2:10.8,saw:13,mac:15.4,dadS:16.8,buy:18.6,rec:23.6,out:27.6,home:32.2,cut:35,face:37.4,corn:40.2,sad:42.4,end:45};
const shopOn=t=>t<T.home;
const zD=mono([[2.6,5.2],[3.2,4.6],[5.6,1.35],[6.0,1.2],[9,1.2]]),zM=mono([[2.6,5.5],[3.2,4.9],[5.6,1.55],[6.0,1.42],[9,1.42]]),zS=mono([[2.6,5.0],[3.2,4.4],[5.5,1.0],[5.9,.88],[9,.88]]);
const out=mono([[27.0,.72],[27.6,1.0],[32.2,3.3],[33,3.7]]);
const lead=(s,t,w,o={})=>({bl:blink(s,t),...o});
function update(t){S.shop.visible=shopOn(t);S.home.visible=!shopOn(t);ALL.forEach(p=>p.visible=false);S.cav.visible=S.box.visible=shopOn(t);S.knife.visible=S.tw.visible=S.slice.visible=S.card.visible=shopOn(t);S.opener.visible=t>T.home;S.spoon.visible=t>=T.end-.7;S.spK.visible=true;
 const put=(p,Q,g,f)=>{p.visible=true;act(p,Q,g,f)};
 /* охорона біля вітрини */
 if(shopOn(t)&&t<T.out){const pr=E(t,T.buy+.35,T.buy+.75)*(1-E(t,T.buy+1.35,T.buy+1.75));G.forEach((p,i)=>{const s=i?1:-1;place(p,s*1.42,0,-1.35,0+s*-.12);let Q=STAND(i*2+1,t);Q.hands=[[.075,.80,.235],[-.075,.79,.20]];Q.hq=[[0,0,.6],[0,0,-.6]];Q.feet=[{p:[.17,.09,.02],r:0,ku:0},{p:[-.17,.09,0],r:0,ku:0}];Q.hip[1]=.835;const w=i?1:0;const pad=V(s*1.02,1.135,-1.78);
   Q=reach(p,Q,w,V(s*1.34,1.095,-.985),pr,[.15,0,0],0);if(pr>0)Q.cr=[.02+.10*pr,0,0];
   let tg=t<T.cav?(t>3.2?V(0,1.45,zD(t)):V(s*-.2,1.5,3)):t>T.buy?V(0,1.25,-1):V(0,1.5,2);let g=gaze(p,tg);if(t>T.buy+.2&&t<T.buy+1.5)g=mixG(g,gaze(p,V(-s*1.42,1.6,-1.35)),E(t,T.buy+.15,T.buy+.4)*(1-E(t,T.buy+.6,T.buy+.8)));put(p,Q,g,{sm:-.4,ba:.2,nod:t>T.buy&&t<T.buy+.6?.12*Math.sin(at(t,T.buy+.3,T.buy+.55)*PI):0})})}
 /* родина */
 if(t<T.cav&&t>2.6){const aw=E(t,5.7,6.2);[[dad,zD,-.05,.3],[mum,zM,.62,1.7],[son,zS,-.62,2.9]].forEach(([p,m,x,s])=>{place(p,x,0,m(t),PI+x*.25*aw);const k=p===son?1/.76:1;let Q=mover(s,t,u=>-m(u),k);if(p===mum)Q.hands=Q.hands.map((h,i)=>{const w=[i?-.06:.06,1.22,.22];return h.map((v,j)=>mix(v,w[j],aw))});const lk=t<4.7?V(x*3+(x?0:1.5)*Math.sin(t*2),1.7,-3):top;const g=mixG(gaze(p,lk),gaze(p,top),E(t,4.6,5.1));put(p,Q,g,{bl:t>5.7?0:blink(s,t),op:mix(0,p===son?.75:.5,aw),wide:.9*aw,bu:.9*aw,sm:0})})}
 /* ікра */
 S.cav.position.set(-2.82,.975,.2);S.cav.rotation.set(0,PI/2,0);
 if(t>=T.cav&&t<T.saw){const up=E(t,T.cav+.3,T.cav+1.1),off=E(t,T.cav2+1.0,T.cav2+1.6);const cy=mix(.965,1.20,up),cx=mix(-2.90,-2.80,up)-.42*off;S.cav.position.set(cx,cy,.2);place(con,-3.58+.14*up-.10*off,0,.2,PI/2);let Q=STAND(3,t);Q.cr=[.05+.16*up*(1-off),0,0];for(const i of[0,1])Q=reach(con,Q,i,V(cx-.11,cy+.02,.2+(i?1:-1)*.165),1,[0,0,0],0,[(i?-1:1)*.9,-.5,-.4]);const f0=V(-2.05,1.5,.2);put(con,Q,mixG(gaze(con,V(cx,cy+.1,.2)),gaze(con,f0),E(t,T.cav+1.1,T.cav+1.4)),{bl:blink(3,t),sm:t>T.cav2+.9?-.5:.5,ba:t>T.cav2+.9?.5:0,bu:t<T.cav2+.9?.4:0,nod:off*-.08});
  const ln=E(t,T.cav+1.4,T.cav+2.2)*(1-.8*E(t,T.cav2+1.2,T.cav2+1.8));place(mum,-1.98,0,.2,-PI/2);let M=STAND(1.7,t);M.hip=[0,.84,-.07*ln];M.hr=[.18*ln,0,0];M.cr=[.05+.34*ln,0,0];M.hands=[[.06,1.13+.02*ln,.30],[-.06,1.13+.02*ln,.30]];M.hq=[[-.6,0,.4],[-.6,0,-.4]];const cw=S.cav.position.clone().add(V(0,.11,0));const sad=E(t,T.cav2+1.3,T.cav2+1.7);put(mum,M,gaze(mum,cw),{bl:t>T.cav2+.1&&t<T.cav2+.9?1:blink(1.7,t),op:sad>.3?0:t>T.cav2?.0:.25,sm:mix(.8,-1,sad),bu:mix(.7,.3,sad),wide:.4*(1-sad)});
  place(son,-1.95,0,.88,-PI/2-.5);let K=STAND(2.9,t);put(son,K,gaze(son,cw),{bl:blink(2.2,t),op:.25,sm:.2-.8*sad,wide:.5});}
 /* ковбаса */
 {const sc=S.saus.position,face=V(sc.x,sc.y+.074,sc.z+.03),cutZ=sc.z+.028;const saw=t<T.mac?.055*Math.sin(t*9)*(t>T.saw?1:0):0,dn=clamp((t-T.saw-.2)/2.1);const ky=sc.y+.115-.085*dn+.022,pans=V(sc.x-.02,sc.y+.0865,sc.z+.52);
  S.knife.position.set(sc.x+.17+saw,ky,cutZ);S.knife.rotation.set(0,PI/2,0);S.knife.visible=t>=T.saw-.1&&t<T.mac;S.scM.map=S.scM.emissiveMap=S.scT[t>T.mac+.75?1:0];
  const lift=E(t,T.dadS+.0,T.dadS+.55),hold=V(sc.x-.40,1.43,sc.z+.21);const drop=at(t,T.mac+.1,T.mac+.6);S.slice.visible=t>=T.mac&&t<T.buy;S.tw.visible=t>=T.mac-.05&&t<T.buy;
  if(t<T.dadS){S.slice.position.set(pans.x,pans.y+.16*(1-ss(0,1,drop)),pans.z);S.slice.rotation.set(0,0,mix(1.1,0,drop)*(drop<1?1:0));S.tw.position.copy(S.slice.position).add(V(.045,.012+.10*E(t,T.mac+.65,T.mac+1.0),.05));S.tw.rotation.set(-.5,.7,0,'YXZ')}else{S.slice.position.set(hold.x,hold.y-.03+.003*Math.sin(t*3),hold.z);S.slice.rotation.set(0,0,PI/2-.10);S.tw.position.copy(S.slice.position).add(V(.06,.032,-.025));S.tw.rotation.set(-.45,1.95,0,'YXZ')}
  if(t>=T.saw-.05&&t<T.buy){place(jew,3.52,0,.28,-PI/2);let Q=STAND(4,t);const ln=t<T.dadS?1:1-lift;Q.cr=[.10+.20*ln,0,0];Q.hr=[.10*ln,0,0];
   if(t<T.mac){Q=reach(jew,Q,1,S.knife.position.clone().add(V(.07,.065,-.02)),1,[0,0,0],1,[-.8,-.1,-.6]);Q=reach(jew,Q,0,V(sc.x+.10,sc.y+.15,sc.z-.15),1,[0,0,0],0,[.9,-.3,-.4])}else{S.tw.updateMatrixWorld(true);const h=S.tw.localToWorld(V(0,0,.06)).add(V(.06,.055,.0));Q=reach(jew,Q,1,h,1,[-1.0,0,0],1,[-.8,-.5,-.3]);Q=reach(jew,Q,0,V(sc.x+.22,sc.y+.06,sc.z-.05),1,[-1.2,0,0],0)}
   const lk=t<T.mac?face:t<T.dadS?pans:S.slice.position;put(jew,Q,mixG(gaze(jew,lk),gaze(jew,V(1.95,1.55,.2)),E(t,T.dadS+.6,T.dadS+.9)),{bl:t<T.mac?.25:blink(4,t),ba:t<T.mac?.6:0,sm:t>T.dadS+.5?.8:-.2,bu:t>T.dadS+.5?.6:0});
   place(dad,1.95,0,.3,PI/2);let D=STAND(.3,t);D.cr=[.12,0,0];D.hands=[[.20,.93,.28],[-.20,.93,.28]];D.hq=[[-1.2,0,0],[-1.2,0,0]];const gl=t>T.dadS+1.0;put(dad,D,gaze(dad,t<T.mac?face:t<T.dadS?pans:S.slice.position),{bl:gl?blink(.3,t):0,op:t>T.dadS?(t<T.dadS+1.0?.5:0):.25,wide:t>T.dadS?.8:.4,bu:.8,sm:t>T.dadS+1.0?1:0,nod:t>T.dadS+1.0?.10*Math.max(0,Math.sin((t-T.dadS-1.0)*9)):0})}}
 /* купівля горошку */
 const las=t<T.buy+.95?1:t<T.buy+1.15?(Math.sin(t*90)>0?.8:0):0;S.laser.opacity=.75*las*(.9+.1*Math.sin(t*31));S.beams.visible=las>0;S.led.emissiveIntensity=t>T.buy+1.15&&t<T.out+9?0:4;S.pads.forEach(p=>p.sm.emissiveIntensity=t>T.buy+.65&&t<T.buy+2?2.2:.8);
 const dm=E(t,T.buy+1.35,T.buy+2.5);S.dome.position.y=1.072+.75*dm*(1-E(t,T.rec,T.rec+1));S.dome.visible=true;
 let cp=CR.clone(),cq=0;
 if(t>=T.buy&&t<T.rec){const dz=mono([[19.7,.12],[19.9,.09],[20.6,-.39],[20.8,-.42]]);place(dad,0,0,dz(t),PI);const r=E(t,T.buy+2.5,T.buy+3.2),l=E(t,T.buy+3.35,T.buy+4.3);cp=V(0,CR.y+.09*l,-1+.18*l);let D=mover(.3,t,u=>-dz(u));D.cr=[.06+.14*r*(1-l),0,0];D.hr=[.05*r*(1-l),0,0];const sh=.004*Math.sin(t*37)*r;for(const i of[0,1])D=reach(dad,D,i,cp.clone().add(V((i?1:-1)*.098+sh,.075,.105)),r,[-1.25,(i?.45:-.45),0],0,[(i?-1:1)*.5,-1,-.15]);cp.x+=sh*.7;put(dad,D,gaze(dad,t<T.buy+1.2?V(1.0,1.2,-1.3):cp.clone().add(V(0,.05,0))),{bl:l>.5?0:blink(.3,t),op:r>0?.25:0,wide:.7,bu:.9,sm:mix(-.2,1,l)});
  [[mum,.72,-.05,.5,1.7],[son,-.66,-.22,-.5,2.9]].forEach(([p,x,z,a,s])=>{place(p,x,0,z,PI+a*.8);let Q=STAND(s,t);if(p===mum){Q.hands=[[.05,1.21,.20],[-.05,1.21,.20]];Q.hq=[[-2.2,0,.4],[-2.2,0,-.4]]}else{Q.hands=[[.10,1.30,.16],[-.10,1.30,.16]].map(h=>h.map((v,j)=>mix([h[0]*2,.82,.08][j],v,E(t,T.buy+1.2,T.buy+1.6))))}put(p,Q,gaze(p,t<T.buy+1.2?V(0,1.2,-1):cp.clone().add(V(0,.05,0))),{op:l>.6?.5:.25,sm:l>.6?1:0,wide:.8,bu:.8,bl:0})})}
 /* каса */
 {const on=t>=T.rec&&t<T.out,ln=clamp((t-T.rec)/3.7)*7.0+.15;S.rec.visible=on;S.tM.map=S.tM.emissiveMap=S.tT[t>T.rec+1.7?1:0];
  if(on){const P=S.slot,pa=[];const n=S.rec.geometry.parameters.heightSegments,pos=S.rec.geometry.attributes.position,uv=S.rec.geometry.attributes.uv;const curve=s=>{ // s — від щілини до початку стрічки
    const a=.46,b=.82;if(s<.16)return[P.x+s*.95,P.y+.045*Math.sin(s/.16*PI)];const s1=s-.16;const x0=P.x+.152;if(s1<b)return[x0+.012*Math.sin(s1*7+t*3)+.05*Math.sin(s1/b*PI/2),P.y-s1*.985*1.0];const q=s1-b,fx=x0+.05,w=.34,yb=P.y-b*.985;const k=Math.floor(q/w),u=(q/w)%1,dir=k%2?-1:1;const fl=Math.max(.02+k*.012,0);return[fx+(dir>0?u:1-u)*w+.015*Math.sin(k*3.1),fl+.022*Math.sin(u*PI)+(yb>fl+.03&&q<.0001?0:0)+Math.max(0,(yb-.02)*Math.exp(-q*40))]};
    for(let i=0;i<=n;i++){const s=i/n*ln,[x,y]=curve(s);for(let j=0;j<2;j++){const k=i*2+j;pos.setXYZ(k,x,y,P.z+(j-.5)*.082+.02*Math.sin(s*2.3)*clamp(s-.9,0,1));uv.setXY(k,1-j,(s-ln)*-.0+(ln-s)*.45)}}pos.needsUpdate=uv.needsUpdate=true;S.rec.geometry.computeVertexNormals();
   place(cas,-3.58,0,3.1,PI/2);let Q=STAND(5,t);Q.cr=[.10,0,0];const pl=.05*Math.sin(t*8);Q=reach(cas,Q,0,V(P.x+.0+.06*Math.max(0,pl*14),P.y+.13,P.z-.03),1,[-1.1,0,0],0);Q=reach(cas,Q,1,V(-3.02,1.05,2.95),1,[-1.2,0,0],0);put(cas,Q,mixG(gaze(cas,V(P.x+.15,P.y,P.z)),gaze(cas,V(-1.9,1.5,2.75)),E(t,T.rec+1.9,T.rec+2.2)),{bl:blink(5,t),sm:.6,op:t>T.rec+2.1&&t<T.rec+2.8?.25:0,bu:.3});
   const cd=E(t,T.rec+.5,T.rec+1.3),bk=E(t,T.rec+1.9,T.rec+2.4);place(dad,-2.2,0,2.72,-PI/2);let D=STAND(.3,t);const trm=V(-2.62,.97,2.70),cw=trm.clone().lerp(V(-2.44,1.14,2.62),1-cd+bk);cw.x+=.004*Math.sin(t*41);S.card.position.copy(cw);S.card.rotation.set(0,PI/2,-.2);D.cr=[.05+.12*cd*(1-bk),0,0];D=reach(dad,D,1,cw.clone().add(V(.10,.055,0)),1,[0,0,0],1);const ok=E(t,T.rec+1.75,T.rec+2.0);D.hands[0]=[.09,mix(1.0,1.18,1-ok),.18];const down=E(t,T.rec+2.5,T.rec+2.9);
   put(dad,D,mixG(gaze(dad,V(-2.64,.98,2.70)),gaze(dad,V(P.x+.3,mix(.9,.1,E(t,T.rec+2.6,T.rec+3.3)),P.z)),down),{bl:t>T.rec+1.0&&t<T.rec+1.72?.75:0,sm:ok>.5&&down<.4?.8:-.6,op:down>.5?.5:0,wide:down*.9,bu:.8});
   place(son,-1.52,0,3.45,-PI/2-.1);{const K=STAND(2.9,t);put(son,K,gaze(son,V(P.x+.2,mix(1.0,.1,E(t,T.rec+.9,T.rec+2.6)),P.z)),{op:.5,wide:.7,bu:.8,sm:.5,bl:blink(2.9,t)})}place(mum,-1.74,0,2.05,-PI/2+.5);let M=STAND(1.7,t);M.hands=[[.05,1.20,.17],[-.05,1.20,.17]];M.hq=[[-2.2,0,.4],[-2.2,0,-.4]];put(mum,M,gaze(mum,V(P.x+.2,mix(1.0,.1,E(t,T.rec+.8,T.rec+2.4)),P.z)),{op:.5,wide:.9,bu:1,sm:-.3,bl:0});S.card.visible=true;dad.updateMatrixWorld(true);S.card.position.copy(hand(dad,1,V(0,-.115,.012)))}else S.card.visible=false}
 /* винесення: охоронці несуть скляну валізу */
 if(t>=T.out&&t<T.home){const z=out(t),v=speed(out,t);G.forEach((p,i)=>{const s=i?1:-1;place(p,s*.57,0,z,0);const Q=WALK(out(t)+i*.59);reach(p,Q,i?1:0,V(s*.335,.93,z+.02),1,[0,0,0],1,[s*.5,-.2,-1]);const g=gaze(p,V(s*2.2*Math.sin(t*1.3+i),1.6,z+3.2));put(p,Q,g,{sm:-.5,ba:.4})});S.box.position.set(0,.55,z+.02);S.box.rotation.y=0;cp=V(0,.605,z+.02);
  [[dad,-.02,-1.15,.3],[mum,.66,-1.35,1.7],[son,-.66,-1.05,2.9]].forEach(([p,x,dz,s])=>{place(p,x,0,z+dz,0);const k=p===son?1/.76:1,Q=WALK((out(t)+s*.2)*k);put(p,Q,gaze(p,p===son?cp:V(x*2,1.6,z+5)),{sm:p===son?.7:-.1,ba:p===dad?.5:.1,bl:p===dad?.3:blink(s,t)})})}else S.box.visible=false;
 /* дім */
 if(t>=T.home){const cut=clamp((t-T.cut+.6)/2.4),op=E(t,T.face+.5,T.corn-.6);S.canL.intensity=(t<T.face?0:0.2*op)*(1-.85*E(t,T.sad,T.sad+.6));S.lid.rotation.x=-1.95*op;S.corn.visible=true;cp=S.canHome.clone();
  const mn=t<T.cut?-1+at(t,T.home,T.cut+.0)*.0:0;const m=t<T.cut?59:60;const a=(t<T.cut?59+.5*0:60)/60*2*PI;S.mh.rotation.z=-(t<T.cut-.7?59:mix(59,60,E(t,T.cut-.7,T.cut-.55)))/60*2*PI;S.hh.rotation.z=-(11+ (t<T.cut-.6?59/60:1))/12*2*PI;if(((t*8)|0)!==S._f){S.fwD(t);const c=S.fw.image.getContext('2d');if(t>T.cut)for(let k=0;k<4;k++){const T0=1.5,u=((t+k*.41)%T0)/T0,id=Math.floor((t+k*.41)/T0)*7+k*13,x=70+(id*83)%370,y=90+(id*47)%220;c.fillStyle=['#ffd070','#ff6a5a','#7ac8ff','#a8ff9a'][id%4];c.globalAlpha=1-u;for(let i=0;i<46;i++){const r=(20+110*Math.sqrt(u))*(i%2?1:.62),b=i*.273;c.beginPath();c.arc(x+Math.cos(b)*r,y+Math.sin(b)*r+40*u*u,3.4*(1-u)+1,0,7);c.fill()}c.globalAlpha=1}S.fw.needsUpdate=true;S._f=(t*8)|0}
  S.gar.color.setScalar(2.2+1.2*Math.sin(t*3));
  const lt=cp.clone().add(V(0,CANH,0)),sad=E(t,T.sad+.1,T.sad+.8),fin=E(t,T.end+.1,T.end+.6);
  // тато стоїть і відкриває
  place(dad,60,0,-.62,0);let D=STAND(.3,t);D.cr=[.16+.10*(1-op),0,0];D.hr=[.08,0,0];const oa=cut*2*PI*1.0+2.2,pw=cut<1;const rim=lt.clone().add(V(Math.sin(oa)*.0,0.0,0));const jig=pw&&t>T.cut-.6?.012*Math.sin(t*13):0;S.opener.position.set(lt.x-.036+jig,lt.y+.006,lt.z-.012);S.opener.rotation.set(-.28+jig*8,PI+.5,0,'YXZ');
  const hold=t<T.face?1:0;if(t>=T.face){S.opener.position.set(lt.x-.22,.79,lt.z+.10);S.opener.rotation.set(0,.7,PI/2)}const lh=1-E(t,T.sad+.3,T.sad+1.0);const rest=[[.30,.86,.24],[-.30,.86,.24]];D.hands=rest;D.hq=[[-1.3,0,0],[-1.3,0,0]];D=reach(dad,D,0,cp.clone().add(V(.105,.07,-.055)),t<T.face?1:0,[-1.15,.3,0],0,[1,-.4,-.4]);D=reach(dad,D,1,V(lt.x-.11+jig,lt.y+.045,lt.z-.13),hold,[0,0,0],1,[-1,-.3,-.4]);
  S.lid.updateMatrixWorld(true);S.can.position.copy(cp);S.can.updateMatrixWorld(true);D=reach(dad,D,1,S.lid.localToWorld(V(0,0,.082)).add(V(-.055,.03,-.03)),t<T.face?0:1-E(t,T.corn-.55,T.corn-.1),[0,0,0],1,[-1,-.3,-.4]);
  // ложка: одна порція кукурудзи в салатник
  const bw=S.bowl.position.clone().add(V(60,.13,0));if(t>T.end-.7){const k1=E(t,T.end-.4,T.end+.15),k2=E(t,T.end+.45,T.end+1.15),tip=E(t,T.end+1.15,T.end+1.4);const h=V(lt.x-.02,lt.y+.05,lt.z).lerp(bw,k2);h.y+=.12*Math.sin(k2*PI)+.10*(1-k1)+.0*tip-.055*k1*(1-k2)*(1);S.spoon.position.copy(h);S.spoon.rotation.set(-.25,PI-.5,1.9*tip,'YXZ');S.spK.visible=t<T.end+1.27&&t>T.end+.1;S.spoon.updateMatrixWorld(true);D=reach(dad,D,0,S.spoon.localToWorld(V(0,.02,.15)).add(V(.03,.03,-.06)),E(t,T.end-.7,T.end-.35),[0,0,0],1,[1,-.4,-.3])}
  const guard=t>T.sad+1.2?1:0;const gd=mixG(gaze(dad,lt),gaze(dad,V(60.68,1.32,-.55)),E(t,T.end+1.6,T.end+1.9));put(dad,D,mixG(gd,gaze(dad,bw),k01(t,T.end+.4,T.end+1.5)),{bl:sad>.2?blink(.3,t):0,op:t<T.face?0:sad>.4?0:.5*op+.0,wide:mix(.2,.9,op)*(1-sad),bu:mix(.2,1,op)*(1-sad*.5),ba:t<T.face?.4:0,sm:mix(mix(-.2,1,op),-1,sad)+fin*1.2});
  [[mum,59.32,1,1.7],[son,60.68,-1,2.9]].forEach(([p,x,sd,s])=>{const hh=p===son?.62:.47;place(p,x,p===son?0:0,-.72,sd*.12);if(p===son)p.position.y=.0;let Q=p===son?SIT(s,t,.62):SIT(s,t,.47);if(p===son){Q.feet=[{p:[.12,.30,.34],r:.2,ku:.5},{p:[-.12,.30,.34],r:.2,ku:.5}]}const ln=op*(1-sad);Q.hr=[.05+.14*ln,0,0];Q.cr=[.08+.16*ln,-sd*-.12*ln,0];const ty=(.80)/(p.scale.x);Q.hands=[[.17,ty+.02,.32],[-.17,ty+.02,.32]];Q.hq=[[-1.25,0,0],[-1.25,0,0]];p.updateMatrixWorld(true);let g=gaze(p,lt,{eye:p===son?1.38:1.23});if(p===mum)g=mixG(g,gaze(p,V(60,1.55,-.55),{eye:1.23}),E(t,T.sad+1.0,T.sad+1.3)*(1-E(t,T.end+.2,T.end+.5)));if(p===son&&t>T.end)g=mixG(g,gaze(p,bw,{eye:1.38}),E(t,T.end+.4,T.end+.7));put(p,Q,g,{bl:sad>.2?blink(s,t):0,op:t<T.face?.0:sad>.4?(p===mum&&t>T.sad+1.2&&t<T.sad+1.9?.25:0):.5,wide:mix(.3,.9,op)*(1-sad),bu:mix(.4,1,op)*(1-sad*.4),sm:mix(mix(.2,1,op),p===son?-.4:-1,sad)+(p===son?fin*1.4:fin*.8)})});
  G.forEach((p,i)=>{const s=i?1:-1;place(p,60+s*.50,0,-1.52,0);const pk=E(t,T.sad+.9,T.sad+1.5)*(1-E(t,T.end+.2,T.end+.8));let Q=STAND(i*2+1,t);Q.hands=[[.075,.80,.235],[-.075,.79,.20]];Q.hq=[[0,0,.6],[0,0,-.6]];Q.cr=[.03+.20*pk,0,-s*-.10*pk];Q.hr=[.12*pk,0,0];const oth=E(t,T.end+.6,T.end+.9)*(1-E(t,T.end+1.9,T.end+2.2));put(p,Q,mixG(gaze(p,lt),gaze(p,V(60-s*.5,1.62,-1.5)),oth),{sm:-.5,bu:pk*.9,op:0,ba:.2*(1-pk)})})}
 S.can.position.copy(cp);S.can.rotation.y=t>=T.home?0:t>=T.buy?PI/2*0:0;if(t>=T.rec&&t<T.out)S.can.position.copy(V(-2.75,.925,3.62));if(shopOn(t)){S.corn.visible=false;S.lid.rotation.x=0}
 ALL.forEach((p,i)=>{const b=S.blobs[i];b.visible=p.visible;b.position.set(p.position.x,.014+(t<T.home&&Math.abs(p.position.x)<.86&&p.position.z>-2.4?.008:0),p.position.z);b.scale.setScalar(p===son?.75:1)})}
const k01=(t,a,b)=>E(t,a,a+.3)*(1-E(t,b,b+.3));
/* ---- камери ---- */
const c=(p,l,f,foc,a=.004,fill=0)=>({p,l,f,foc,a,fill}),W3=V;
const SH=[
 [0,(t,u)=>c(V(.30-.10*u,1.30,.55-.42*ss(0,3.4,u)),V(0,1.19,-1),27,undefined,.010,.25)],
 [T.in0,(t,u)=>c(V(-.62+.05*u,1.50,-2.75+.05*u),V(.02,1.30,1.2),40,mix(6.6,4.0,ss(0,2.4,u)),.007,.55)],
 [T.pov,(t,u)=>c(V(.36,1.72,4.7-.35*u),V(.0,1.45,-2),52,5.6,.003,.2)],
 [T.cav,(t,u)=>c(V(-1.02,1.58,2.65-.10*u),V(-2.72,1.27,.2),55,2.9,.004,.35)],
 [T.cav2,(t,u)=>c(V(-3.12,1.50,1.42),V(-2.52,1.33,.20),50,1.45,.008,.45)],
 [T.saw,(t,u)=>c(V(2.0,1.50,2.35-.14*u),V(2.98,1.22,.25),38,2.2,.006,.35)],
 [T.mac,(t,u)=>c(V(2.30,1.17,.88),V(2.82,.985,.72),31,.56,.008,.4)],
 [T.dadS,(t,u)=>c(V(2.98-.05*u,1.50,1.14),V(2.18,1.50,.22),50,1.25,.006,.5)],
 [T.buy,(t,u)=>u<1.25?c(V(1.0,1.54,.44-.06*u),V(1.30,1.28,-1.2),46,1.7,.005,.55):u<2.2?c(V(.0,1.55,-3.35+.10*u),V(0,1.30,-.6),44,2.5,.004,.5):c(V(.24,1.44,-2.12+.08*(u-2.2)),V(-.0,1.36,-.6),40,1.35,.007,.6)],
 [T.rec,(t,u)=>u<2.55?c(V(-3.30,1.62,1.75),V(-2.15,1.22,3.0),46,1.6,.005,.5):c(V(-1.45,1.30,5.05-.1*(u-2.55)),V(-2.24,.80,3.2),62,2.2,.003,.45)],
 [T.out,(t,u)=>c(V(.30-.05*u,1.02,out(t)+2.48),V(0,1.10,out(t)-.2),54,2.5,.005,.55)],
 [T.home,(t,u)=>c(V(60.12,1.62,3.2-.12*u),V(60.02,1.25,-.6),50,3.7,.003,.25)],
 [34.1,(t,u)=>c(V(62.0,1.96,-.70-.06*u),V(62.05,1.98,-1.96),34,1.25,.004,.3)],
 [T.cut,(t,u)=>c(V(60.36-.05*u,1.30,.92-.05*u),V(59.99,1.10,-.32),46,1.1,.007,.3)],
 [T.face,(t,u)=>c(V(60.02,1.0,1.05-.10*u),V(60,1.20,-.6),56,1.6,.004,.2)],
 [T.corn,(t,u)=>c(V(60.10,1.28-.05*u,.20-.03*u),V(60,.87,-.135),32,.44,.008,.4)],
 [T.sad,(t,u)=>c(V(60.02,1.14,1.42-.03*u),V(60,1.22,-.7),60,2.1,.003,.35)],
 [T.end,(t,u)=>c(V(60.18,1.42,1.75+.5*ss(1.2,3,u)),V(60.03,1.14,-.5),58,2.3,.003,.3)]];
director(C,SH,{update,dur:DUR,people:ALL,fadeIn:0});
