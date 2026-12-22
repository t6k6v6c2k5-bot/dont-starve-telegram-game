import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {mesh,ell,rbox,smin,smax,ss,mix,clamp,len} from './sdf.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Q=new URLSearchParams(location.search), SC=+(Q.get('s')||1);
const W=Math.round(1080*SC),H=Math.round(1920*SC);
const R=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setSize(W,H);R.setPixelRatio(1);R.autoClear=true;document.body.appendChild(R.domElement);
R.outputColorSpace=THREE.LinearSRGBColorSpace;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,W/H,.1,400);cam.layers.enable(1);
const TL=await(await fetch('/timeline.json')).json(),L=TL.L;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};

/* ---------- shared lighting ---------- */
const U={t:{value:0},lan:{value:V(-3.6,1.75,-1.9)},lanI:{value:1},st:{value:V(0,-9,0)},stC:{value:new THREE.Color()},stI:{value:0},gold:{value:0},head:{value:new THREE.Matrix4()},smile:{value:0},wetY:{value:0}};
const NOISE=`
float h11(float n){return fract(sin(n)*43758.5453);}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h33(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+1.7;a*=.5;}return s;}`;
const LIT=`uniform float t,lanI,stI,gold;uniform vec3 lan,st,stC;
const vec3 MD=vec3(.46,.62,-.63);const vec3 MC=vec3(.42,.6,1.);
vec3 lit(vec3 p,vec3 n,float w){
 vec3 c=mix(vec3(.018,.028,.055),vec3(.075,.12,.24),n.y*.5+.5);
 c+=MC*.55*max((dot(n,MD)+w)/(1.+w),0.);
 c+=vec3(.12,.17,.3)*max((dot(n,normalize(vec3(-.3,.35,.9)))+w)/(1.+w),0.);
 vec3 d=lan-p;float l=length(d);c+=vec3(1.,.47,.16)*7.*lanI*max((dot(n,d/l)+w)/(1.+w),0.)/(1.+l*l*.75);
 d=st-p;l=length(d);c+=stC*stI*max((dot(n,d/l)+w+.1)/(1.1+w),0.)/(.25+l*l*.9);
 c+=vec3(1.,.55,.16)*gold*.16*(n.y*.4+.6);
 return c;}
vec3 fogc(vec3 c,vec3 p){float d=length(p-cameraPosition);float f=1.-exp(-pow(max(d-6.,0.)*.021,1.25));return mix(c,mix(vec3(.05,.085,.17),vec3(.2,.13,.1),gold*.35),f);}`;
const mat=(vs,fs,x={})=>new THREE.ShaderMaterial({uniforms:{...U,...(x.u||{})},vertexShader:vs,fragmentShader:NOISE+LIT+fs,side:x.side??THREE.FrontSide,transparent:!!x.tr,depthWrite:x.dw??!x.tr,blending:x.bl??THREE.NormalBlending});
const VS=`attribute float ao;varying vec3 vP,vN,vO;varying float vA;void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);
#ifdef USE_INSTANCING
w=modelMatrix*instanceMatrix*vec4(position,1.);
#endif
vP=w.xyz;mat3 m=mat3(modelMatrix);
#ifdef USE_INSTANCING
m=m*mat3(instanceMatrix);
#endif
vN=normalize(m*normal);vA=ao;gl_Position=projectionMatrix*viewMatrix*w;}`;
const VA='varying vec3 vP,vN,vO;varying float vA;';

/* ---------- Kapi ---------- */
const PIV=V(0,.62,.15);
const headF=(x,y,z)=>{x=Math.abs(x);
  let d=ell(x,y,z,0,.36,.34,.54,.5,.62);
  d=smin(d,rbox(x,y,z,0,.255,.9,.37,.365,.58,.22),.3);
  d=smin(d,ell(x,y,z,.24,.12,.98,.24,.24,.36),.16);
  d=smin(d,ell(x,y,z,0,.45,1.36,.2,.13,.13),.12);
  d=smin(d,ell(x,y,z,.36,.62,.5,.16,.13,.22),.16);
  d=smax(d,-ell(x,y,z,.12,.44,1.5,.05,.032,.07),.04);
  const ex=x-.42,ey=y-.83,ez=z-.08;let e=ell(ex*.93-ey*.36,ex*.36+ey*.93,ez,0,0,0,.125,.145,.075);
  e=smax(e,-ell(ex*.93-ey*.36,ex*.36+ey*.93,ez,0,.02,.08,.08,.095,.06),.04);return smin(d,e,.07)};
const bodyF=(x,y,z)=>smin(smin(ell(x,y,z,0,-.12,-1.15,1.12,1.08,1.6),ell(x,y,z,0,.1,-.1,.8,.85,.75),.5),headF(x-PIV.x,y-PIV.y,z-PIV.z),.32);
const gk=mesh(bodyF,[-1.35,-.7,-2.9],[1.35,1.95,2.0],.045);
{const p=gk.attributes.position,w=[],fl=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i)-PIV.y,z=p.getZ(i)-PIV.z;w.push(ss(-.45,.3,y*.45+z*.9));
  const muz=ss(.75,1.35,z),ear=ss(.74,.82,y)*ss(.3,.38,Math.abs(x));const ex=Math.abs(x)-.43,ey=y-.6,ez=z-.75;fl.push(mix(mix(1,.28,muz),.16,ear)*ss(.07,.2,len(ex,ey,ez))*(z<.2?1.25:1))}
 gk.setAttribute('hw',new THREE.Float32BufferAttribute(w,1));gk.setAttribute('fl',new THREE.Float32BufferAttribute(fl,1))}
