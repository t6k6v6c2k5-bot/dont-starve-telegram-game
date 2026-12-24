// Общее для актёров и машин: интерполяция, взгляд, позы
import * as THREE from 'three';import {ss,mix,clamp} from './sdf.js';
export const PI=Math.PI,at=(t,a,b)=>clamp((t-a)/(b-a)),E=(t,a,b)=>ss(a,b,t),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const key=(t,K)=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<K[i][0]){const a=K[i-1],b=K[i];return mix(a[1],b[1],ss(a[0],b[0],t))}return K[K.length-1][1]};
export const mono=K=>{const n=K.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((K[i+1][1]-K[i][1])/(K[i+1][0]-K[i][0]));m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]);return t=>{if(t<=K[0][0])return K[0][1];if(t>=K[n-1][0])return K[n-1][1];let i=0;while(t>K[i+1][0])i++;const h=K[i+1][0]-K[i][0],u=(t-K[i][0])/h;return(2*u*u*u-3*u*u+1)*K[i][1]+(u*u*u-2*u*u+u)*h*m[i]+(-2*u*u*u+3*u*u)*K[i+1][1]+(u*u*u-u*u)*h*m[i+1]}};
const v=new THREE.Vector3(),e=new THREE.Vector3(),q=new THREE.Quaternion();
// куди дивиться: ціль у світі → поворот голови + очі; працює й для людини всередині машини
export function gaze(p,tgt,{head=.72,eye=1.58,body=0}={}){p.updateWorldMatrix(true,false);v.copy(tgt);p.worldToLocal(v);e.set(0,eye,0);v.sub(e);const yaw=wrap(Math.atan2(v.x,v.z)-body),pit=-Math.atan2(v.y,Math.hypot(v.x,v.z)),hy=clamp(yaw*head,-1.25,1.25),hp=clamp(pit*.55,-.5,.6);return{ry:hy,rx:hp,lx:clamp((yaw-hy)/.62,-1,1),ly:clamp(-(pit-hp)/.42,-1,1)}}
export const mixG=(a,b,k)=>({ry:mix(a.ry,b.ry,k),rx:mix(a.rx,b.rx,k),lx:mix(a.lx,b.lx,k),ly:mix(a.ly,b.ly,k)});
export const blink=(s,t)=>{const p=((t+s*1.9)%(2.7+s%1.3));return p<.14?Math.sin(p/.14*PI):0};
export const stand=(s,t,o={})=>{const b=Math.sin(t*1.7+s)*.004,w=Math.sin(t*.55+s)*.014;return{hip:[w,.845+b,0],hr:[0,0,0],cr:[.03+b*2,Math.sin(t*.4+s)*.03,0],nr:[0,0,0],hs:1,hands:[[.215,-.31,.08],[-.215,-.31,.08]],feet:[{p:[.115,.09,.02]},{p:[-.115,.09,-.02]}],...o}};
export const sit=(s,t,h=.47,o={})=>({hip:[0,h+.06+Math.sin(t*1.7+s)*.003,0],hr:[-.05,0,0],cr:[.10+Math.sin(t*1.7+s)*.008,0,0],nr:[0,0,0],hs:1,hands:[[.17,-.17,.30],[-.17,-.17,.30]],feet:[{p:[.13,.09,.40],ku:.5},{p:[-.13,.09,.36],ku:.5}],...o});
export const mixH=(a,b,k)=>a.map((h,i)=>h.map((x,j)=>mix(x,b[i][j],k)));
export const act=(p,P,g,f={})=>{P.nr=[g.rx+(f.nod||0),g.ry,f.tilt||0];p.pose(P);p.head.set({lx:g.lx,ly:g.ly,...f})};
