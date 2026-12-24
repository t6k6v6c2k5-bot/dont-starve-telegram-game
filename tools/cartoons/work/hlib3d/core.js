// Рендерер, свет, небо, пост: AO по глубине → DOF → bloom → плёнка
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {world} from './world.js';
export function core(){const Q=new URLSearchParams(location.search),SC=+(Q.get('s')||1),W=Math.round(1080*SC),H=Math.round(1920*SC);
 const R=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setSize(W,H);document.body.appendChild(R.domElement);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,W/H,.08,500);scene.fog=new THREE.FogExp2(0xd8c3a4,.0055);
 const sun=new THREE.DirectionalLight(0xffcf98,4.2);const sd=new THREE.Vector3(-.76,.56,-.33).normalize();sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const c=sun.shadow.camera;c.near=1;c.far=150;sun.shadow.bias=-.0009;sun.shadow.normalBias=.045;sun.shadow.radius=3;scene.add(sun,sun.target);
 const setSun=(x,z,r)=>{sun.target.position.set(x,0,z);sun.position.copy(sun.target.position).addScaledVector(sd,75);c.left=c.bottom=-r;c.right=c.top=r;c.updateProjectionMatrix()};setSun(0,-3,26);
 const hemi=new THREE.HemisphereLight(0xa9c1e2,0x8a7458,.75);scene.add(hemi);const fill=new THREE.DirectionalLight(0xffe6cc,.7);scene.add(fill,fill.target);
 scene.add(new THREE.Mesh(new THREE.SphereGeometry(400,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sd:{value:sd}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 sd;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.1+3.;a*=.5;}return s;}
  void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=mix(vec3(.95,.78,.60),vec3(.30,.50,.80),pow(y,.5));float s=max(dot(r,sd),0.);c+=vec3(1.,.72,.42)*pow(s,6.)*.5+vec3(1.,.9,.7)*pow(s,600.)*8.;
  vec2 q=r.xz/(r.y+.15)*1.5;float f=fb(q+4.);float cl=smoothstep(.47,.72,f);vec3 cc=mix(vec3(.72,.70,.76),vec3(1.15,1.02,.9),smoothstep(.75,.45,fb(q+4.+sd.xz*.25)));c=mix(c,cc,cl*.85*smoothstep(.02,.2,y));gl_FragColor=vec4(c,1.);}`})));
 const Wd=world(scene);
 // окружение для отражений — сам двор, а не студия
 {const pm=new THREE.PMREMGenerator(R);const off=new THREE.Vector3(-1,-1.6,4);scene.position.copy(off);sun.position.add(off);sun.target.position.add(off);scene.updateMatrixWorld(true);sun.position.sub(off);sun.target.position.sub(off);const e=pm.fromScene(scene,0,.1,450).texture;scene.position.set(0,0,0);scene.updateMatrixWorld(true);scene.environment=e;scene.environmentIntensity=.62}
 const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});rt.depthTexture=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
 const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';const D=`uniform sampler2D tDepth;uniform vec2 nf;float dz(vec2 p){float d=texture2D(tDepth,p).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}`;
 const nf={value:new THREE.Vector2(cam.near,cam.far)},px={value:new THREE.Vector2(1/W,1/H)};
 const ao=new ShaderPass({uniforms:{tScene:{value:null},tDepth:{value:null},nf,px,tf:{value:.36}},vertexShader:vs,fragmentShader:`varying vec2 u;uniform sampler2D tScene;uniform vec2 px;uniform float tf;${D}
  void main(){vec3 c=min(texture2D(tScene,u).rgb,vec3(14.));float z=dz(u);float o=0.;float asp=px.x/px.y;float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;if(z<60.){vec2 gx=vec2(dz(u+vec2(px.x,0.))-z,dz(u+vec2(0.,px.y))-z),gm=vec2(z-dz(u-vec2(px.x,0.)),z-dz(u-vec2(0.,px.y)));gx.x=abs(gx.x)<abs(gm.x)?gx.x:gm.x;gx.y=abs(gx.y)<abs(gm.y)?gx.y:gm.y;
   for(int k=0;k<2;k++){float R=k==0?.32:.09;float rs=min(R/(z*tf*2.),.12);for(int i=0;i<7;i++){float a=n+float(i)*2.399,r=sqrt((float(i)+.5)/7.);vec2 of=vec2(cos(a)*asp,sin(a))*r*rs;of.x=cos(a)*r*rs/ (px.y/px.x);vec2 q=u+of;float e=z+dot(of/px,gx);float d=e-dz(q);o+=smoothstep(R*.05,R*.35,d)*smoothstep(R*3.,R*1.,d);}}o/=14.;}
   c*=1.-o*1.15*smoothstep(60.,30.,z);gl_FragColor=vec4(c,z);}`});
 const dof=new ShaderPass({uniforms:{tDiffuse:{value:null},px,f:{value:5},a:{value:.01}},vertexShader:vs,fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 px;uniform float f,a;float coc(float z){return clamp(a*abs(z-f)/z,0.,.020);}
  void main(){vec4 c0=texture2D(tDiffuse,u);float r0=coc(c0.a);vec3 s=c0.rgb;float w=1.;float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;for(int i=0;i<40;i++){float k=sqrt((float(i)+.5)/40.),t=float(i)*2.399+n*.35;float r=k*.020;vec4 q=texture2D(tDiffuse,u+vec2(cos(t)*r*px.x/px.y,sin(t)*r));float cr=coc(q.a);if(q.a>c0.a)cr=min(cr,r0*1.5);float m=smoothstep(r-.0012,r+.0004,cr);s+=q.rgb*m;w+=m;}gl_FragColor=vec4(s/w,1.);}`});
 const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0},fade:{value:1},ex:{value:1}},vertexShader:vs,fragmentShader:`uniform sampler2D tDiffuse;uniform float t,fade,ex;varying vec2 u;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=u-.5;vec3 o=vec3(texture2D(tDiffuse,u+c*.0005).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-c*.0005).b);o*=.80*ex*(1.-.7*dot(c*vec2(1.,.7),c*vec2(1.,.7)));o=pow(aces(o),vec3(1./2.2));float l=dot(o,vec3(.3,.59,.11));o*=mix(vec3(1.),vec3(1.035,1.,.94),smoothstep(.2,.75,l));o=mix(o,o*vec3(.93,.99,1.07),(1.-smoothstep(0.,.35,l))*.6);o=mix(o,o*o*(3.-2.*o),.35);l=dot(o,vec3(.3,.59,.11));o=mix(vec3(l),o,1.1);
  o+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(o*fade,1.);}`});
 const comp=new EffectComposer(R,new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType}));comp.addPass(ao);comp.addPass(dof);comp.addPass(new UnrealBloomPass(new THREE.Vector2(W/2,H/2),.2,.55,1.6));comp.addPass(fin);ao.uniforms.tScene.value=rt.texture;ao.uniforms.tDepth.value=rt.depthTexture;
 return{R,scene,cam,sun,setSun,fill,hemi,W:Wd,fin,lens:(f,a)=>{dof.uniforms.f.value=f;dof.uniforms.a.value=a},
  render:(t,fade=1,q=.95)=>{cam.updateProjectionMatrix();cam.updateMatrixWorld();ao.uniforms.tf.value=Math.tan(cam.fov*Math.PI/360);fin.uniforms.t.value=t;fin.uniforms.fade.value=fade;R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null);comp.render();return R.domElement.toDataURL('image/jpeg',q)}}}