const kapi=new THREE.Group();scene.add(kapi);
const NS=18,furV=`attribute float ao,hw,fl;uniform mat4 head;uniform float sh,t;varying vec3 vP,vN,vO;varying float vA,vF;
void main(){vO=position;vA=ao;vF=fl;vec3 flow=normalize(vec3(position.x*.25,-.55,-1.));flow-=normal*dot(flow,normal);
 vec3 p=position+(normal*(1.-sh*.35)+flow*sh*.85)*sh*.12*fl;p.x+=sin(t*1.3+position.z*3.)*.006*sh;
 p=mix(p,(head*vec4(p,1.)).xyz,hw);vec3 n=normalize(mix(normal,mat3(head)*normal,hw));
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
const furF=VA+`varying float vF;uniform float sh,smile;
void main(){vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vO*46.;q+=1.1*(vec3(vn(vO*13.),vn(vO*13.+7.),vn(vO*13.+15.))-.5);vec3 c=floor(q),r=h33(c);float ln=.35+.65*r.x;
 if(sh>0.){float d=length(fract(q)-.5-(r-.5)*.5);if(vF<.03||sh>ln||d>.62*(1.-sh/ln*.85))discard;}
 vec3 o=vO-vec3(0.,.62,.15);
 float big=fbm(vO*2.6);vec3 col=mix(vec3(.34,.145,.05),vec3(.66,.33,.125),big*.8+r.y*.35);
 col=mix(col,vec3(.63,.38,.19),smoothstep(.25,-.15,o.y)*.55);
 float mz=smoothstep(.85,1.42,o.z);col=mix(col,vec3(.17,.085,.05),mz*smoothstep(.12,.42,o.y)*.85);
 float ear=smoothstep(.8,.95,o.y)*smoothstep(.3,.4,abs(o.x));col=mix(col,vec3(.24,.11,.07),ear*.6);
 float nose=smoothstep(.2,.13,length((o-vec3(0.,.46,1.44))*vec3(.85,1.25,.9)));col=mix(col,vec3(.045,.028,.028),nose);
 float my=.13+smile*(1.5*o.x*o.x-.03)-.05*(1.-smile)*o.x*o.x*4.;
 float m=smoothstep(.02,.008,abs(o.y-my))*step(1.05,o.z)*smoothstep(.27,.22,abs(o.x));
 m=max(m,smoothstep(.014,.005,abs(o.x))*step(my,o.y)*step(o.y,.33)*step(1.2,o.z));col=mix(col,vec3(.03,.014,.012),m*.92);
 col=mix(col,vec3(.75,.27,.2),.32*smoothstep(.17,.05,length(o-vec3(sign(o.x)*.4,.26,.86))));
 float wet=smoothstep(.22,.02,vP.y);col*=1.-.5*wet;
 float occ=mix(.42,1.12,sh)*mix(.35,1.,vA);if(vF<.03)occ=mix(.35,1.,vA);
 vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
 vec3 L=lit(vP,n,.35);float rim=pow(1.-max(dot(n,v),0.),3.);
 vec3 c2=col*L*occ*1.75+rim*(1.-nose)*(MC*.3*max(dot(n,MD)+.4,0.)+vec3(1.,.5,.2)*.05*lanI)*(.3+sh);
 float sp=pow(max(dot(n,normalize(v+normalize(vec3(-.3,.6,.7)))),0.),40.);c2+=sp*(nose*.05+wet*.1);
 gl_FragColor=vec4(fogc(c2,vP),1.);}`;
for(let i=0;i<NS;i++){const m=new THREE.Mesh(gk,mat(furV,furF,{u:{sh:{value:i/(NS-1)}}}));m.frustumCulled=false;if(i%5)m.layers.set(1);kapi.add(m)}
const head=new THREE.Group();kapi.add(head);
const lid={value:0},joy={value:0},gaze={value:new THREE.Vector2()};
for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.135,40,30),mat(`varying vec3 vP,vN,vO;void main(){vO=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
 `varying vec3 vP,vN,vO;uniform float lid,joy;uniform vec2 gaze;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
 vec2 e=vO.xy;float r=length(e-gaze*.35);vec3 c=mix(vec3(.004),vec3(.16,.062,.018),smoothstep(.4,.62,r)*smoothstep(.95,.7,r));c=mix(c,vec3(.02,.012,.01),smoothstep(.72,.84,r));
 c*=lit(vP,n,.4)*2.;vec3 rf=reflect(-v,n);c+=.35*smoothstep(.35,.9,rf.y)*vec3(.12,.2,.4);
 vec2 hp=e-vec2(-.26,.36);c+=vec3(1.5)*smoothstep(.2,.14,length(hp));c+=vec3(.5)*smoothstep(.1,.05,length(e-vec2(.24,-.26)));
 c+=stC*min(stI,3.)*.5*pow(max(dot(rf,normalize(st-vP)),0.),60.);
 float up=mix(.92,-.12,lid)+(1.-2.*lid)*0.-e.x*e.x*mix(.55,-.9*joy,lid);float lo=mix(-.95,-.16,lid)+e.x*e.x*mix(.5,-.9*joy,lid);
 float L=max(smoothstep(-.03,.03,e.y-up),smoothstep(-.03,.03,lo-e.y));vec3 sk=vec3(.30,.14,.055)*lit(vP,n,.35)*1.25;
 float ln=smoothstep(.1,.02,min(abs(e.y-up),abs(e.y-lo)));sk=mix(sk,vec3(.01),ln*.9);c=mix(c,sk,L);
 gl_FragColor=vec4(fogc(c,vP),1.);}`,{u:{lid,joy,gaze}}));
 e.position.set(s*.375,.6,.70);e.rotation.set(-.12,s*.62,0);head.add(e)}

/* ---------- mandarin ---------- */
const mand=new THREE.Group();scene.add(mand);
{const g=mesh((x,y,z)=>ell(x,y,z,0,0,0,.27,.225,.27)+.02*Math.exp(-(x*x+z*z)*160)*(y>0?1:0),[-.32,-.3,-.32],[.32,.3,.32],.02);
 mand.add(new THREE.Mesh(g,mat(VS,VA+`void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);vec3 q=vO*42.;float b=vn(q);n=normalize(n+.35*(vec3(vn(q+vec3(.3,0,0)),vn(q+vec3(0,.3,0)),vn(q+vec3(0,0,.3)))-b));
 vec3 c=mix(vec3(1.,.17,.004),vec3(1.,.27,.01),fbm(vO*6.));c=mix(c,vec3(.45,.4,.05),smoothstep(.09,.02,length(vO.xz))*step(0.,vO.y)*.7);
 vec3 L=lit(vP,n,.45);vec3 o=c*L*1.9+c*.05;o+=.5*pow(max(dot(n,normalize(v+normalize(vec3(-.4,.7,.6)))),0.),50.)*vec3(.7,.8,1.);o+=c*.18*pow(1.-max(dot(n,v),0.),2.5);gl_FragColor=vec4(fogc(o,vP),1.);}`)));
 const lf=mat(VS,VA+`void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=mix(vec3(.06,.26,.05),vec3(.16,.42,.09),smoothstep(.0,.02,abs(vO.x)));gl_FragColor=vec4(fogc(c*lit(vP,n,.5)*2.2,vP),1.);}`,{side:THREE.DoubleSide});
 for(const[a,s]of[[.5,1],[2.7,.75]]){const p=new THREE.PlaneGeometry(1,1,8,14),q=p.attributes.position;for(let i=0;i<q.count;i++){const u=q.getY(i)+.5,x=q.getX(i),w=.17*Math.sin(Math.PI*Math.pow(u,.8))*s;q.setXYZ(i,x*w,.09*Math.sin(u*2.6)*s+Math.abs(x)*w*.5,u*.33*s)}p.computeVertexNormals();const m=new THREE.Mesh(p,lf);m.position.y=.215;m.rotation.y=a;mand.add(m)}
 const st=new THREE.Mesh(new THREE.CylinderGeometry(.012,.018,.09,8),lf);st.position.y=.24;mand.add(st)}

