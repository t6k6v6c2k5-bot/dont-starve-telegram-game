// Хлеб и мелочи
import * as THREE from 'three';
import {mesh,ell,rbox,smin,smax,ss,mix,clamp,len} from './sdf.js';
let LG=null;
const slash=(x,z)=>{let m=0;for(let i=-2;i<=2;i++){const u=x-i*.052,v=z;const a=u*.82+v*.57,b=-u*.57+v*.82;m=Math.max(m,ss(.0085,.003,Math.abs(a))*ss(.05,.036,Math.abs(b)))}return m};
function geos(){if(LG)return LG;
 const paint=(g,f)=>{const p=g.attributes.position,n=g.attributes.normal,c=[];for(let i=0;i<p.count;i++)c.push(...f(p.getX(i),p.getY(i),p.getZ(i),n.getY(i)));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g};
 const bat=mesh((x,y,z)=>{const d=smax(ell(x,y,z,0,0,0,.155,.05,.052),-(y+.04),.02);return d+slash(x,z)*ss(.0,.03,y)*.007},[-.17,-.06,-.07],[.17,.07,.07],.0045);
 paint(bat,(x,y,z,ny)=>{const s=slash(x,z)*ss(.0,.03,y),t=ss(-.045,.03,y);const a=[mix(.62,.50,t),mix(.36,.21,t),mix(.13,.055,t)];return[mix(a[0],.86,s*.8),mix(a[1],.62,s*.8),mix(a[2],.30,s*.8)]});
 const brick=mesh((x,y,z)=>smin(rbox(x,y,z,0,-.012,0,.105,.045,.06,.018),ell(x,y,z,0,.03,0,.108,.035,.063),.02),[-.13,-.07,-.08],[.13,.08,.08],.005);
 paint(brick,(x,y,z)=>{const t=ss(-.02,.04,y);return[mix(.40,.20,t),mix(.21,.085,t),mix(.085,.03,t)]});return LG={bat,brick}}
let LM=null;
export function loaf(kind=0,seed=0){const G=geos();if(!LM)LM=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.5,clearcoat:.25,clearcoatRoughness:.45});
 const m=new THREE.Mesh(kind?G.brick:G.bat,LM);m.castShadow=m.receiveShadow=true;const s=1+Math.sin(seed*12.9)*.05;m.scale.setScalar(s);return m}
