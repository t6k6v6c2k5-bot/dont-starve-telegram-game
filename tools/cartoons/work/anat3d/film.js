// Анатомічний стенд: персонажі з усіх боків і типові положення рук. t = номер сторінки.
import * as THREE from 'three';import {core} from '../hlib3d/core.js';import {person} from '../hlib3d/people.js';import {RB,wall,point} from '../hlib3d/room.js';import {kit,std} from '../hlib3d/kit.js';
import {gaze,act} from '../hlib3d/act.js';import {STAND,SIT,WALK,norm,place,reach} from '../hlib3d/rig.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);const C=core({world:s=>{const K=kit(s);const m=std({color:0x8f979c,roughness:.95});const f=wall(K,14,14,m,0,0,0,0,-Math.PI/2);wall(K,14,6,m,0,3,-3);return{}},sd:[.4,.8,.7],sunI:3.2,hemi:[0xdfe8f5,0x9a9088,1.0],fog:[0x9aa0a4,.001],env:[0,-1.2,0],envI:.5});const {scene,cam}=C;C.setSun(0,0,5);
const mk=o=>{const p=person(o);scene.add(p);return p};
const A=mk({key:'ta',tone:0xe0a27c,stub:.8,hat:'beanie',hatCol:0x2f5a86,top:'jacket',topCol:0xb8622a,w:1.08,belly:.55,chub:1.08,nose:1.2,must:1}),B=mk({key:'tb',tone:0xeab795,stub:0,hairCol:0x7a2e1a,bun:1,top:'jacket',topCol:0x8a2a5a,w:.94,jaw:.92,nose:.9}),D=mk({key:'tc',tone:0xe2a988,stub:.5,hairCol:0xe6e4de,must:1.4,mustCol:0xe4e0d8,top:'tank',topCol:0xe8e6e0,boxers:1,pantCol:0x2a4aa0,w:1,belly:.35}),G=mk({key:'td',tone:0xe2a684,stub:1,hair:false,shades:1,top:'suit',topCol:0x15161a,w:1.2,jaw:1.22,chub:1.16});
const P=[A,B,D,G],XS=[-1.05,-.35,.35,1.05];const c=(p,l,f)=>{cam.position.set(...p);cam.lookAt(...l);cam.fov=f;C.lens(4,0)};C.fill.intensity=.5;
const HP=[Q=>Q, // 0 спокій
 (Q,p)=>{for(const i of[0,1]){reach(p,Q,i,p.localToWorld(V((i?-1:1)*.2,.95,.36)),1,[-1.2,0,0])}return Q}, // стіл, долоні вниз
 (Q,p)=>{for(const i of[0,1])reach(p,Q,i,p.localToWorld(V((i?-1:1)*.05,1.17,.24)),1,[-2.2,0,0]);return Q}, // притиснуті
 (Q,p)=>{reach(p,Q,1,p.localToWorld(V(-.30,1.45,.2)),1,[-2.4,0,0]);reach(p,Q,0,p.localToWorld(V(.16,1.2,.36)),1,[0,-1.5,0]);return Q}, // помах і долоня вгору
 (Q,p)=>{reach(p,Q,1,p.localToWorld(V(-.12,1.12,.42)),1,[0,0,0],1);reach(p,Q,0,p.localToWorld(V(.05,1.12,.40)),1,[-1.9,0,0]);return Q}];
window.dry=()=>true;window.DUR=8;window.frame=(t,q)=>{const n=Math.floor(t+.01);P.forEach((p,k)=>{let ry=0,Q;if(n<3){ry=[0,Math.PI/2,Math.PI][n]}else ry=.45*(k<2?1:-1);place(p,XS[k],0,0,ry);Q=STAND(k,0);if(n>=3)Q=HP[Math.min(4,n-2)](Q,p);const l=n===1?.4:0;act(p,Q,{ry:n===7?1.1:0,rx:l,lx:0,ly:0},{})});scene.updateMatrixWorld(true);const o=window.OV;if(o)c(o.slice(0,3),o.slice(3,6),o[6]);else c([0,1.35,4.6],[0,1.12,0],46);return C.render(t,1,q)};window.ready=true;