/* ---------- little star ---------- */
const star=new THREE.Group();scene.add(star);const warm={value:0},sEye={value:1};
{const K=[.809016994,-.587785252];const s2=(x,y,r,rf)=>{x=Math.abs(x);let d=Math.max(K[0]*x+K[1]*y,0)*2;x-=d*K[0];y-=d*K[1];d=Math.max(-K[0]*x+K[1]*y,0)*2;x-=-d*K[0];y-=d*K[1];x=Math.abs(x);y-=r;const bx=rf*-K[1],by=rf*K[0]-1,h=clamp((x*bx+y*by)/(bx*bx+by*by),0,r);return len(x-bx*h,y-by*h)*Math.sign(y*bx-x*by)};
 const f=(x,y,z)=>{const d=s2(x,y,.36,.62)-.075;return smax(d,Math.abs(z)-.13-.16*clamp(-d*2.4),.16)};
 const g=mesh(f,[-.55,-.55,-.34],[.55,.55,.34],.022);
 star.add(new THREE.Mesh(g,mat(VS,VA+`uniform float warm;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float nv=max(dot(n,v),0.);
 vec3 a=vec3(.2,.31,.5),b=vec3(1.,.38,.035);vec3 c=mix(a,b,warm);vec3 L=lit(vP,n,.5)-stC*stI*.0;
 vec3 o=c*min(L,vec3(1.6))*mix(1.35,.35,warm)+c*mix(.05,1.15,warm)*(.35+.65*nv*nv);o+=mix(vec3(.25,.4,.8)*.5,vec3(1.,.42,.06)*.8,warm)*pow(1.-nv,2.2);
 float ch=0.;if(vO.z>0.)ch=smoothstep(.075,.03,length((vec2(abs(vO.x),vO.y)-vec2(.205,-.045))*vec2(1.,1.3)));o=mix(o,mix(vec3(.45,.3,.55),vec3(1.5,.42,.25),warm),ch*.6);
 float fr=(1.-warm)*smoothstep(.55,.75,vn(vO*34.))*.07;o+=fr*vec3(.6,.8,1.);gl_FragColor=vec4(fogc(o,vP),1.);}`,{u:{warm}})));
 const dk=new THREE.MeshBasicMaterial({color:new THREE.Color(.012,.008,.02)}),wh=new THREE.MeshBasicMaterial({color:new THREE.Color(1.3,1.3,1.3)});
 star.eyes=[];for(const s of[-1,1]){const e=new THREE.Group();const m=new THREE.Mesh(new THREE.SphereGeometry(.05,24,18),dk);m.scale.set(.85,1.2,.5);e.add(m);const h=new THREE.Mesh(new THREE.SphereGeometry(.016,12,10),wh);h.position.set(-.012,.024,.024);e.add(h);e.position.set(s*.115,.035,.262);star.add(e);star.eyes.push(e)}
 const arc=u=>{const p=[];for(let i=0;i<=16;i++){const a=-1+i/8;p.push(V(a*.05,-.055+u*(a*a-.5)*.045,.283))}return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),20,.0095,8)};
 star.sad=new THREE.Mesh(arc(-1),dk);star.happy=new THREE.Mesh(arc(1.35),dk);star.add(star.sad,star.happy)}
const glowM=(c)=>new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(...c)},a:{value:1}},vertexShader:`varying vec2 u;void main(){u=uv*2.-1.;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*m;}`,
 fragmentShader:`varying vec2 u;uniform vec3 c;uniform float a;void main(){float r=length(u);float g=pow(max(1.-r,0.),3.);float k=max(0.,1.-abs(u.x)*30.)*pow(max(1.-abs(u.y),0.),4.)+max(0.,1.-abs(u.y)*30.)*pow(max(1.-abs(u.x),0.),4.);gl_FragColor=vec4(c*(g+k*.35)*a,1.);}`,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
