// «Пенсія» — фільм про мільйонера на 2878 ₴. t → кадр.
import * as THREE from 'three';import {core} from '../hlib3d/core.js';import {world,X,FZ} from './set.js';import {person} from '../hlib3d/people.js';import {ss,mix,clamp} from '../hlib3d/sdf.js';import {rnd} from '../hlib3d/world.js';
import {PI,at,E,key,mono,gaze,mixG,blink,act} from '../hlib3d/act.js';import {STAND,WALK,SIT,lerpQ,norm,place,loc,reach,hand,mover,speed,turn} from '../hlib3d/rig.js';import {director,RB} from '../hlib3d/room.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const C=core({world,sd:[.62,.46,.62],sunCol:0xffcf98,sunI:4.3,hemi:[0xbfd2f0,0x9a8e88,.85],fog:[0xd9dfe8,.013],sky:[[.98,.84,.70],[.42,.58,.86],.75,.8],env:[4,-1.6,-1],envI:.6,ex:1.0,bloom:[.24,.55,1.5]});const {scene,cam,W:S}=C;window.C=C;
const DUR=48;
const mk=o=>{const p=person({neck:-.05,...o});scene.add(p);return p};
const F0={tone:0xe2a988,stub:.55,hairCol:0xe6e4de,hl:.1,brow:0xd8d4cc,must:1.45,mustCol:0xe4e0d8,eye:0x5a86a8,nose:1.45,chub:1.02,jaw:1.0,w:1.0,belly:.35,jeans:false,pantCol:0x33353d,shoeCol:0x3a2a20};
const A=mk({...F0,key:'pa',hat:'flat',hatCol:0x5a5248,glasses:1,top:'jacket',topCol:0x5a6250});
const B=mk({...F0,key:'pb',hat:'ushanka',hatCol:0x5a3a22,shades:1,top:'fur',topCol:0x7a4c28});
const Cc=mk({...F0,key:'pc',top:'fur',topCol:0x7a4c28});
const D=mk({...F0,key:'pc',top:'tank',topCol:0xe8e6e0});
const U=mk({...F0,key:'pc',top:'tank',topCol:0xe8e6e0,boxers:1,pantCol:0x2a4aa0});
const N=mk({...F0,key:'pn',tone:0xd99c78,hair:false,stub:.9,must:.9,mustCol:0xb8b2a8,brow:0xa8a298,glasses:1,nose:1.1,chub:1.12,w:1.1,belly:.75,top:'tank',topCol:0xe8e6e0,boxers:1,pantCol:0xa02a30,shoeCol:0x2a2a30});
const ph={tone:0xefc0a2,stub:0,hairCol:0x5a2a1a,bun:1,eye:0x3a7a5a,top:'jacket',topCol:0xf2f2ee,pantCol:0x4a5a6a,jeans:false,w:.94,jaw:.9,nose:.9};
const P1=mk({...ph,key:'pf1'}),P2=mk({...ph,key:'pf2',hat:'ushanka',hatCol:0x5a3a22,shades:1});
const ms={key:'pm',tone:0xe0a080,stub:0,hat:'hustka',hatCol:0x2f7a5a,hairCol:0x6a4a30,eye:0x4a6a3a,pantCol:0x3a3a4a,jeans:false,skirt:0x4a3a5a,w:1.16,belly:.7,chub:1.18,nose:1.1};
const M1=mk({...ms,top:'jacket',topCol:0x9a3a5a}),M2=mk({...ms,top:'fur',topCol:0x7a4c28});
const K1=mk({key:'pk',tone:0xe6b08e,stub:.3,hairCol:0x3a3028,glasses:1,top:'suit',topCol:0x3a4458,pantCol:0x2a2a30,jeans:false,w:.98,nose:1.2,must:.8});
const O1=mk({key:'po1',tone:0xecb898,stub:0,hat:'beanie',hatCol:0xd86a8a,pom:0xffffff,hairCol:0xc89a50,long:1,eye:0x3a78b0,top:'jacket',topCol:0x3a6ab0,pantCol:0x2a3040,w:.88,jaw:.88,nose:.8});
const O2=mk({key:'po2',tone:0xcf946c,stub:.8,hat:'beanie',hatCol:0x3a3a40,hairCol:0x2a1c12,top:'hoodie',topCol:0x8a5a2a,pantCol:0x3a4a66,w:1.04,jaw:1.08,nose:1.1});
const ALL=[A,B,Cc,D,U,N,P1,P2,M1,M2,K1,O1,O2];
const T={face:2.5,rich:4.7,w1:6.6,pha:11.0,ph2:14.8,w2:16.4,mkt:19.2,mk2:23.2,w3:24.8,com:27.2,com2:29.4,w4:32.0,seat:36.4,cheers:40.2,wide:43.4};
const wk={1:mono([[6.0,-8.2],[6.6,-7.75],[11,-4.7],[12,-4]]),2:mono([[16,-1.6],[16.4,-1.3],[19.2,.65],[20,1.2]]),3:mono([[24.4,5.2],[24.8,5.5],[27.2,7.15],[28,7.7]]),4:mono([[31.6,11.4],[32,11.7],[36.4,14.7],[37,15.1]])};
// штани на прилавку комуналки
const pants=S.K.add(RB(.36,.055,.27,.025),new THREE.MeshStandardMaterial({color:0x444a5a,roughness:.95}),X.com+.30,1.075,FZ+.155);{for(const s of[-1,1]){const l=S.K.add(RB(.172,.36,.045,.02),pants.material,s*.090,-.150,.250,pants);l.rotation.x=.06}const b=S.K.add(new THREE.BoxGeometry(.35,.012,.035),new THREE.MeshStandardMaterial({color:0x4a2a18,roughness:.5}),0,.022,.09,pants)}
const puffT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const puffs=[...Array(12)].map(()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffT,transparent:true,depthWrite:false}));scene.add(s);return s});let pi=0;
const breath=(p,t,ph=0,g=1)=>{for(let k=0;k<2;k++){const Tt=2.2,u=(((t+ph+k*1.1)/Tt)%1+1)%1,s=puffs[pi++];if(!s)return;s.visible=u<.7;const m=p.head.localToWorld(V(0,.085,.13+u*.30));s.position.copy(m).add(V(0,u*.14,0));s.scale.setScalar(.05+u*.22);s.material.opacity=.30*g*(1-u/.7)*Math.min(1,u*8)}};
// віяло грошей у долоні
const fan=(p,i,n,o={})=>{const g=S.fan;g.visible=true;const h=hand(p,i,V(0,-.10,.01));g.position.copy(h);g.rotation.set(o.rx||0,o.ry??p.rotation.y,o.rz||0,'YXZ');g.b.forEach((m,k)=>{m.visible=k<n;const a=(k-(n-1)/2)*.17;m.rotation.set(0,0,PI/2+a);m.position.set(-Math.sin(a)*.085,Math.cos(a)*.085,k*.0016)})};
function put(p,Q,g,f){p.visible=true;act(p,Q,g,f)}
// мільйонерська хода: плечі назад, підборіддя вгору
const swag=(d,s)=>{const Q=WALK(d);const a=Math.sin(d/1.18*2*PI);Q.hr=[-.02,Q.hr[1]*1.5,.07*a];Q.cr=[-.10,Q.cr[1]*1.1,-.09*a];return Q};
function walker(p,seg,t,o={}){const x=wk[seg](t),z=-1.0;place(p,x,0,z,PI/2);let Q=swag(x+seg*3.1,0);if(o.up){const h=o.palm?V(x+.34,1.24,z+.30):V(x+.30,1.42,z+.30);Q=reach(p,Q,1,h,1,o.palm?[0,1.5,0]:[-2.2,0,0],o.palm?0:1,[-1,-.5,-.2])}const g=gaze(p,o.look||V(x+6,1.75,z+.4));put(p,Q,g,{ba:.2,sm:.7,bl:blink(3,t),tilt:.05*Math.sin(x*5),...o.f});return x}
function on(t,x0,z0,ry,p,s,tgt,f){place(p,x0,0,z0,ry);put(p,STAND(s,t),gaze(p,tgt),{op:.25,wide:.7,bu:.8,bl:blink(s,t),...f})}
function update(t){pi=0;ALL.forEach(p=>p.visible=false);puffs.forEach(s=>s.visible=false);S.fan.visible=S.pill.visible=S.egg.visible=S.mand.visible=S.mand2.visible=S.scroll.visible=false;S.fly.b.forEach(b=>b.visible=false);pants.visible=t>31.2&&t<T.w4+.01;
 S.gar.color.setScalar(1.9+.7*Math.sin(t*3));const cx=t<T.pha?-6.5:t<T.mkt?-1:t<T.w3?4:t<T.w4?8:t<T.seat?13.5:X.home;S.snowfall(t,cx,0,t>=T.face&&t<T.rich?V(X.atm-.42,1.45,FZ+.22):cam.position);
 S.drawA_=S.drawA_??-1;const ak=E(t,.35,1.5);if(S.drawA_!==ak){S.drawA(ak);S.drawA_=ak}S.slotL.emissiveIntensity=t>1.5&&t<4.6?2.5+2*Math.sin(t*20):.6;
 /* 1. банкомат */
 if(t<T.rich){place(A,X.atm+(t<T.face?.52:0),0,FZ+(t<T.face?.95:.90),PI+(t<T.face?.5:.50));let Q=STAND(2,t);const out=E(t,1.5,2.0),tk=E(t,T.face+.1,T.face+.6);const slot=V(X.atm,1.185,FZ+.30+.05*out);
  if(t<T.face){Q=reach(A,Q,1,V(X.atm+.10,1.0,FZ+.42),1,[-1.0,0,0],0);S.fan.visible=out>0;S.fan.position.copy(V(X.atm,1.185,FZ+.19+.09*out));S.fan.rotation.set(-PI/2,0,0,'YXZ');S.fan.b.forEach((m,k)=>{m.visible=k<6;m.rotation.set(0,0,PI/2);m.position.set(0,0,k*.0012)})}
  else{const w=V(X.atm-.16,1.20,FZ+.57);Q=reach(A,Q,1,w.clone().add(V(.13,-.05,.02)),1,[-1.2,.4,0],1,[-1,-.6,-.2]);Q=reach(A,Q,0,w.clone().add(V(-.15,-.05,.02)),1,[-1.2,-.4,0],0,[1,-.6,-.2])}
  const c=V(X.atm,1.5,FZ+.2);put(A,Q,gaze(A,t<T.face+.2?c:V(X.atm-.16,1.29,FZ+.55)),{wide:E(t,.8,1.4),op:t>1.4?(t<T.face+1.2?.5:.25):0,bu:E(t,.8,1.4),sm:E(t,T.face+.9,T.face+1.4)*1.0,bl:t>T.face+.9&&t<T.face+1.02?1:0});if(t>=T.face){A.updateMatrixWorld(true);fan(A,1,Math.round(mix(1,9,tk)),{ry:0,rx:-.1});S.fan.position.set(X.atm-.16,1.20,FZ+.55);S.fan.rotation.y=.45}breath(A,t)}
 /* 2. перевтілення */
 if(t>=T.rich&&t<T.w1){const u=t-T.rich;place(B,-8.2,0,-1.0,PI/2);let Q=STAND(3,t);Q.cr=[-.10,0,0];Q.feet=[{p:[.16,.09,.04],r:0,ku:0},{p:[-.16,.09,-.03],r:0,ku:0}];const th=E(u,.9,1.3);Q=reach(B,Q,1,V(-7.90,1.45,-.70),th,[-2.2,0,0],1,[-1,-.5,-.2]);put(B,Q,gaze(B,V(0,1.9,.3)),{ba:.4,sm:.8,tilt:.06});if(th>.02)fan(B,1,Math.max(1,Math.round(9*th)));breath(B,t)}
 /* 3. хода перша */
 const F=(k)=>({up:1,...k});
 if(t>=T.w1&&t<T.pha){const x=walker(B,1,t,F());fan(B,1,9);breath(B,t);on(t,-6.75,-.28,turn(PI-.6,PI/2+.2,E(t,8.2,9.4)),O1,1,V(x,1.5,-1));on(t,-6.1,-2.1,turn(-.5,PI/2-.3,E(t,8.8,10.2)),O2,4,V(x,1.5,-1));S.fly.b.forEach((b,i)=>{const T0=3.2,u=((t+i*.41)/T0)%1;b.visible=t>T.w1+.0;b.position.set(x+.2+Math.sin(i*2.1)*1.1,2.6-u*2.7,-1.0+Math.cos(i*3.3)*1.15);b.rotation.set(t*2+i,Math.sin(t*3+i)*1.2,t*1.3+i*2)})}
 /* 4. аптека */
 if(t>=T.pha&&t<T.w2){const u=t-T.pha,px=X.pha+.12;if(t<T.ph2){place(B,px,0,FZ+.82,PI);let Q=STAND(3,t);const pay=E(u,.5,1.0),lv=E(u,1.2,1.6);const cw=V(px+.18,1.11,FZ+.18);Q=reach(B,Q,1,V(px+.20,1.35,FZ+.55).lerp(cw.clone().add(V(.02,.07,.10)),pay).lerp(V(px+.26,1.12,FZ+.50),lv),1,[-1.2*(1-pay),0,0],lv>.5?0:1,[-1,-.6,-.3]);Q=reach(B,Q,0,V(px-.20,1.12,FZ+.42),1,[-1.0,0,0],0,[1,-.6,-.3]);S.fan.visible=u<2.0;
   const sl=E(u,2.0,2.5);S.pill.visible=u>1.9;S.pill.position.set(X.pha+.02,1.045,mix(FZ-.36,FZ-.12,sl));S.pill.rotation.y=PI+.2;const lk=u<1.9?V(X.pha,1.45,FZ-.75):S.pill.position;const sh=E(u,2.9,3.2);put(B,Q,mixG(gaze(B,lk),gaze(B,S.pill.position),0),{sm:mix(.8,-1,E(u,2.6,2.9)),bu:u>2.6?1:.2,op:u>2.7&&u<3.4?.5:0});breath(B,t,0,.6);B.updateMatrixWorld(true);if(u<2.0)fan(B,1,5,{ry:PI,rx:-1.2*pay});if(u>=1.1&&u<2.0){const k=E(u,1.1,1.25);S.fan.position.lerp(V(px+.18,1.06,mix(FZ+.10,FZ-.35,E(u,1.5,1.95))),k);S.fan.rotation.set(mix(-1.2,-PI/2,k),PI*(1-k),.2*k,'YXZ')}
   place(P1,X.pha-.02,0,FZ-.80,0);let R=STAND(1,t);R=reach(P1,R,1,V(X.pha-.02+.0,1.12,mix(FZ-.42,FZ-.16,sl)-.09),E(u,1.6,2.0),[0,0,0],0,[-1,-.5,-.3]);R=reach(P1,R,0,V(X.pha+.26,1.10,FZ-.36).lerp(V(px+.18,1.10,FZ-.10),E(u,1.2,1.45)*(1-E(u,1.5,1.95))),1,[-1.0,0,0],0);put(P1,R,gaze(P1,V(px,1.6,FZ+.9)),{sm:.7,bl:blink(1,t),bu:.3})}
  else{const b=t-T.ph2;place(P2,X.pha+.02,0,FZ-.62,0);let R=STAND(1,t);R.cr=[0,.12*Math.sin(b*7),.06*Math.sin(b*7)];R=reach(P2,R,1,V(X.pha-.16,1.60,FZ-.42),E(b,.1,.45)*(1-E(b,1.05,1.35)),[-2.2,.3,0],0,[-1,-.3,-.2]);R=reach(P2,R,0,V(X.pha+.28,1.09,FZ-.18),1,[-1.2,0,0],0);put(P2,R,gaze(P2,V(X.pha+.8,1.6,1)),{sm:1,nod:.10*Math.sin(b*7),bu:.4})}}
 /* 5. хода друга — без шапки й окулярів */
 if(t>=T.w2&&t<T.mkt){const x=walker(Cc,2,t,F({palm:1,look:V(wk[2](t)+5,1.6,-2.6),f:{sm:.35,ba:.2}}));S.pill.visible=true;Cc.updateMatrixWorld(true);S.pill.position.copy(hand(Cc,1,V(0,-.085,0))).add(V(.0,.022,0));S.pill.rotation.set(0,PI/2,.25,'YXZ');breath(Cc,t);on(t,1.7,-2.2,-.2,O2,4,V(x,1.5,-1))}
 /* 6. ринок */
 if(t>=T.mkt&&t<T.w3){const u=t-T.mkt,sx=X.mkt+.30;if(t<T.mk2){place(Cc,sx,0,-1.28,PI);let Q=STAND(3,t);Q.cr=[.10,0,0];const pay=E(u,.4,.9)*(1-E(u,1.4,1.8));Q=reach(Cc,Q,1,V(sx+.20,1.20,-1.62).lerp(V(sx+.16,1.09,-1.86),pay),1,[-1.2,0,0],u<1.2?1:0,[-1,-.6,-.3]);const mc=V(X.mkt+.22,.981,-1.90),tk=E(u,2.15,2.5),bkk=E(u,2.65,3.05);Q=reach(Cc,Q,0,V(sx-.02,1.09,-1.60).lerp(V(mc.x+.02,1.07,mc.z+.11),tk).lerp(V(sx-.10,1.16,-1.58),bkk),1,[-1.0*(1-bkk),-1.5*bkk,0],0,[1,-.6,-.3]);S.mand.visible=u>1.35;const ep=V(X.mkt+.16,1.08,-2.25).lerp(mc,E(u,1.5,1.9));S.mand.position.copy(ep);const sad=E(u,2.8,3.1);put(Cc,Q,mixG(gaze(Cc,V(X.mkt+.1,1.5,-2.75)),gaze(Cc,S.mand.position),E(u,2.2,2.5)),{sm:mix(.5,-1,sad),bu:mix(.3,1,sad),bl:blink(3,t)});breath(Cc,t);Cc.updateMatrixWorld(true);if(u<1.2)fan(Cc,1,3,{ry:PI,rx:-.8*pay});if(u>2.55)S.mand.position.lerp(hand(Cc,0,V(0,-.085,0)).add(V(0,.045,0)),E(u,2.55,2.8));
   place(M1,X.mkt+.12,0,-2.76,0);let R=STAND(6,t);R=reach(M1,R,1,ep.clone().add(V(-.02,.075,-.09)),E(u,1.2,1.6)*(1-E(u,2.0,2.3)),[-1.0,0,0],1,[-1,-.5,-.3]);R=reach(M1,R,0,V(X.mkt+.42,1.08,-2.42),1,[-1.2,0,0],0);put(M1,R,gaze(M1,V(sx,1.6,-1.3)),{sm:.8,op:u<1.2&&Math.sin(t*15)>0?.25:0,bl:blink(6,t),bu:.4});breath(M1,t,.6)}
  else{const b=t-T.mk2;place(M2,X.mkt+.12,0,-2.72,.35*Math.sin(b*2.4));let R=STAND(6,t);const w=E(b,.0,.3);R=reach(M2,R,0,M2.localToWorld(V(.20,1.16,.30)),w,[-1.4,-.6,0],0,[1,-.6,-.2]);R=reach(M2,R,1,M2.localToWorld(V(-.20,1.16+.05*Math.sin(b*8),.30)),w,[-1.4,.6,0],0,[-1,-.6,-.2]);R.cr=[-.04,0,.05*Math.sin(b*5)];put(M2,R,gaze(M2,M2.localToWorld(V(.1,1.1,.6))),{sm:1,bu:.7,bl:blink(6,t)});breath(M2,t)}}
 /* 7. хода третя — майка */
 if(t>=T.w3&&t<T.com){const x=walker(D,3,t,F({palm:1,look:V(wk[3](t)+5,1.6,-2.6),f:{sm:-.1,ba:.2}}));S.mand.visible=true;D.updateMatrixWorld(true);S.mand.position.copy(hand(D,1,V(0,-.085,0))).add(V(0,.050,0));breath(D,t,0,1.5);on(t,8.4,-2.3,-.5,O1,1,V(x,1.4,-1))}
 /* 8. комуналка */
 if(t>=T.com&&t<T.w4){const u=t-T.com,sx=X.com+.10;const ln=.25+3.4*E(u,.5,3.4);place(D,sx+.22,0,FZ+1.02,PI);let Q=STAND(3,t);const sv=.008*Math.sin(t*46);Q.hands=[[.10+sv,1.12,.17],[-.10+sv,1.12,.17]];Q.hq=[[-1.5,-.7,0],[-1.5,.7,0]];Q.cr=[.12,0,0];const tl=V(sx-.12,Math.max(.05,1.0-ln*.6),FZ+.55);put(D,Q,mixG(gaze(D,V(X.com,1.5,FZ-.7)),gaze(D,tl),E(u,.7,1.1)),{op:u>1.2?.5:0,wide:E(u,.8,1.4),bu:1,sm:-.7,bl:0});breath(D,t,0,1.4);
  place(K1,X.com-.05,0,FZ-.80,0);let R=STAND(5,t);const f=.03*Math.sin(t*9)*(u<3.4?1:0);R=reach(K1,R,0,V(sx+.05,1.14+f,FZ-.30),1,[-1.2,0,0],0,[1,-.5,-.3]);R=reach(K1,R,1,V(sx-.32,1.14-f,FZ-.30),1,[-1.2,0,0],0,[-1,-.5,-.3]);put(K1,R,gaze(K1,V(sx+.2,1.55,FZ+1)),{ba:.4,sm:-.3,bl:blink(5,t)});
  S.scroll.visible=true;const g=S.scroll.geometry,p=g.attributes.position,uv=g.attributes.uv,n=90,x0=sx-.13,y0=1.052,ze=FZ+.375;for(let i=0;i<=n;i++){const s=i/n*ln;let y,z;const a=.55,b=.98;if(s<a){z=FZ-.18+s;y=y0+.012*Math.sin(s*9)}else if(s<a+b){z=ze+.02+.05*Math.sin((s-a)/b*PI);y=y0-(s-a)*1.02}else{const q=s-a-b;z=ze+.03+q*.55;y=.035+.05*Math.abs(Math.sin(q*7))}for(let j=0;j<2;j++){const k=i*2+j;p.setXYZ(k,x0+(j-.5)*.26,y,z);uv.setXY(k,j,((ln-s)/3.7)%1)}}p.needsUpdate=uv.needsUpdate=true;g.computeVertexNormals();
  S.mand.visible=true;S.mand.position.set(X.com+.56,1.081,FZ+.26);if(t>=31.2)D.visible=false}
 /* 9. хода четверта — труси й мандарин */
 if(t>=T.w4&&t<T.seat){const x=walker(U,4,t,F({palm:1,look:V(wk[4](t)+5,1.6,-2.6),f:{sm:-.05,ba:.15,bl:blink(3,t)*.8}}));S.mand.visible=true;U.updateMatrixWorld(true);S.mand.position.copy(hand(U,1,V(0,-.085,0))).add(V(0,.050,0));breath(U,t,0,1.6);on(t,12.7,-2.0,turn(-.5,PI/2-.3,E(t,33.4,34.8)),O1,1,V(x,1.4,-1),{op:0,sm:-.4,bu:.9,wide:.2});on(t,13.5,-2.15,turn(-.6,PI/2-.3,E(t,34.4,35.8)),O2,4,V(x,1.4,-1),{op:0,sm:-.4,bu:.8,wide:.1})}
 /* 10. лавка */
 if(t>=T.seat){const u=t-T.seat,ch=t-T.cheers;const bz=-2.35;place(N,X.home+.36,0,bz+.02,-.12);place(U,X.home-.42,0,bz+.02,.12);const lift=E(ch,.3,.9)*(1-E(ch,1.9,2.5)),tch=Math.exp(-Math.pow((ch-1.10)/.20,2));const mid=V(X.home-.03,1.06,bz+.46);
  [[U,1,0,3,S.mand,-1],[N,-1,1,7,S.mand2,1]].forEach(([p,sd,hi,s,m,o])=>{let Q=SIT(s,t,.47);const sh=.004*Math.sin(t*43+s);Q.hip[0]+=sh;const rest=V(p.position.x-sd*-.10,.80,bz+.36);const tg=mid.clone().add(V(o*(.036+.05*(1-tch)),0,0));const mp=rest.clone().lerp(tg,lift);const h=mp.clone().add(V(o*.03,-.045,-.085));Q=reach(p,Q,hi,h,1,[0,hi?1.5:-1.5,0],0,[sd*1,-.7,-.2]);Q=reach(p,Q,1-hi,V(p.position.x-sd*.16,.66,bz+.30),1,[-1.2,0,0],0);Q.cr=[.12-.05*lift,0,0];p.updateMatrixWorld(true);m.visible=true;
   const oth=(p===U?N:U).position.clone().setY(1.24),fr=mp.clone();let g;const lk=p===U?E(u,.9,1.3)*(1-E(u,2.6,3.0)):E(u,1.7,2.1)*(1-E(u,3.1,3.5));const sn=E(t,45.3,45.9);g=mixG(mixG(gaze(p,fr,{eye:1.24}),gaze(p,V(X.home-2.6,2.5,.6),{eye:1.24}),sn),gaze(p,oth,{eye:1.24}),Math.max(lk,E(ch,.1,.5)*(1-E(ch,2.4,2.9))));put(p,Q,g,{bl:blink(s,t),sm:mix(-.5,.8,E(ch,.2,.7))*(1-.6*E(t,T.wide+1,T.wide+1.6)),bu:lk*.6,op:p===U&&ch>.55&&ch<1.0?.25:0});m.position.copy(mp);breath(p,t,s*.4,1.4)})}
 S.blobs.forEach(b=>b.visible=false);let bi=0;ALL.forEach(p=>{if(!p.visible||!S.blobs[bi])return;const b=S.blobs[bi++];b.visible=true;b.position.set(p.position.x,.012,p.position.z);b.material.opacity=.45})}
