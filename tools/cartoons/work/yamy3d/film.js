// «Ями» — дорогу відремонтовано. t → кадр.
import * as THREE from 'three';import {core} from '../hlib3d/core.js';import {road,H,BIG} from './road.js';import {car2,CW} from './car2.js';import {sceneSet} from './set.js';
import {person,gait} from '../hlib3d/people.js';import {van,WB} from '../hlib3d/van.js';import {cv,rnd} from '../hlib3d/world.js';import {ss,mix,clamp} from '../hlib3d/sdf.js';
import {PI,at,E,wrap,key,mono,gaze,mixG,blink,stand,sit,mixH,act} from '../hlib3d/act.js';
const C=core({world:road,sd:[-.42,.72,-.55],sunCol:0xfff0d4,sunI:4.2,hemi:[0xb4d0f5,0x9a8450,.95],fog:[0xc9dcea,.0032],sky:[[.72,.86,.97],[.13,.38,.82],.95,.6],env:[-20,-1.6,0]});
const {scene,cam,W}=C,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);window.C=C;const S=sceneSet(scene,W),BX=BIG.x,D=-BIG.D;
/* ---- машини йдуть по рельєфу: висота під кожним колесом → тангаж, крен, хід підвіски ---- */
const ZK=[[0,1.75],[33,1.75],[40,.22],[44,.22],[51,1.75],[53.5,1.7],[58,.62],[62,2.12],[66.5,.7],[70.5,2.35],[74.5,.68],[78.5,2.3],[82.5,.5],[86.5,2.25],[90,.72],[97,.35],[108,.35],[114,.85],[117.5,1.95],[123,1.0],[200,1.0]];
const zP=x=>key(x,ZK),yawP=x=>Math.atan2(1.2,zP(x+.6)-zP(x-.6));
const soft=(x,z)=>(H(x-.12,z)+H(x,z)*2+H(x+.12,z))/4;
function place(v,x,z,yaw,wf,wr,wx,R,s,bump=1){const c=Math.cos(yaw),sn=Math.sin(yaw);const h={};let f=0,r=0,l=0,ri=0;v.wheels.forEach((w,i)=>{const lx=w.st.position.x,lz=w.st.position.z,wxw=x+lx*c+lz*sn,wz=z-lx*sn+lz*c;h[i]=soft(wxw,wz);if(lz>0)f+=h[i]/2;else r+=h[i]/2;if(lx>0)l+=h[i]/2;else ri+=h[i]/2});const L=wf-wr,y0=(f*(-wr)+r*wf)/L,p=Math.atan2(f-r,L),ro=Math.atan2(l-ri,2*wx);v.position.set(x,y0,z);v.rotation.set(-p,yaw,ro,'YXZ');v.wheels.forEach((w,i)=>{const lz=w.st.position.z,lx=w.st.position.x;w.st.position.y=R+clamp(h[i]-(y0+Math.tan(p)*lz+Math.tan(ro)*lx),-.14,.12);w.spin.rotation.x=s/R})}
const X=mono([[0,5],[3.4,31],[4.8,35],[6,37.2],[7.6,46],[8.5,53.8],[11.5,65],[11.9,67.5],[12.7,74],[13.0,75.5],[15.9,86],[16.05,87.2],[16.6,97.6],[18.2,104.5],[20.5,113.5],[21.8,119],[22.7,121.6],[26.4,121.7],[27.4,123.5],[28.6,129.5],[29.5,135],[30.2,138.2],[30.8,139.7],[31.2,139.95],[34.6,140],[36,144],[38.2,156],[40,175]]);
const car=car2();scene.add(car);
const blobM=(o)=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,opacity:o,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,map:cv(64,64,(g,w,h)=>{const im=g.createImageData(w,h);for(let i=0;i<w*h;i++){const d=Math.hypot(i%w/w*2-1,(i/w|0)/h*2-1);im.data[i*4+3]=255*ss(1,.35,d)}g.putImageData(im,0,0)})});
const blobs=v=>{const m=blobM(.85),b=new THREE.Mesh(new THREE.PlaneGeometry(2.0,4.6).rotateX(-PI/2),blobM(.6));b.position.y=.02;v.add(b);v.wheels.forEach(w=>{const k=new THREE.Mesh(new THREE.PlaneGeometry(.42,.62).rotateX(-PI/2),m);k.position.y=-CW.R+.022;w.st.add(k)})};blobs(car);
const setCar=t=>{const x=X(t),y=yawP(x);place(car,x,zP(x),y,CW.f,CW.r,CW.x,CW.R,x);const st=clamp((yawP(x+1.2)-yawP(x-.6))*1.5,-.5,.5);car.wheels.forEach(w=>{w.st.rotation.y=w.front?st:0});car.steer.rotation.z=-clamp(st*5,-1.1,1.1);const v=(X(t+.05)-X(t-.05))/.1,a=(X(t+.12)-2*X(t)+X(t-.12))/.0144;car.body.rotation.x=clamp(-a*.004,-.03,.03);car.body.rotation.z=clamp(st*v*.012,-.05,.05);car.body.position.y=Math.sin(x*3.1)*.004*Math.min(1,v/4);car.tree.rotation.z=car.body.rotation.z*5+Math.sin(t*4)*.08*Math.min(1,v/5);car.tree.rotation.x=-a*.03;return st};
// вантажівка дорожньої служби
const TX=mono([[36,116.2],[42.9,116.2],[43.7,117.4],[44.5,121],[45.3,126.6],[46.2,132.6],[47,136.7],[47.7,138.5],[48.2,138.8],[60,138.8]]);
const trk=van({col:[.90,.30,.02],dirt:.7});scene.add(trk);{const m=t=>new THREE.MeshStandardMaterial({map:cv(1024,150,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.font='900 88px Inter Display';c.fillText('ДОРОЖНЯ СЛУЖБА',w/2,112)}),transparent:true,roughness:.5,depthWrite:false});for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.366),m());p.position.set(s*1.022,1.14,-.75);p.rotation.y=s*PI/2;trk.body.add(p)}
 const b=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,.16,20),new THREE.MeshStandardMaterial({color:0xff9a10,emissive:0xff8800,emissiveIntensity:0,roughness:.2}));b.position.set(0,2.67,.55);trk.body.add(b);trk.bec=b.material}