const halo=new THREE.Mesh(new THREE.PlaneGeometry(2,2),glowM([1,.6,.2]));halo.position.z=-.1;scene.add(halo);
const trail=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({uniforms:{a:{value:0},c:{value:new THREE.Color(.6,.8,1.4)}},vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 u;uniform float a;uniform vec3 c;void main(){float w=u.y;float d=abs(u.x-.5)*2.;gl_FragColor=vec4(c*a*2.*pow(1.-w,2.)*pow(max(1.-d,0.),3.),1.);}`,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));scene.add(trail);trail.frustumCulled=false;

/* ---------- world ---------- */
const sky=new THREE.Mesh(new THREE.SphereGeometry(200,48,32),mat(`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}`,
`varying vec3 d;void main(){vec3 r=normalize(d);float y=r.y;vec3 c=mix(vec3(.055,.095,.19),vec3(.008,.014,.045),smoothstep(-.02,.62,y));c+=vec3(.05,.03,.07)*smoothstep(.3,.0,abs(y-.1));
 float mw=exp(-pow(dot(r,normalize(vec3(.75,.35,.55)))*3.2,2.));float f=fbm(r*5.);c+=mw*(vec3(.05,.055,.12)*f*1.5+vec3(.05,.025,.05)*pow(f,3.)*4.);
 for(int i=0;i<2;i++){float s=i==0?70.:130.;vec3 q=r*s,ce=floor(q),h=h33(ce+float(i)*9.);float dd=length(fract(q)-.5-(h-.5)*.6);float tw=.65+.35*sin(t*(1.+h.y*3.)+h.z*40.);c+=step(.93-.03*mw,h.x)*smoothstep(.16,.0,dd)*tw*mix(vec3(.6,.75,1.),vec3(1.,.85,.65),h.y)*(i==0?1.7:.9)*smoothstep(.02,.2,y);}
 float m=dot(r,normalize(MD));vec3 mn=vec3(1.5,1.6,1.75)*(.72+.3*fbm(r*38.));c+=vec3(.2,.3,.55)*pow(max(m,0.),60.)*.55+vec3(.3,.4,.6)*pow(max(m,0.),900.)*.7;c=mix(c,mn,smoothstep(.99885,.99905,m));
 float az=atan(r.x,-r.z);for(int i=0;i<3;i++){float k=float(i);float hgt=.2-.05*k+.13*(fbm(vec3(az*(2.4+k),k*7.+2.,0.))-.45)*(1.8-.35*k)+.02*vn(vec3(az*26.,k,3.));float e=smoothstep(.003,-.003,y-hgt);float sn=smoothstep(.42,.62,fbm(vec3(az*16.,y*30.,k*5.)))*smoothstep(hgt-.12,hgt,y);vec3 mc=mix(vec3(.05,.085,.17),vec3(.022,.038,.08),k/2.)+sn*vec3(.09,.13,.23)*(1.-k*.3);mc=mix(mc,vec3(.06,.1,.19),smoothstep(.1,-.02,y)*.8);c=mix(c,mc,e);}
 c+=gold*vec3(.09,.045,.01)*smoothstep(.5,0.,y);gl_FragColor=vec4(c,1.);}`,{side:THREE.BackSide,dw:false}));sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
const nz=(x,z)=>Math.sin(x*1.3+z*.7)*.5+Math.sin(x*.6-z*1.7+2)*.35+Math.sin(x*2.9+z*2.3)*.15;
const poolR=(a)=>5.1+.55*Math.sin(a*3+1)+.35*Math.sin(a*5);
const ground=(x,z)=>{const r=len(x,z*1.05),a=Math.atan2(z,x),e=r-poolR(a);return e<0?-1.2+1.2*ss(-1,0,e):.12+.32*ss(0,1.4,e)+nz(x*.5,z*.5)*.22*ss(0,3,e)+Math.max(0,r-9)*.085};
{const g=new THREE.PlaneGeometry(90,90,220,220);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i);const k=len(x,z)/45;x*=.25+.75*k;z*=.25+.75*k;p.setXYZ(i,x,ground(x,z),z)}g.computeVertexNormals();g.setAttribute('ao',new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(1),1));
 scene.add(new THREE.Mesh(g,mat(VS,VA+`void main(){vec3 n=normalize(vN);n=normalize(n+.25*(vec3(fbm(vP*3.),1.,fbm(vP*3.+9.))-vec3(.5,1.,.5)));vec3 L=lit(vP,n,.4);vec3 c=vec3(.75,.8,.9)*L;vec3 k=floor(vP*55.);float s=step(.9965,h31(k))*step(.6,fract(h31(k+3.)*9.+t*.35+dot(cameraPosition,vec3(.7))));c+=s*(vec3(.7,.85,1.)*.7+vec3(1.,.6,.2)*gold*2.);c=mix(vec3(.05,.045,.05)*L,c,smoothstep(.02,.16,vP.y));gl_FragColor=vec4(fogc(c,vP),1.);}`)))}
const rockM=mat(VS,VA+`void main(){vec3 n=normalize(vN);float f=fbm(vP*4.);vec3 c=mix(vec3(.09,.09,.105),vec3(.2,.19,.2),f);float s=smoothstep(.42,.62,n.y+f*.35-.12);c=mix(c,vec3(.78,.83,.92),s*step(.12,vP.y));float w=smoothstep(.3,.05,vP.y);c*=1.-.55*w;vec3 v=normalize(cameraPosition-vP);vec3 o=c*lit(vP,n,mix(.15,.4,s))*1.15;o+=w*.25*pow(max(dot(reflect(-v,n),normalize(lan-vP)),0.),20.)*vec3(1.,.5,.2);gl_FragColor=vec4(fogc(o,vP),1.);}`);
for(let i=0;i<34;i++){const a=i/34*6.283+rnd()*.1,front=Math.sin(a)>.8;const r=poolR(a)+.05+rnd()*.25,s=(.42+rnd()*.5)*(front?.55:1);const sd=rnd()*99;const g=mesh((x,y,z)=>len(x*(.8+.2*Math.sin(sd)),y*1.45,z)-.8-.16*Math.sin(x*3+sd)*Math.sin(y*4+sd*2)*Math.sin(z*3.4+sd)-.05*Math.sin(x*8+sd)*Math.sin(z*7),[-1.4,-1,-1.4],[1.4,1,1.4],.11);const m=new THREE.Mesh(g,rockM);m.position.set(Math.cos(a)*r,.05+rnd()*.1,Math.sin(a)*r/1.05);m.scale.setScalar(s);m.rotation.y=rnd()*6;scene.add(m)}
// pines
{const parts=[];const P=[],I=[];const seg=34;for(let k=0;k<12;k++){const y0=.6+k*.37,rr=1.4*(1-k/12.8)*(1+.12*Math.sin(k*5)),hh=.85-.03*k;const b=P.length/3;for(let i=0;i<=seg;i++){const a=i/seg*6.283,z=(i%2?.72:1+.18*Math.sin(i*7+k*3));P.push(Math.cos(a)*rr*z,y0-(i%2?0:.13),Math.sin(a)*rr*z)}P.push(0,y0+hh,0);for(let i=0;i<seg;i++)I.push(b+i,b+seg+1,b+i+1)}
 const g0=new THREE.BufferGeometry();g0.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g0.setIndex(I);const g=g0.toNonIndexed();g.computeVertexNormals();g.setAttribute('ao',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1));
 const m=new THREE.InstancedMesh(g,mat(VS,VA+`void main(){vec3 n=normalize(vN+vec3(0.,.35,0.));float k=fract((vO.y-.6)/.37);float f=fbm(vO*9.+floor(vP.x*.3));float s=smoothstep(.5,.72,f+.22*k)*.75;vec3 c=mix(vec3(.02,.055,.05),vec3(.72,.78,.88),s*.85);gl_FragColor=vec4(fogc(c*lit(vP,n,.35),vP),1.);}`,{side:THREE.DoubleSide}),130);
 const M=new THREE.Matrix4();let c=0;while(c<130){const a=rnd()*6.283,r=10.2+Math.pow(rnd(),1.3)*24,x=Math.cos(a)*r,z=Math.sin(a)*r;if(z>4&&Math.abs(x)<7)continue;const s=.75+rnd()*1.1;M.compose(V(x,ground(x,z)-.35,z),new THREE.Quaternion().setFromAxisAngle(V(0,1,0),rnd()*6),V(s,s*(1+rnd()*.35),s));m.setMatrixAt(c++,M)}m.frustumCulled=false;scene.add(m)}
// lantern
{const lg=new THREE.Group();const add=(g,y,m=rockM)=>{g.setAttribute('ao',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1));const o=new THREE.Mesh(g,m);o.position.y=y;lg.add(o);return o};
 add(new THREE.CylinderGeometry(.42,.5,.22,6).toNonIndexed(),.1);add(new THREE.CylinderGeometry(.17,.22,.95,10),.65);add(new THREE.CylinderGeometry(.44,.28,.18,6).toNonIndexed(),1.2);
 add(new THREE.CylinderGeometry(.3,.3,.46,6,1).toNonIndexed(),1.52,mat(VS,VA+`void main(){float a=atan(vO.x,vO.z)/6.28318*6.;float u=abs(fract(a)-.5)*2.;float w=smoothstep(.72,.66,u)*smoothstep(.17,.155,abs(vO.y));float fl=.88+.12*sin(t*9.+sin(t*5.3)*2.);vec3 g=vec3(1.,.47,.13)*(2.6-3.*abs(vO.y+.05))*fl*lanI;gl_FragColor=vec4(fogc(mix(vec3(.12)*lit(vP,normalize(vN),.2),g,w),vP),1.);}`));
 add(new THREE.CylinderGeometry(.12,.66,.34,6).toNonIndexed(),1.9);add(new THREE.SphereGeometry(.13,14,10),2.13);
 const sn=add(mesh((x,y,z)=>ell(x,y,z,0,0,0,.52,.15,.52)+.02*Math.sin(x*9)*Math.sin(z*8),[-.6,-.2,-.6],[.6,.25,.6],.05),2.0);lg.position.set(-3.75,.28,-2.9);lg.scale.setScalar(1.12);scene.add(lg);U.lan.value.set(-3.55,1.95,-2.3)}

/* ---------- water ---------- */
const rip=[0,1,2,3].map(()=>new THREE.Vector4(0,0,-99,0));
const refl=new Reflector(new THREE.CircleGeometry(7.2,64),{textureWidth:W/2|0,textureHeight:H/2|0,clipBias:.002,multisample:0,shader:{name:'w',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},...Object.fromEntries(Object.keys(U).map(k=>[k,{value:null}])),rip:{value:rip}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vP;void main(){vU=textureMatrix*vec4(position,1.);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:NOISE+LIT+`uniform sampler2D tDiffuse;uniform vec4 rip[4];varying vec4 vU;varying vec3 vP;
 float hh(vec2 p){float h=.5*vn(vec3(p*2.2+t*.25,t*.4))+.25*vn(vec3(p*5.-t*.3,t*.6))+.1*vn(vec3(p*11.,t));
  float b=length((p-vec2(0.,-.6))/vec2(1.,1.35));h+=.16*sin(b*15.-t*3.)*exp(-pow(max(b-.9,0.)*1.7,2.))*.6;
  for(int i=0;i<4;i++){float a=t-rip[i].z;if(a>0.&&a<6.){float d=length(p-rip[i].xy);h+=rip[i].w*sin(d*13.-a*15.)*exp(-pow((d-a*1.25)*1.5,2.))*exp(-a*.75);}}return h;}
 void main(){vec2 p=vP.xz;float e=.02;float h=hh(p);vec3 n=normalize(vec3(-(hh(p+vec2(e,0.))-h)/e*.11,1.,-(hh(p+vec2(0.,e))-h)/e*.11));vec3 v=normalize(cameraPosition-vP);
 vec4 u=vU;u.xy+=n.xz*u.w*.09;vec3 r=texture2DProj(tDiffuse,u).rgb;float F=.06+.94*pow(1.-max(dot(n,v),0.),4.);
 vec3 dp=mix(vec3(.012,.075,.1),vec3(.03,.15,.17),h);dp+=vec3(.5,.2,.05)*gold*.16;dp*=.7+lit(vP,vec3(0.,1.,0.),.3)*.9;
 float sd=length(st-vP);dp+=stC*stI*.16/(.35+sd*sd*1.4);
 vec3 c=mix(dp,r,clamp(F*1.15+.1,0.,1.));vec3 rf=reflect(-v,n);c+=vec3(.7,.85,1.2)*1.3*pow(max(dot(rf,normalize(MD)),0.),220.);c+=vec3(1.,.5,.18)*1.1*lanI*pow(max(dot(rf,normalize(lan-vP)),0.),90.);c+=stC*min(stI,4.)*.5*pow(max(dot(rf,normalize(st-vP)),0.),50.);
 gl_FragColor=vec4(fogc(c,vP),1.);}`}});
for(const k in U)refl.material.uniforms[k]=U[k];refl.material.uniforms.rip={value:rip};refl.rotation.x=-Math.PI/2;scene.add(refl);

/* ---------- steam, snow, drops, sparks ---------- */
const steamM=[];for(let i=0;i<30;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat(`uniform float sz;varying vec2 u;varying vec3 vP;void main(){u=uv*2.-1.;vec4 w=modelMatrix*vec4(0.,0.,0.,1.);vP=w.xyz;vec4 m=viewMatrix*w;m.xy+=position.xy*sz;gl_Position=projectionMatrix*m;}`,
 `varying vec2 u;varying vec3 vP;uniform float al,sd;void main(){float r=length(u);float n=fbm(vec3(u*1.5+vec2(sd,-t*.16),sd*3.+t*.1));float a=smoothstep(1.,.1,r)*smoothstep(.34,.78,n)*al;float nr=smoothstep(1.2,3.5,length(vP-cameraPosition));vec3 c=lit(vP,vec3(0.,.6,.8),.9)*1.05+vec3(.03,.045,.08);gl_FragColor=vec4(c,a*nr);}`,{tr:true,u:{sz:{value:3},al:{value:0},sd:{value:i*1.37}}}));const a=rnd()*6.283,r=1.4+rnd()*3.2;m.b=[Math.cos(a)*r,Math.sin(a)*r-.6,rnd(),.05+rnd()*.05];m.renderOrder=5;scene.add(m);steamM.push(m)}
const pts=(n,vs,fs,u={})=>{const g=new THREE.BufferGeometry(),a=new Float32Array(n*3),b=new Float32Array(n*3);for(let i=0;i<n*3;i++){a[i]=rnd();b[i]=rnd()}g.setAttribute('position',new THREE.BufferAttribute(a,3));g.setAttribute('r',new THREE.BufferAttribute(b,3));const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{...U,...u},vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.renderOrder=6;scene.add(m);return m};
pts(900,`uniform float t,gold;attribute vec3 r;varying float a,b;void main(){vec3 p=vec3(position.x*22.-11.,mod(position.y*11.-t*(.45+r.x*.4),11.),position.z*24.-13.);p.x+=sin(t*.6+r.y*20.)*.35;p.z+=cos(t*.5+r.z*20.)*.3;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float d=-m.z;b=smoothstep(3.5,1.,d);gl_PointSize=clamp(${(H/1920*42).toFixed(2)}*(.5+r.x*.7)/d*(1.+b*1.6),1.5,${(110*SC).toFixed(1)});a=mix(.75,.05,b)*smoothstep(.3,.9,d);}`,
 `uniform float gold;varying float a,b;void main(){float d=length(gl_PointCoord-.5)*2.;float s=mix(exp(-d*d*4.),smoothstep(1.,.8,d),b);gl_FragColor=vec4(mix(vec3(.6,.75,1.),vec3(1.5,.85,.3),gold)*s*a,1.);}`);
const spl=[0,1,2].map(()=>({o:{value:V()},t0:{value:-99},k:{value:1}}));
for(const s of spl)pts(150,`uniform float t,t0,k;uniform vec3 o;attribute vec3 r;varying float a;void main(){float T=t-t0;float an=r.x*6.283,sp=(.4+r.y*1.3)*k;vec3 p=o+vec3(cos(an)*sp*T,(1.6+r.z*3.2)*k*T-4.9*T*T,sin(an)*sp*T);a=step(0.,T)*step(-.02,p.y);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=${(H/1920*90).toFixed(1)}*(.35+position.x*.65)/-m.z;}`,`varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.55,.75,.95)*a*(smoothstep(1.,.5,d)*.35+smoothstep(.45,.1,length(gl_PointCoord-vec2(.38,.35))*2.)*.9),1.);}`,{t0:s.t0,k:s.k,o:s.o});
const spk={value:0};pts(260,`uniform float t,spk;uniform vec3 st;attribute vec3 r;varying float a;void main(){float T=fract(position.x+t*(.18+r.x*.2));vec3 d=normalize(r-.5);vec3 p=st+d*(.35+T*(1.4+r.y*1.6));p.y+=T*T*.9;a=spk*sin(T*3.14)*(.5+.5*sin(t*9.+r.z*40.));vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=${(H/1920*70).toFixed(1)}*(.3+r.z*.7)/-m.z;}`,`varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.8,1.,.3)*exp(-d*d*6.)*a,1.);}`,{spk});

/* ---------- constellation ---------- */
const CP=[[-5,.1],[-3.7,2.2],[-.6,2.75],[1.5,3.4],[2.1,4.5],[3.1,4.2],[5.6,3.3],[5.6,1.9],[3.4,1.3],[2.2,-.2],[2.2,-2.6],[1.1,-.7],[-1.6,-.9],[-2.6,-2.6],[-3.8,-1.2]];const con=new THREE.Group();scene.add(con);con.position.set(0,33,-46);con.scale.setScalar(1.75);const cs=[],cl=[];
CP.forEach((p,i)=>{const g=new THREE.Mesh(new THREE.PlaneGeometry(2,2),glowM([.75,.95,1.6]));g.position.set(p[0],p[1],0);g.scale.setScalar(.62);con.add(g);cs.push(g);const q=CP[(i+1)%CP.length];const l=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:new THREE.Color(.3,.5,.95),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));l.p=[p,q];con.add(l);cl.push(l)});
{const g=new THREE.Mesh(new THREE.PlaneGeometry(2,2),glowM([.75,.95,1.6]));g.position.set(3.5,3.25,0);g.scale.setScalar(.5);con.add(g);cs.push(g)}
const cm=new THREE.Mesh(new THREE.PlaneGeometry(2,2),glowM([2.4,1.15,.25]));cm.position.set(2.95,5.25,0);con.add(cm);
{const sh=new THREE.Shape();new THREE.CatmullRomCurve3(CP.map(p=>V(p[0],p[1],0)),true,'catmullrom',.35).getPoints(200).forEach((p,i)=>i?sh.lineTo(p.x,p.y):sh.moveTo(p.x,p.y));con.fill=new THREE.Mesh(new THREE.ShapeGeometry(sh),mat(`varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`varying vec2 q;uniform float al;void main(){float n=fbm(vec3(q*vec2(1.2,3.),t*.15));gl_FragColor=vec4(vec3(.16,.27,.6)*(.3+n)*al*.6,1.);}`,{tr:true,bl:THREE.AdditiveBlending,side:THREE.DoubleSide,u:{al:{value:0}}}));con.fill.position.z=-.1;con.add(con.fill)}
con.lookAt(0,2,7);

