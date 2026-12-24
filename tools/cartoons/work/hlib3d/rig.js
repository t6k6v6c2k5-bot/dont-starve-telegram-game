// Поза в координатах людини: руки/ноги — завжди в просторі людини (hs:0), щоб легко змішувати й тягнутися до світових точок
import * as THREE from 'three';import {ss,mix,clamp} from './sdf.js';import {PI,E,stand,sit,gaze,act,blink} from './act.js';import {gait} from './people.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const DE=[[.35,-.25,-1],[-.35,-.25,-1]],z3=[0,0,0],L3=(a,b,k)=>(a||z3).map((v,i)=>mix(v,(b||z3)[i],k));
export const norm=(Q)=>{const h=Q.hip||[0,.86,0];return{hip:h,hr:Q.hr||z3,cr:Q.cr||z3,nr:z3,hs:0,hands:(Q.hands||[[.215,-.31,.08],[-.215,-.31,.08]]).map(a=>Q.hs?[a[0]+h[0],a[1]+h[1]+.28,a[2]+h[2]+.03+Math.sin((Q.hr?.[0]||0)+(Q.cr?.[0]||0)*.5)*.25]:a),elb:DE.map((d,i)=>Q.elb?.[i]||d),fist:Q.fist||[0,0],palm:Q.palm,hq:[Q.hq?.[0]||z3,Q.hq?.[1]||z3],feet:Q.feet.map(f=>({p:f.p,r:f.r||0,ku:f.ku||0,yaw:f.yaw}))}};
export const lerpQ=(a,b,k)=>k<=0?a:k>=1?b:{hip:L3(a.hip,b.hip,k),hr:L3(a.hr,b.hr,k),cr:L3(a.cr,b.cr,k),nr:z3,hs:0,hands:a.hands.map((h,i)=>L3(h,b.hands[i],k)),elb:a.elb.map((h,i)=>L3(h,b.elb[i],k)),fist:k<.5?a.fist:b.fist,palm:k<.5?a.palm:b.palm,hq:a.hq.map((h,i)=>L3(h,b.hq[i],k)),feet:a.feet.map((f,i)=>({p:L3(f.p,b.feet[i].p,k),r:mix(f.r,b.feet[i].r,k),ku:mix(f.ku,b.feet[i].ku,k),yaw:f.yaw}))};
export const STAND=(s,t,o)=>norm(stand(s,t,o)),SIT=(s,t,h,o)=>norm(sit(s,t,h,o)),WALK=(d,run)=>norm(gait(d,run));
export const place=(p,x,y,z,ry)=>{p.position.set(x,y,z);p.rotation.set(0,ry,0);p.updateMatrixWorld(true)};
export const loc=(p,w)=>{const v=p.worldToLocal(w.clone());return[v.x,v.y,v.z]};
// тягнеться зап'ястям до світової точки з вагою k
export const reach=(p,Q,i,w,k=1,hq,fist,elb)=>{if(k<=0)return Q;Q.hands=Q.hands.slice();Q.hands[i]=L3(Q.hands[i],loc(p,w),k);if(hq){Q.hq=Q.hq.slice();Q.hq[i]=L3(Q.hq[i],hq,k)}if(fist!=null&&k>.5){Q.fist=Q.fist.slice();Q.fist[i]=fist}if(elb){Q.elb=Q.elb.slice();Q.elb[i]=L3(Q.elb[i],elb,k)}return Q};
export const hand=(p,i,o)=>p.hands[i].localToWorld(o||V(0,-.085,0));   // точка в долоні
// долоня: напрямок, куди вона дивиться (простір людини), напр. palm(Q,1,[0,-1,0]) — донизу
export const palm=(Q,i,d)=>{Q.palm=(Q.palm||[null,null]).slice();Q.palm[i]=d;return Q};
// рух по прямій: m(t) — координата; ходьба ↔ стійка за швидкістю
export const speed=(m,t)=>(m(t+.04)-m(t-.04))/.08;
export const mover=(s,t,m,k0=1)=>{const v=Math.abs(speed(m,t)),k=ss(.04,.42,v);return lerpQ(STAND(s,t),WALK(m(t)*k0),k)};
export const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
// підкоригувати точку так, щоб у world опинилась палма: зап'ястя вище за неї на .085 (рука вниз)
export const go=(p,Q,g,f)=>act(p,Q,g,f);