/* ---- люди ---- */
const CAST={
 drv:{key:'y1',tone:0xdda27c,stub:.75,hat:null,hairCol:0x33211a,must:1.1,eye:0x4a3a26,top:'plaid',topCol:0xd88a1c,pantCol:0x3a4a66,shoeCol:0x5a4030,w:1.06,belly:.5,chub:1.08,nose:1.25},
 baba:{key:'y2',tone:0xe8b495,stub:0,hat:'hustka',hatCol:0xb3221f,hair:false,brow:0x9a938a,glasses:1,eye:0x3a6a96,top:'floral',topCol:0x4a2f63,skirt:0x23414e,pantCol:0x4a4238,jeans:false,shoeCol:0x2a2422,w:1.12,belly:.7,chub:1.14,nose:1.15,jaw:.95},
 did:{key:'y3',tone:0xd59a74,stub:.35,hat:'panama',hatCol:0xd9bf7a,hairCol:0xcfcac0,brow:0xc4beb2,must:1.5,mustCol:0xd6d1c6,top:'stripe',topCol:0x24477c,pantCol:0x4a463c,jeans:false,shoeCol:0x3a3a40,w:.98,belly:.3,nose:1.45},
 w1:{key:'y4',tone:0xe0a07a,stub:.8,hat:'helmet',hatCol:0xf4f2ea,hairCol:0x4a3424,top:'vest',topCol:0x2a3444,pantCol:0x2a3444,jeans:false,shoeCol:0x2a2420,w:1.2,belly:.9,chub:1.2,nose:1.05,must:1.2},
 w2:{key:'y5',tone:0xeab48e,stub:.45,hat:'helmet',hatCol:0xf07a10,hairCol:0x8a5a2c,eye:0x3f6a8f,top:'vest',topCol:0x35506e,pantCol:0x35506e,jeans:false,shoeCol:0x2a2420,w:.94,jaw:.9,nose:1.35},
 w3:{key:'y6',tone:0xc98d66,stub:1,hat:'helmet',hatCol:0xf07a10,hairCol:0x1c1410,top:'vest',topCol:0x4a4030,pantCol:0x3a3630,jeans:false,shoeCol:0x2a2420,w:1.06,belly:.3,jaw:1.15}};