/* ---------- post ---------- */
const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});const comp=new EffectComposer(R,rt);comp.addPass(new RenderPass(scene,cam));const bloom=new UnrealBloomPass(new THREE.Vector2(W/2,H/2),.42,.75,.85);comp.addPass(bloom);
const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},t:U.t,fade:{value:1},flash:{value:0}},vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`uniform sampler2D tDiffuse;uniform float t,fade,flash;varying vec2 u;
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec2 c=u-.5;vec3 o=vec3(texture2D(tDiffuse,u+c*.0022).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-c*.0022).b);o*=.86;o+=flash*vec3(1.,.7,.35);o*=1.-.5*dot(c*vec2(1.,.75),c*vec2(1.,.75))*2.2;o=aces(o);o=pow(o,vec3(1./2.2));
 float l=dot(o,vec3(.3,.59,.11));o=mix(vec3(l),o,1.12);o+=(fract(sin(dot(gl_FragCoord.xy+t*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(o*fade,1.);}`});comp.addPass(fin);

/* ---------- animation ---------- */
const eo=x=>1-Math.pow(1-clamp(x),3),at=(t,a,b)=>clamp((t-a)/(b-a)),pulse=(t,a,b,c,d)=>ss(a,b,t)*(1-ss(c,d,t));
const E=TL.ev;const HOME=V(1.08,.36,2.2);      // star's place in front of Kapi
const rest=V(0,1.055,.24);
function look(target,amt){const p=PIV.clone().add(V(0,.45,.6));const d=target.clone().sub(p);return[Math.atan2(d.x,d.z)*amt,-Math.atan2(d.y,len(d.x,d.z))*amt]}
function blink(t){let b=0;for(const x of[1.6,4.9,7.6,E.splash+.9,E.splash+3.7,L[3].s+2.1,L[4].s+1.2,L[6].s+1.8,L[8].s+1])b=Math.max(b,1-Math.abs(t-x)/.11);return clamp(b*1.3)}
const m4=new THREE.Matrix4(),T1=new THREE.Matrix4(),T2=new THREE.Matrix4();
function pose(t){U.t.value=t;
 // --- star position
 const fall=at(t,E.fall,E.splash);const from=V(7.5,17,-16);let sp=V(0,-5,0),tilt=0,lk=0,sq=1;const bob=Math.sin(t*2.1)*.045;
 if(t>=E.fall&&t<E.splash){sp=from.clone().lerp(HOME,fall*fall*.4+fall*.6);tilt=t*9}
 else if(t>=E.splash){const a=t-E.splash;const y=a<1.3?mix(-.75,.36,eo((a-.25)/1.05)):0.36;sp=HOME.clone();sp.y=y+bob+.12*Math.exp(-Math.max(a-1.1,0)*2)*Math.sin(a*7);tilt=Math.sin(t*1.7)*.09+Math.sin(t*46)*.018*(1-warm.value);}
 const hug=ss(E.hug,E.hug+1.5,t);const HUG=V(.93,.5,1.75);if(hug>0&&t<E.lift)sp.lerp(HUG.clone().add(V(0,bob*.5,0)),hug);
 const wm=ss(E.glow,E.glow+1.5,t);warm.value=wm;
 if(t>=E.lift){const a=t-E.lift,k=Math.pow(clamp(a/4.2),2.0);sp.copy(HUG).add(V(Math.sin(a*2)*.35*ss(0,1,a)*(1-k),.5*ss(0,.9,a)+Math.sin(a*2.4)*.06,.3*ss(0,1,a)));sp.lerp(V(4,30,-38),k);tilt=Math.sin(a*2)*.25}
 const gone=t>E.lift+4.1;star.position.copy(sp);star.visible=t>=E.fall&&!gone&&!(t<E.splash&&fall<0);
 const cp=cam.position;star.scale.setScalar(t<E.splash?1.15:1.0);
 const nk=pulse(t,L[3].s,L[3].s+.5,L[3].e-.2,L[3].e+.5);
 const face=Math.atan2(cp.x-sp.x,cp.z-sp.z);star.rotation.set(-.12+nk*.2,face*.8+hug*(t<E.lift?-.35:0),tilt+hug*(t<E.lift?.22:0));
 const sb=1-clamp(1.3*Math.max(0,...[E.splash+2.2,E.splash+4.1,L[3].s+1.4,L[3].s+3.6,L[4].s+3,E.hug+.7,E.lift+.9].map(x=>1-Math.abs(t-x)/.1)));for(const e of star.eyes)e.scale.set(1,(t>E.glow-.9&&t<E.glow+.5)?.16:Math.max(sb,.1)*(1-.25*nk),1);star.happy.visible=t>E.glow-.75;star.sad.visible=!star.happy.visible;
 // light from star
 U.st.value.copy(sp).add(V(0,.1,.15));const pw=1+.12*Math.sin(t*3.1);const falling=t>=E.fall&&t<E.splash?1:0;
 U.stC.value.setRGB(mix(.35,1,wm),mix(.6,.5,wm),mix(1,.13,wm));U.stI.value=star.visible?(falling?2.4:mix(.25,2.1,wm)*pw):0;
 U.gold.value=wm*(t<E.lift?1:1-ss(E.lift+1.5,E.lift+4,t)*.75);
 halo.visible=star.visible;halo.position.copy(sp);halo.scale.setScalar(falling?1.6:mix(.6,2.1,wm));halo.material.uniforms.c.value.setRGB(mix(.35,1,wm),mix(.6,.5,wm),mix(1.1,.12,wm));halo.material.uniforms.a.value=falling?.9:mix(.1,.42,wm)*pw;
 spk.value=wm*(t<E.lift+4?1:0);
 // trail
 const tv=falling?at(t,E.fall,E.fall+.3):(t>E.lift+1.2&&!gone?ss(E.lift+1.2,E.lift+2.4,t):0);trail.material.uniforms.a.value=tv;trail.visible=tv>0;trail.material.uniforms.c.value.setRGB(...(falling?[.6,.85,1.5]:[1.6,.8,.22]));
 if(tv>0){const dir=falling?from.clone().sub(HOME).normalize():HUG.clone().sub(V(4,30,-38)).normalize();const ln=falling?9*fall+1:1+7*at(t,E.lift+1.2,E.lift+3.6);const vw=cp.clone().sub(sp).normalize();const x=dir.clone().cross(vw).normalize();const z=x.clone().cross(dir);m4.makeBasis(x.multiplyScalar(.62),dir.clone().multiplyScalar(ln),z);m4.setPosition(sp.clone().addScaledVector(dir,ln/2));trail.matrixAutoUpdate=false;trail.matrix.copy(m4);trail.matrixWorldNeedsUpdate=true}
 // --- Kapi
 let yaw=Math.sin(t*.5)*.07,pit=-.03+Math.sin(t*.9)*.018,roll=0;
 const up=pulse(t,E.fall-.2,E.fall+.3,E.splash-.25,E.splash);{const[a,b]=look(V(3,8,2),.6);yaw=mix(yaw,a*.6,up);pit=mix(pit,b*.8,up)}
 const see=ss(E.splash+.35,E.splash+1.1,t)*(1-ss(E.lift,E.lift+.6,t));{const[a,b]=look(sp,.8);yaw=mix(yaw,a,see);pit=mix(pit,clamp(b,-.3,.3),see)}
 const jolt=Math.exp(-Math.max(t-E.splash,0)*3.5)*(t>E.splash?1:0);pit-=jolt*.16*Math.sin((t-E.splash)*9);
 const think=pulse(t,L[4].s,L[4].s+.5,E.tip-.5,E.tip);yaw=mix(yaw,-.22,think);pit=mix(pit,-.16,think);roll+=think*.13;
 const tip=pulse(t,E.tip-.25,E.tip+.35,E.tip+1.1,E.tip+1.9);pit=mix(pit,.42,tip);
 const h2=hug*(t<E.lift?1:1-ss(E.lift,E.lift+.6,t));yaw=mix(yaw,.3,h2);roll=mix(roll,-.17,h2);pit=mix(pit,.1+Math.sin(t*1.6)*.02,h2);
 const lu=ss(E.lift+.4,E.lift+2.2,t);pit=mix(pit,-.42,lu*(1-ss(L[8].s-.1,L[8].s+.4,t)));yaw=mix(yaw,.12,lu);
 const pl=t-E.plop;if(pl>0){pit+=.2*Math.exp(-pl*4)*Math.cos(pl*13);}
 T1.makeTranslation(PIV);T2.makeRotationFromEuler(new THREE.Euler(pit,yaw,roll,'YXZ'));const by=Math.sin(t*1.25)*.022;head.matrixAutoUpdate=false;head.matrix.copy(T1).multiply(T2);head.matrixWorldNeedsUpdate=true;U.head.value.copy(head.matrix).multiply(new THREE.Matrix4().makeTranslation(-PIV.x,-PIV.y,-PIV.z));
 kapi.position.set(0,by+(pl>0?-.07*Math.exp(-pl*4)*Math.cos(pl*12):0),0);
 const relax=pulse(t,2.2,2.9,4.1,4.5);const joyc=Math.max(relax*.92,pulse(t,E.glow-.6,E.glow,E.glow+1.4,E.glow+1.9)*1,pl>.35?ss(.35,.6,pl):0);joy.value=joyc>.2?1:0;lid.value=Math.max(blink(t),joyc,.12*(1-up));gaze.value.set(think*-.15,think*.6+up*.4+lu*.4);U.smile.value=Math.max(.5,ss(E.tip+.8,E.tip+1.6,t),0);
 // --- mandarin
 kapi.updateMatrixWorld(true);head.matrixWorld.copy(kapi.matrixWorld).multiply(head.matrix);const on=rest.clone().applyMatrix4(head.matrixWorld);const hq=new THREE.Quaternion().setFromRotationMatrix(head.matrixWorld);mand.visible=true;
 if(t<E.tip){mand.position.copy(on);mand.quaternion.copy(hq);const q=Math.sin(t*2.3)*.03;mand.rotateZ(q)}
 else if(t<E.lift){const a=t-E.tip;const lp=V(0,1.0,.3),K=[rest,V(.02,.98,.72),V(.06,.86,1.2),V(.12,.72,1.62)];let p;const u=clamp(a/.75);if(u<1){const s=u*u*3,i=Math.min(2,Math.floor(s));p=K[i].clone().lerp(K[i+1],s-i).applyMatrix4(head.matrixWorld)}
   else{const p0=K[3].clone().applyMatrix4(head.matrixWorld);const b=(a-.75);const land=V(.5,.1,2.62);const f=clamp(b/.42);p=p0.lerp(land,f);p.y+=Math.sin(f*Math.PI)*.12;if(b>.42){const c=b-.42;p.y=.1+bob*.8+.14*Math.exp(-c*2.5)*Math.sin(c*8-1.2)}}
   mand.position.copy(p);const hg=hug;if(hg>0)mand.position.lerp(sp.clone().add(V(-.36,-.36,.3)),hg);mand.rotation.set(a<1.2?a*6:7.2+.12*Math.sin(t*1.9)-.9*ss(1.2,2,a),.3,.15*Math.sin(t*1.4))}
 else if(t<E.lift+4.1){mand.position.copy(sp).add(V(-.36,-.36,.3));mand.rotation.set(.1,.3,.1)}
 else if(t<E.plop){const a=E.plop-t;mand.visible=a<.75;mand.position.copy(on).add(V(0,a*a*4.9*1.6+a*2.2,0));mand.rotation.set(a*4,0,a*2)}
 else{mand.position.copy(on);mand.position.y+=.16*Math.exp(-pl*5)*Math.abs(Math.sin(pl*10));mand.quaternion.copy(hq);mand.rotateZ(.12*Math.exp(-pl*2)*Math.sin(pl*8))}
 // --- fx
 rip[0].set(HOME.x,HOME.z,E.splash,1.5);rip[1].set(.5,2.62,E.tip+1.17,.7);rip[2].set(.74,1.72,E.lift+.2,.6);rip[3].set(0,1.2,E.plop,.45);
 spl[0].o.value.set(HOME.x,0,HOME.z);spl[0].t0.value=E.splash;spl[0].k.value=1.25;spl[1].o.value.set(.5,0,2.62);spl[1].t0.value=E.tip+1.17;spl[1].k.value=.6;spl[2].o.value.set(.74,0,1.8);spl[2].t0.value=E.lift+.15;spl[2].k.value=.55;
 for(const m of steamM){const[x,z,ph,sp]=m.b;const k=(ph+t*sp)%1;m.position.set(x+Math.sin(t*.3+ph*9)*.3+k*.5,.15+k*2.6,z);m.material.uniforms.sz.value=1.7+k*2.6;m.material.uniforms.al.value=Math.sin(k*Math.PI)*.34}
 // constellation
 const c0=L[7].s-.2;const drawn=(t-c0)/2.6*cs.length;con.visible=t>E.lift+3;cs.forEach((g,i)=>{const a=clamp(drawn-i*.95);g.material.uniforms.a.value=(a+pulse(a,.2,.6,.8,1)*1.5)*(.85+.15*Math.sin(t*3+i*2))});
 cl.forEach((l,i)=>{const a=eo(drawn-i-.4);const[p,q]=l.p;const x=mix(p[0],q[0],a),y=mix(p[1],q[1],a),d=len(x-p[0],y-p[1]);l.visible=a>.01;l.position.set((x+p[0])/2,(y+p[1])/2,-.02);l.rotation.z=Math.atan2(q[1]-p[1],q[0]-p[0]);l.scale.set(d+.001,.05,1)});
 con.fill.material.uniforms.al.value=ss(L[7].e-1.6,L[7].e-.4,t)*.75;
 const mg=ss(E.lift+3.7,E.lift+4.3,t);cm.scale.setScalar(1.35*mg+.001);cm.material.uniforms.a.value=mg*(1+.15*Math.sin(t*4)+2*pulse(t,E.lift+3.8,E.lift+4.1,E.lift+4.1,E.lift+5));
 fin.uniforms.flash.value=.1*pulse(t,E.glow+.5,E.glow+.75,E.glow+.75,E.glow+1.7);
 fin.uniforms.fade.value=ss(0,.5,t)*(1-ss(TL.dur-.45,TL.dur,t));
}
const conW=V(0,36,-46);
function camera(t){let p,l,f=38;const S=(a,b)=>ss(a,b,t),lin=(a,b)=>at(t,a,b);const X=(a,b,k)=>a.clone().lerp(b,k);
 if(t<E.c1){const k=1-Math.pow(1-lin(0,E.c1),1.8);p=X(V(2.6,3.6,13.5),V(1.0,2.1,8.6),k);l=X(V(-.3,2.9,-1),V(-.2,1.2,0),k)}
 else if(t<E.fall-.35){const k=lin(E.c1,E.fall);p=X(V(1.05,1.8,5.9),V(.8,1.75,5.1),k);l=V(.02,1.12,.5);}
 else if(t<E.c2){const k=lin(E.fall-.35,E.c2);p=V(-2.4,.85,7.6);l=X(V(1.2,4.6,0),V(.8,2.4,0),k*k);f=52}
 else if(t<L[2].s-.15){const k=lin(E.c2,L[2].s);const s=Math.exp(-Math.max(t-E.splash,0)*4)*(t>E.splash?1:0);p=X(V(-1.2,1.45,7.6),V(-.9,1.35,7.0),k);p.y+=s*.09*Math.sin(t*60);l=V(.62,.95,1.2)}
 else if(t<L[3].s-.1){const k=lin(L[2].s,L[3].s);p=X(V(.9,1.05,6.9),V(1.1,.85,5.9),k);l=X(V(.5,.85,1.6),V(.9,.62,1.9),k);f=34}
 else if(t<L[4].s-.15){const k=lin(L[3].s,L[4].s);p=X(V(-.9,1.4,7.4),V(-.6,1.3,6.9),k);l=V(.6,.9,1.6);f=36}
 else if(t<E.hug-.1){const k=S(E.tip-.4,E.tip+1.3);p=X(X(V(-1.35,1.5,4.9),V(-1.1,1.55,4.6),lin(L[4].s,E.tip)),V(-.5,1.45,7.1),k);l=X(V(0,1.3,.7),V(.5,.85,1.5),k);f=38}
 else if(t<E.lift-.1){const k=lin(E.hug,E.lift),a=mix(.16,-.34,ss(0,1,k)),r=mix(5.5,6.4,k);p=V(.35+Math.sin(a)*r,mix(1.05,1.9,k),1+Math.cos(a)*r);l=V(.5,mix(.85,1.05,k),1.1);f=mix(35,42,k)}
 else if(t<L[7].s-.45){const a=t-E.lift;const k=ss(.6,3.8,a);p=X(V(.3,.95,6.4),V(-.4,.75,7.2),k);l=X(V(.45,1.4,1),V(.4,7.8,-5),k);f=mix(42,50,k)}
 else if(t<L[8].s-.25){const k=lin(L[7].s-.45,L[8].s);p=V(0,2.0,7);l=X(V(0,33.5,-46),V(0,35.6,-46),k);f=mix(38,34,k)}
 else{const k=S(L[8].s-.25,TL.dur);p=X(V(-1.2,1.35,4.6),V(-1.5,1.75,6.9),k);l=X(V(0,1.3,.7),V(0,1.35,.5),k);f=40}
 const n=t*.7;p.x+=Math.sin(n)*.02;p.y+=Math.sin(n*1.3)*.015;p.y=Math.max(p.y,.3);cam.position.copy(p);cam.fov=f;cam.updateProjectionMatrix();cam.lookAt(l);cam.updateMatrixWorld()}
window.frame=(t,q=.94)=>{camera(t);pose(t);comp.render();return R.domElement.toDataURL('image/jpeg',q)};
window.ready=true;