/* ---- камери ---- */
const c=(p,l,f,foc,a=.004,fill=0,sun)=>({p,l,f,foc,a,fill,sun});const sX=x=>[x,-1,9];
const wc=(k,o={})=>(t,u)=>{const x=wk[k](t);return c(V(x+(o.d||2.7),o.y||1.12,-1.0+(o.z??.55)),V(x,o.ly||1.14,-1.0+(o.lz??.12)),o.f||46,(o.d||2.7),.005,.5,sX(x))};
const SH=[
 [0,(t,u)=>c(V(X.atm-.05,1.44,FZ+1.62-.10*u),V(X.atm+.02,1.40,FZ+.2),52,1.4,.005,.3,sX(-9))],
 [T.face,(t,u)=>c(V(X.atm-.42,1.45,FZ+.22),V(X.atm-.02,1.39,FZ+.84),66,.76,.006,.55,sX(-9))],
 [T.rich,(t,u)=>{const k=ss(.05,1.15,u);return c(V(-8.2+1.75,mix(.35,1.35,k),-.62),V(-8.2,mix(.22,1.42,k),-.95),44,1.75,.006,.5,sX(-8))}],
 [T.w1,wc(1,{d:3.0,y:.95,ly:1.20,f:50})],
 [T.pha,(t,u)=>c(V(X.pha-.62,1.72,FZ-1.45),V(X.pha+.14,1.36,FZ+.4),54,2.1,.004,.75,sX(X.pha))],
 [T.ph2,(t,u)=>c(V(X.pha+.36,1.52,FZ+1.55-.10*u),V(X.pha-.0,1.50,FZ-.6),44,2.1,.005,.5,sX(X.pha))],
 [T.w2,wc(2,{z:1.1,lz:.0,d:2.5,y:1.2,ly:1.2,f:46})],
 [T.mkt,(t,u)=>c(V(X.mkt-1.75+.1*u,1.58,-.70),V(X.mkt+.42,1.22,-1.98),72,2.0,.004,.45,sX(X.mkt))],
 [T.mk2,(t,u)=>c(V(X.mkt+.30,1.72,-1.0-.05*u),V(X.mkt+.10,1.42,-2.7),48,1.8,.005,.5,sX(X.mkt))],
 [T.w3,wc(3,{z:1.1,lz:.0,d:2.5,y:1.2,ly:1.18,f:46})],
 [T.com,(t,u)=>c(V(X.com-.55,1.70,FZ-1.40),V(X.com+.24,1.34,FZ+.6),54,2.2,.004,.75,sX(X.com))],
 [T.com2,(t,u)=>c(V(X.com-1.75+.12*u,1.35,FZ+2.75),V(X.com+.12,.98,FZ+.45),50,2.9,.004,.4,sX(X.com))],
 [30.15,(t,u)=>c(V(X.com-.10,.80,FZ+1.55-.06*u),V(X.com-.03,.60,FZ+.40),36,1.12,.004,.5,sX(X.com))],
 [31.2,(t,u)=>c(V(X.com+.12,1.62,FZ+1.0-.08*u),V(X.com+.33,1.04,FZ+.12),50,1.0,.005,.5,sX(X.com))],
 [T.w4,wc(4,{z:1.1,lz:.0,d:3.1,y:.92,ly:1.02,f:50})],
 [T.seat,(t,u)=>c(V(X.home+.10,1.12,.55-.10*u),V(X.home-.03,.88,-2.35),48,2.8,.004,.45,sX(X.home))],
 [T.cheers,(t,u)=>c(V(X.home+.06,1.22,-.16-.05*u),V(X.home-.03,1.05,-2.3),52,2.0,.005,.5,sX(X.home))],
 [T.wide,(t,u)=>c(V(X.home-.3,1.35+.10*u,2.0+.22*u),V(X.home-.0,1.12,-2.35),48,4.6+.4*u,.003,.35,sX(X.home))]];
director(C,SH,{update,dur:DUR,people:ALL});