const P={};for(const k in CAST){P[k]=person(CAST[k]);(k==='drv'?car.body:scene).add(P[k])}P.drv.position.set(.36,.29,-.05);const SD={drv:.4,baba:2.1,did:3.7,w1:1.2,w2:5.1,w3:2.9};
// купюра 20 грн, газета, ножиці, кермо
const bill=new THREE.Mesh(new THREE.PlaneGeometry(.17,.085,6,1),new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.8,map:cv(512,256,(g,w,h)=>{g.fillStyle='#8fc0a8';g.fillRect(0,0,w,h);g.fillStyle='#d8ead9';g.fillRect(20,20,w-40,h-40);g.fillStyle='#2f6a58';g.font='900 130px Inter Display';g.textAlign='center';g.fillText('20',w*.3,170);g.beginPath();g.ellipse(w*.72,h/2,60,84,0,0,7);g.fill()})}));bill.castShadow=true;bill.scale.setScalar(1.5);scene.add(bill);
const paper=new THREE.Mesh(new THREE.PlaneGeometry(.62,.42,8,1),new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.95,map:cv(512,384,(g,w,h)=>{g.fillStyle='#e2ddd0';g.fillRect(0,0,w,h);g.fillStyle='#222';g.font='900 58px Inter Display';g.textAlign='center';g.fillText('ДОРОГИ — ТОП!',w/2,66);for(let c=0;c<3;c++)for(let i=0;i<22;i++)g.fillRect(24+c*162,100+i*12,130-rnd()*30,3);g.fillStyle='#888';g.fillRect(186,100,140,110)})}));{const p=paper.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,-Math.abs(p.getX(i))*.35)}paper.castShadow=true;scene.add(paper);
const sc=new THREE.Group();{const m=new THREE.MeshStandardMaterial({color:0xc8ccd0,metalness:.9,roughness:.25}),r=new THREE.MeshStandardMaterial({color:0xc4201c,roughness:.4});sc.b=[-1,1].map(s=>{const g=new THREE.Group();const a=new THREE.Mesh(new THREE.BoxGeometry(.02,.006,.24).translate(0,0,.12),m);const h=new THREE.Mesh(new THREE.TorusGeometry(.03,.009,8,20).rotateX(PI/2),r);h.position.set(-s*.03,0,-.08);g.add(a,h);sc.add(g);return g});scene.add(sc)}
const clapK=(t,s)=>Math.abs(Math.sin(t*11+s));
/* ---- хто що робить ---- */
function people(t,st){for(const k in P){P[k].visible=false}
 const d=P.drv;if(t<40){d.visible=true;const turn=clamp(st*5,-1.1,1.1),c=V(.36,.98,.44);const hw=a=>[Math.cos(a)*.185,.98-.29+Math.sin(a)*.185*Math.cos(.45),.49+Math.sin(a)*.185*Math.sin(.45)*-1];const L=hw(PI*.12-turn),R=hw(PI*.88-turn);
  const Pz={hip:[0,.31,.0],hr:[-.12,0,0],cr:[.06,0,-st*.25],hands:[L,R],hq:[[-.4,0,0],[-.4,0,0]],elb:[[.9,-.8,-.2],[-.9,-.8,-.2]],fist:[1,1],feet:[{p:[.10,.13,.62],r:-.4,ku:.9},{p:[-.12,.13,.62],r:-.4,ku:.9}]};
  const x=X(t),road=V(x+16,.4,zP(x+14)+.4);let g=gaze(d,road,{eye:1.02,head:.6}),f={bl:blink(SD.drv,t),sm:1,bu:.2};
  if(t>4.9&&t<7.9){const k=E(t,4.9,5.1);g=mixG(g,gaze(d,V(42,0,1.7),{eye:1.02,head:.6}),k);f={bl:0,wide:k,bu:k,op:t>5.05?.5:0,sm:0};if(t>7.6)f={bl:blink(SD.drv,t),sm:1,ba:.3}}
  if(t>=7.9&&t<20.1){const nx=x+4.5;g=gaze(d,V(nx+2,-.1,zP(x)>1.4?.4:2.4),{eye:1.02,head:.7});f={wide:.7,bu:.4,ba:-.3,op:(t*3|0)%2?.25:0,sm:-1,bl:0}}
  if(t>=20.1&&t<27){const r=E(t,20.7,21.1);f={sm:1,bl:t<21.25?1:0,bu:.1};if(t>21.5){const k=E(t,21.55,21.9);g=mixG(g,gaze(d,V(BX,D+1,0),{eye:1.02,head:.7}),k);f={wide:k,bu:k,op:key(t,[[21.6,0],[21.9,.5],[22.4,1]]),sm:0}}else{const w=E(t,20.65,20.85)*(1-E(t,21.4,21.6));Pz.hands=mixH([L,R],[L,[-.12+.06*Math.sin(t*9),1.10,.17]],w);Pz.fist=[1,w>.3?0:1]}}
  if(t>=27&&t<30.2){g=gaze(d,V(BX-1+at(t,27,30)*2.2,D+1.2,-3),{eye:1.02,head:.8});f={wide:.8,bu:1,op:.5}}
  if(t>=30.2&&t<36.4){const k=E(t,30.3,30.8);g=mixG(g,gaze(d,P.baba.position.clone().add(V(0,1.55,0)),{eye:1.02,head:.85}),k);f={bl:blink(SD.drv,t),bu:.6,op:t>31.6&&t<32.3?.25:0,sm:-.5};
   if(t>31.6&&t<32.5)g=mixG(g,gaze(d,S.tar.position,{eye:1.02,head:.8}),E(t,31.6,31.8)*(1-E(t,32.3,32.5)));const h=E(t,32.7,33.3)*(1-E(t,34.0,34.5));Pz.hands=mixH([L,R],[[.62,.86,.12],R],h);Pz.elb=[[.6,-.8,-.5],[-.9,-.8,-.2]];if(t>35)f={sm:1,bl:blink(SD.drv,t),bu:.4}}
  act(d,Pz,g,f)}
 // бабуся-касирка
 if(t>22&&t<37.6||t>45.7){const p=P.baba;p.visible=true;const b2=t>45.5;const ps=b2?S.at(.45,-.95):S.at(-2.02,-.40);p.position.copy(ps);p.rotation.y=b2?-.86:.75;const Q=stand(SD.baba,t);const df=b2?trk.position.clone().add(V(1.9,1.75,-.4)):V(car.position.x,D+1.25,car.position.z-.3);let g=gaze(p,df,{head:.8}),f={bl:blink(SD.baba,t),sm:0,bu:.1};
  if(!b2){const h=E(t,30.7,31.2);Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.10,.02,.40]],h*(1-E(t,34.0,34.5)));Q.hq=[null,[-1.2,0,1.35*h]];f.op=t>30.9&&t<31.5?.25:0;if(t>34){const w=E(t,34.9,35.3);Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.30,.30,.12]],w);Q.hq=[null,[0,0,Math.sin(t*9)*.35*w]];f.sm=1}}
  else{const h=E(t,48.7,49.1);Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.10,.02,.42]],h);Q.hq=[null,[-1.2,0,1.35*h]];if(t>48.3){p.rotation.y=-PI/2+.15;g=gaze(p,P.w1.position.clone().add(V(0,1.55,0)),{head:.8})}f={bl:blink(SD.baba,t),sm:t>49.8?1:0,bu:t>49.8?.8:.1}}
  act(p,Q,g,f)}
 // дід із газетою
 if(t>22&&t<37.6||t>45.5){const p=P.did;p.visible=true;const b=S.table.position;p.position.set(b.x+.95,b.y,b.z);p.rotation.y=-PI/2;const Q=sit(SD.did,t,.47,{hands:[[.26,-.02,.36],[-.26,-.02,.36]],hq:[[-.8,0,.3],[-.8,0,-.3]],fist:[1,1]});paper.visible=true;const pk=t>27.5&&t<30.4||t>47.9;let g=gaze(p,pk?(t>40?trk.position.clone().add(V(0,1.5,0)):car.position.clone().add(V(0,1.1,0))):V(b.x+.45,b.y+1.02,b.z),{eye:1.18});act(p,Q,g,{bl:blink(SD.did,t),sm:t>48?1:0,bu:pk?.5:0});p.updateMatrixWorld(true);const a=p.hands[0].localToWorld(V(0,-.06,0)),c=p.hands[1].localToWorld(V(0,-.06,0));paper.position.copy(a).add(c).multiplyScalar(.5).add(V(-.02,.10,0));paper.rotation.set(0,PI/2,0,'YXZ');paper.rotation.x=-.25}else paper.visible=false;
 S.goat.headG.rotation.set(.5*Math.max(0,Math.sin(t*.8))+.06*Math.sin(t*9),.3*Math.sin(t*.6),0);
 // купюра
 bill.visible=t>32.9&&t<34.45;if(bill.visible){P.drv.updateWorldMatrix(true,true);const a=d.hands[0].localToWorld(V(0,-.12,.0)),bb=P.baba.hands[1];P.baba.updateMatrixWorld(true);const c=bb.localToWorld(V(-.03,-.1,0));bill.position.copy(a).lerp(c,E(t,33.45,33.75));bill.rotation.set(-.9,.4,.2)}
 // дорожники: знак, стрічка, оплески
 S.sign.visible=t>37;const drv=[38.0,38.6,39.2].reduce((a,h)=>a+E(t,h,h+.14)/3,0),SY=H(125.1,3.95)+.55*(1-drv);S.sign.position.set(125.1,SY,3.95);S.sign.rotation.set(0,-PI/2-.45,0);
 const cr=t>37.6&&t<43.0,fin=t>48.3;S.rib.forEach(r=>r.visible=cr);sc.visible=false;
 if(cr){const tg=S.sign.position.clone().add(V(0,1.75,0)),cutP=V(124.55,1.13,.5),shk=E(t,41.05,41.45),sh=Math.sin(t*13)*.035*shk*(t>41.4?1:0);
  {const p=P.w2,s=SD.w2;p.visible=true;p.position.set(124.68,H(124.68,3.95),3.95);p.rotation.y=PI/2;const Q=stand(s,t),dy=S.sign.position.y-p.position.y,push=[38.0,38.6,39.2].reduce((a,h)=>a+E(t,h-.25,h)*(1-E(t,h+.05,h+.2)),0);Q.hip[1]-=.05*push;Q.cr[0]+=.14*push;Q.hands=[[.03,1.28+dy-.0,.40],[-.03,1.10+dy,.40]].map(h=>[h[0],h[1],h[2]]);Q.hs=0;Q.fist=[1,1];let g=gaze(p,tg),f={bl:blink(s,t),ba:.6*push,sm:push>.3?-1:.5,bu:.1};if(t>39.75){const c=.05+.13*clapK(t,0),k=E(t,39.75,40.05);const st0=stand(s,t);Q.hs=1;Q.hands=mixH(st0.hands,[[c,-.02,.32],[-c,-.02,.32]],k);Q.fist=null;Q.hq=[[-1.3,0,0],[-1.3,0,0]];p.rotation.y=mix(PI/2,PI-.25,E(t,39.6,40.0));g=gaze(p,t<41?cutP:V(125.05,1.6,.1));f={bl:blink(s,t),sm:1,bu:.4}}act(p,Q,g,f)}
  {const p=P.w1,s=SD.w1;p.visible=true;p.position.set(125.05,0,.5);p.rotation.y=-PI/2-1.35*shk;const Q=stand(s,t),c=E(t,39.7,40.05)*(1-E(t,40.8,41.05));const cl=E(t,38.0,38.3)*(1-E(t,39.3,39.5));Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.02,.04,.40]],c);Q.fist=[0,c>.5];if(cl)Q.hands=mixH(Q.hands,[[.10,-.13,-.20],[-.10,-.13,-.20]],cl);Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.02,-.05+sh,.42]],shk);let g=gaze(p,t<39.6?tg:cutP);g=mixG(g,gaze(p,P.w3.position.clone().add(V(0,1.58,0))),E(t,40.95,41.3));act(p,Q,g,{bl:blink(s,t),sm:t>40.4?1:.5,bu:t>41.2?.6:.2})}
  {const p=P.w3,s=SD.w3,z=mix(-1.0,-.36,E(t,40.95,41.4));p.visible=true;p.position.set(125.05,0,z);p.rotation.y=-PI/2+1.35*shk;const Q=stand(s,t);const hold=1-E(t,40.55,40.8);Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.18,-.0,.38]],hold);Q.fist=[0,hold>.5];Q.hands=mixH(Q.hands,[[.215,-.31,.08],[-.02,-.05+sh,.42]],shk);let g=gaze(p,t<39.6?tg:cutP);g=mixG(g,gaze(p,V(125.05,1.6,.5)),E(t,40.95,41.3));act(p,Q,g,{bl:blink(s,t),sm:.5+.5*shk,bu:.3})}
  P.w3.updateMatrixWorld(true);P.w1.updateMatrixWorld(true);const hold=t<40.6,e3=hold?P.w3.hands[1].localToWorld(V(0,-.09,0)):V(124.62,1.1,-1.2);const cut=E(t,40.45,40.55),fall=at(t,40.5,41.0);
  [[3.95,125.1,1.16+(SY-H(125.1,3.95))*0],[e3.z,e3.x,e3.y]].forEach(([z0,x0,y0],i)=>{const r=S.rib[i],p=r.geometry.attributes.position;for(let k=0;k<p.count;k++){const u=(k%25)/24,v=k<25?1:0;const x=mix(x0,124.6,ss(0,.6,u)),zz=mix(z0,.5,u);const drop=cut*fall*fall*u;let y=mix(y0,1.13,u)-.07*Math.sin(u*PI)*(1-cut)-drop*1.1;if(i===1&&!hold)y-=at(t,40.6,40.95)**2*1.1;const z=mix(zz,mix(z0,zz,.5),cut*fall*u);y=Math.max(y,.02);p.setXYZ(k,x+Math.sin(u*9+t*3)*.012,y+v*.085*(1-.6*fall*u),z)}p.needsUpdate=true;r.geometry.computeVertexNormals();r.frustumCulled=false});
  sc.visible=t>39.65&&t<41.0;const h=P.w1.hands[1].localToWorld(V(0,-.1,0));sc.position.copy(h);sc.rotation.set(0,-PI/2,0);const o=t<40.45?.35*E(t,39.9,40.2):0;sc.b[0].rotation.y=o;sc.b[1].rotation.y=-o}
 if(fin){const p=P.w1,s=SD.w1;p.visible=true;p.position.copy(S.at(-.62,-.98));p.rotation.y=PI/2-.1;const Q=stand(s,t),pat=E(t,50.0,50.3),k=Math.sin(t*12)*.05;Q.hands=mixH(Q.hands,[[.17,-.27+k,.13],[-.17,-.27-k,.13]],pat);let g=gaze(p,S.tar2.position,{head:.8});g=mixG(g,gaze(p,P.baba.position.clone().add(V(0,1.55,0)),{head:.8}),E(t,49.75,50.0));act(p,Q,g,{wide:E(t,48.9,49.1),bu:E(t,48.9,49.1),op:t>49.0&&t<49.8?.75:t>50.9?.25:0,sm:t>50?-1:0,bl:t>50.6&&t<50.72?1:0})}
}
/* ---- камери ---- */
const CL=(p,l,f,foc,a=.006,fill=.8)=>({p,l,f,foc,a,fill}),carL=(x,y,z)=>car.body.localToWorld(V(x,y,z));
const inside=(t,u)=>CL(carL(-.92+u*.02,1.35,1.48),carL(.30,1.18,-.1),34,1.95,.012,1.1);
const drone=(t,u)=>{const x=X(t);return CL(V(x-5.5,15,.3),V(x+3.5,0,.15),46,16,0,.5)};
const pitTop=(t,u)=>CL(V(mix(114.5,117,E(u,0,3)),mix(2.4,8.6,E(u,0,2.6)),mix(-3.4,-5.2,E(u,0,3))),V(mix(130,BX+.4,E(u,0,2.6)),mix(.4,D+.3,E(u,0,2.6)),mix(.6,-1.0,E(u,0,2.8))),mix(54,37,E(u,1.5,3.4)),16,.002,.7);
const pay=(t,u)=>CL(V(143.55-u*.03,D+1.62,-2.35),V(140.05,D+1.2,-.02),45,4.1,.005,1.2);
const SH=[[0,(t,u)=>CL(V(1.5+u*.25,1.55,-1.3),V(17,2.5,4.7),52,13,.003,.7)],
 [3.4,inside],
 [6.0,(t,u)=>CL(V(46.2,1.35,3.0),V(41.2,.38,1.05-u*.12),52,mix(5,4,u/2.6),.006,.8)],
 [7.9,drone],[11.6,inside],[13.0,drone],
 [15.9,inside],[16.6,(t,u)=>CL(V(103.2+u*.35,1.75,-6.9),V(103.6+u*.6,.25,.8),58,7.6,.004,.8)],
 [20.1,inside],
 [23,pitTop],
 [26.6,(t,u)=>CL(V(147.95,D+1.62,-2.55),V(144.4,D+1.12,-2.65),56,1.9,.006,1)],
 [28.2,(t,u)=>CL(V(147.6-u*.2,D+2.15,-5.6+u*.15),V(mix(136,140.5,u/3.6),D+1.25,-.2),56,9,.003,.9)],
 [30.2,pay],[31.6,(t,u)=>CL(V(141.2,D+1.5,-.45),V(144.12,D+1.45,-1.5),46,3.2,.004,1)],[32.5,(t,u)=>pay(t,u+1.4)],
 [35.1,(t,u)=>CL(V(133.6,D+2.0,1.9),V(145,D+1.9,-.2),50,7,.004,.9)],
 [37.6,(t,u)=>CL(V(120.5+u*.06,1.62,-2.9),V(125,1.22,1.62),61,5.8,.005,1.0)],
 [43.0,(t,u)=>CL(V(122.5+u*.5,1.7,-8.6),V(mix(120,127,u/2.8),mix(1.1,-.6,u/2.8),1.2),52,10,.003,.8)],
 [46.0,(t,u)=>CL(V(138.0+u*.08,D+2.6,-3.75),V(142.1,D+1.35,-.82),68,5,.004,1.0)],
 [48.3,(t,u)=>CL(V(137.6+u*.08,D+1.75,-3.9),V(142.75,D+1.28,-1.27),49,6,.004,1.1)]];
