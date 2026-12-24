import * as THREE from 'three';
export const len=Math.hypot, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
export const ell=(x,y,z,cx,cy,cz,a,b,c)=>{x-=cx;y-=cy;z-=cz;const k0=len(x/a,y/b,z/c),k1=len(x/a/a,y/b/b,z/c/c);return k1<1e-6?-Math.min(a,b,c):k0*(k0-1)/k1};
export const rbox=(x,y,z,cx,cy,cz,a,b,c,r)=>{x=Math.abs(x-cx)-a+r;y=Math.abs(y-cy)-b+r;z=Math.abs(z-cz)-c+r;return len(Math.max(x,0),Math.max(y,0),Math.max(z,0))+Math.min(Math.max(x,y,z),0)-r};
// naive surface nets -> smooth mesh with SDF normals
export function mesh(f,lo,hi,h){
  const nx=Math.ceil((hi[0]-lo[0])/h)+1,ny=Math.ceil((hi[1]-lo[1])/h)+1,nz=Math.ceil((hi[2]-lo[2])/h)+1;
  const g=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)g[id(i,j,k)]=f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);
  const vi=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[];
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const c=[];let m=0;for(let q=0;q<8;q++){const v=g[id(i+(q&1),j+(q>>1&1),k+(q>>2))];c.push(v);if(v<0)m|=1<<q}
    if(m===0||m===255)continue;let X=0,Y=0,Z=0,n=0;
    for(const[a,b]of E){if((c[a]<0)===(c[b]<0))continue;const t=c[a]/(c[a]-c[b]);X+=(a&1)+t*((b&1)-(a&1));Y+=(a>>1&1)+t*((b>>1&1)-(a>>1&1));Z+=(a>>2)+t*((b>>2)-(a>>2));n++}
    vi[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+X/n)*h,lo[1]+(j+Y/n)*h,lo[2]+(k+Z/n)*h);
  }
  const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const s=g[id(i,j,k)]<0;
    if(s!==(g[id(i+1,j,k)]<0))quad(vi[id(i,j-1,k-1)],vi[id(i,j,k-1)],vi[id(i,j,k)],vi[id(i,j-1,k)],!s);
    if(s!==(g[id(i,j+1,k)]<0))quad(vi[id(i-1,j,k-1)],vi[id(i-1,j,k)],vi[id(i,j,k)],vi[id(i,j,k-1)],!s);
    if(s!==(g[id(i,j,k+1)]<0))quad(vi[id(i-1,j-1,k)],vi[id(i,j-1,k)],vi[id(i,j,k)],vi[id(i-1,j,k)],!s);
  }
  const N=[],A=[],e=h*.5;
  for(let v=0;v<P.length;v+=3){let x=P[v],y=P[v+1],z=P[v+2],a,b,c,l;
    for(let q=0;q<2;q++){a=f(x+e,y,z)-f(x-e,y,z);b=f(x,y+e,z)-f(x,y-e,z);c=f(x,y,z+e)-f(x,y,z-e);l=len(a,b,c)||1;a/=l;b/=l;c/=l;const d=clamp(f(x,y,z),-h,h);x-=a*d;y-=b*d;z-=c*d}
    P[v]=x;P[v+1]=y;P[v+2]=z;N.push(a,b,c);
    let o=0;for(let q=1;q<5;q++){const D=q*.09;o+=(D-f(x+a*D,y+b*D,z+c*D))/(1<<q)}A.push(clamp(1-3.2*o));}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));G.setAttribute('ao',new THREE.Float32BufferAttribute(A,1));G.setIndex(I);return G}