function camera(t){let i=0;while(i<SH.length-1&&t>=SH[i+1][0])i++;const o=SH[i][1](t,t-SH[i][0]);car.ws.visible=SH[i][1]!==inside;cam.position.copy(o.p).add(V(Math.sin(t*.9)*.006,Math.sin(t*1.3)*.005,Math.cos(t*.7)*.006));cam.up.set(0,1,0);cam.fov=o.f;cam.lookAt(o.l);C.lens(o.foc,o.a);C.fill.intensity=o.fill;C.fill.position.copy(cam.position).add(V(0,1.2,0));C.fill.target.position.copy(o.l);C.fill.target.updateMatrixWorld();const c=o.p.clone().lerp(o.l,.65);const wide=[drone,pitTop].includes(SH[i][1]);C.setSun(wide?o.l.x+(SH[i][1]===pitTop?-2:2):c.x,clamp(o.l.z,-2,3),wide?20:o.f<40?6:13)}
function puffs(t){S.puff.forEach((s,i)=>{if(i<14){const T=5,u=((t+i*T/14)/T)%1;s.visible=t>22&&t<38||t>45;s.position.copy(S.chim).add(V(u*1.6+Math.sin(u*7+i)*.12,u*2.4,Math.cos(u*6+i)*.12));s.scale.setScalar(.25+u*1.0);s.material.opacity=.55*(1-u)*Math.min(1,u*8)}
 else{const j=i-14,t0=[44.9,17.2,28.0][j%3]+(j/56)*[1.9,2.0,1.8][j%3],a=t-t0;const v=j%3===0?trk:car,xx=j%3===0?TX(t0):X(t0),zz=j%3===0?1:zP(xx);s.visible=a>0&&a<1.7;if(s.visible){s.position.set(xx-1.9-(j*7%5)*.12,H(xx-1.9,zz)+.2+a*.5,zz+((j*13)%7-3)*.32);s.scale.setScalar(.5+a*1.5);s.material.opacity=.42*(1-a/1.7)*Math.min(1,a*6)}}})}
window.DUR=52;
window.frame=(t,q)=>{t=Math.min(t,51.99);const st=setCar(t);car.visible=t<40;const tx=TX(t);place(trk,tx,1.0+.75*(1-E(tx,117,123)),PI/2,WB.f,WB.r,.83,WB.R,tx);trk.visible=t>37;trk.bec.emissiveIntensity=(t*2.4%1)<.5?5:.2;trk.hl.value=.6;
 S.arm.rotation.x=0;S.arm.rotation.x=-1.25*(t<40?E(t,34.3,34.95):0);S.tar.visible=t<40;S.tar2.visible=t>=40;scene.updateMatrixWorld(true);people(t,st);puffs(t);W.K.uT.value=t;camera(t);const c=window.OV;if(c){cam.position.set(...c.slice(0,3));cam.lookAt(...c.slice(3,6));cam.fov=c[6]||40;C.lens(c[7]||8,0)}return C.render(t,1-at(t,51.6,51.95),q)};window.ready=true;
