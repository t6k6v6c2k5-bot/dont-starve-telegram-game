const ORANGE='#f08a3c', PLA='#f5a35b';
function plane(x,y,s,t0,t1,out,rot=-8){ // side view, nose to the right
  const g=`rotate(${rot} ${x} ${y})`;
  const pts=(d)=>d; // keep simple
  const body=`M${x-170*s} ${y} Q ${x-175*s} ${y-26*s} ${x-140*s} ${y-30*s} L ${x+130*s} ${y-30*s} Q ${x+185*s} ${y-28*s} ${x+190*s} ${y} Q ${x+185*s} ${y+22*s} ${x+130*s} ${y+24*s} L ${x-140*s} ${y+24*s} Q ${x-172*s} ${y+22*s} ${x-170*s} ${y} Z`;
  const wing=`M${x-10*s} ${y+6*s} L ${x-90*s} ${y+95*s} L ${x-50*s} ${y+95*s} L ${x+60*s} ${y+6*s} Z`;
  const wing2=`M${x-10*s} ${y-20*s} L ${x-70*s} ${y-80*s} L ${x-40*s} ${y-80*s} L ${x+40*s} ${y-20*s} Z`;
  const tail=`M${x-150*s} ${y-28*s} L ${x-185*s} ${y-105*s} L ${x-150*s} ${y-105*s} L ${x-105*s} ${y-30*s} Z`;
  let [a,b]=sub(t0,t1,0,0.4);
  F(wing2,a,b,'#b9c4d2',out); P(wing2,a,b,{strokeWidth:4.5},out);
  F(body,a,b,'#ffffff',out); F(`M${x-170*s} ${y+4*s} L ${x+188*s} ${y+4*s} Q ${x+180*s} ${y+22*s} ${x+130*s} ${y+24*s} L ${x-140*s} ${y+24*s} Z`,a,b,'#dfe7f2',out);
  P(body,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.35,0.65);
  F(tail,a,b,'#e0483e',out); P(tail,a,b,{strokeWidth:4.5},out);
  F(wing,a,b,'#c9d3df',out); P(wing,a,b,{strokeWidth:4.5},out);
  [a,b]=sub(t0,t1,0.6,1);
  for(let i=0;i<7;i++)C(x-100*s+i*30*s,y-8*s,11*s,lerp(a,b,i/7),lerp(a,b,(i+1)/7),{fill:'#9cc7f0',fillStyle:'solid',strokeWidth:2.5},out);
  P(`M${x+150*s} ${y-22*s} q 18 4 ${28*s} ${16*s} l ${-30*s} 0 z`,a,b,{strokeWidth:3,fill:'#9cc7f0',fillStyle:'solid'},out);
  L(x-160*s,y+10*s,x+160*s,y+10*s,a,b,{stroke:'#e0483e',strokeWidth:4},out);
}
function tv(x,y,s,t0,t1,out,{screen='#1d2a3a',show=null}={}){ // x,y = centre of screen
  const w=420*s,h=250*s;
  let [a,b]=sub(t0,t1,0,0.4);
  F(`M${x-w/2-14*s} ${y-h/2-14*s} h ${w+28*s} v ${h+28*s} h ${-(w+28*s)} z`,a,b,'#2b2b2b',out);
  F(`M${x-w/2} ${y-h/2} h ${w} v ${h} h ${-w} z`,a,b,screen,out);
  P(`M${x-w/2-14*s} ${y-h/2-14*s} h ${w+28*s} v ${h+28*s} h ${-(w+28*s)} z`,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.35,0.6);
  P(`M${x-60*s} ${y+h/2+14*s} L ${x-90*s} ${y+h/2+60*s} M ${x+60*s} ${y+h/2+14*s} L ${x+90*s} ${y+h/2+60*s} M ${x-120*s} ${y+h/2+60*s} L ${x+120*s} ${y+h/2+60*s}`,a,b,{strokeWidth:6},out);
  C(x+w/2-6*s,y+h/2+6*s,10*s,b-0.05,b,{fill:'#4fd18b',fillStyle:'solid',stroke:'#4fd18b',strokeWidth:2},out);
  if(show){[a,b]=sub(t0,t1,0.6,1); show(x,y,w,h,a,b);}
  return {w,h};
}
function playIcon(x,y,s,t0,t1,out,color='#ffffff'){F(`M${x-26*s} ${y-34*s} L ${x+34*s} ${y} L ${x-26*s} ${y+34*s} Z`,t0,t1,color,out);P(`M${x-26*s} ${y-34*s} L ${x+34*s} ${y} L ${x-26*s} ${y+34*s} Z`,t0,t1,{stroke:color,strokeWidth:4},out);}
function printer3d(x,y,s,t0,t1,out,{layers=0,lt0=null,lt1=null,nozzleX=null,layersOut=null}={}){
  const w=400*s,h=440*s;
  let [a,b]=sub(t0,t1,0,0.35);
  // frame
  F(`M${x-w/2} ${y-h} h ${w} v ${h} h ${-w} z`,a,b,'#3a3f4b',out);
  F(`M${x-w/2+26*s} ${y-h+26*s} h ${w-52*s} v ${h-110*s} h ${-(w-52*s)} z`,a,b,'#eef3fb',out);
  P(`M${x-w/2} ${y-h} h ${w} v ${h} h ${-w} z M${x-w/2+26*s} ${y-h+26*s} h ${w-52*s} v ${h-110*s} h ${-(w-52*s)} z`,a,b,{strokeWidth:5},out);
  // control screen + knob
  [a,b]=sub(t0,t1,0.3,0.5);
  R(x-w/2+40*s,y-66*s,110*s,44*s,a,b,{fill:'#1e2430',fillStyle:'solid',strokeWidth:3},out);
  T('210°',x-w/2+95*s,y-34*s,30*s,a,b,{color:'#4fd18b',out,font:'cap',bold:0});
  C(x+w/2-70*s,y-44*s,40*s,a,b,{fill:'#c9ced6',fillStyle:'solid',strokeWidth:3},out);
  // gantry rail + bed
  [a,b]=sub(t0,t1,0.45,0.7);
  L(x-w/2+26*s,y-h+90*s,x+w/2-26*s,y-h+90*s,a,b,{strokeWidth:7,stroke:'#7d8594'},out);
  F(`M${x-150*s} ${y-128*s} h ${300*s} v ${16*s} h ${-300*s} z`,a,b,'#9aa3b2',out);
  P(`M${x-150*s} ${y-128*s} h ${300*s} v ${16*s} h ${-300*s} z`,a,b,{strokeWidth:4},out);
  // spool on the side
  [a,b]=sub(t0,t1,0.55,0.8);
  C(x+w/2+70*s,y-h+60*s,110*s,a,b,{fill:PLA,fillStyle:'solid',strokeWidth:4},out);
  C(x+w/2+70*s,y-h+60*s,36*s,a,b,{fill:'#ffffff',fillStyle:'solid',strokeWidth:3},out);
  P(`M${x+w/2+40*s} ${y-h+100*s} Q ${x+w/2} ${y-h+110*s} ${x+w/2-26*s} ${y-h+80*s}`,a,b,{stroke:ORANGE,strokeWidth:4},out);
  // print head
  [a,b]=sub(t0,t1,0.7,1);
  const hx=nozzleX??x;
  F(`M${hx-36*s} ${y-h+70*s} h ${72*s} v ${58*s} h ${-72*s} z`,a,b,'#e0483e',out);
  P(`M${hx-36*s} ${y-h+70*s} h ${72*s} v ${58*s} h ${-72*s} z M${hx-12*s} ${y-h+128*s} L ${hx} ${y-h+146*s} L ${hx+12*s} ${y-h+128*s}`,a,b,{strokeWidth:4},out);
  // printed layers: hook silhouette (plate on the left, arm along the bed curling up on the right)
  if(layers>0){
    const rows=[[[0,150]],[[0,150]],[[0,40],[118,150]],[[0,40],[118,150]],[[0,40]],[[0,40]],[[0,40]],[[0,40]],[[0,40]],[[0,40]]];
    for(let i=0;i<Math.min(layers,rows.length);i++){
      const u0=lerp(lt0,lt1,i/layers), u1=lerp(lt0,lt1,(i+1)/layers);
      const ly=y-128*s-(i+1)*14*s, lo=layersOut??out;
      for(const [a0,a1] of rows[i]){const lx=x-75*s+a0*s, lw=(a1-a0)*s;
        F(`M${lx} ${ly} h ${lw} v ${14*s} h ${-lw} z`,u0,u1,PLA,lo);
        P(`M${lx} ${ly} h ${lw} v ${14*s} h ${-lw} z`,u0,u1,{stroke:'#b8652a',strokeWidth:2,roughness:0.6},lo);}
    }
  }
}
// towel hook part (side view): x,y = top-left of back plate; broken = snapped tip
function bulb(x,y,s,t0,t1,out,{on=true,rays=true}={}){
  let [a,b]=sub(t0,t1,0,0.6);
  const glass=`M${x-34*s} ${y+20*s} C ${x-70*s} ${y-10*s} ${x-62*s} ${y-90*s} ${x} ${y-92*s} C ${x+62*s} ${y-90*s} ${x+70*s} ${y-10*s} ${x+34*s} ${y+20*s} Z`;
  F(glass,a,b,on?'#ffe46b':'#eef0f3',out); P(glass,a,b,{strokeWidth:5},out);
  P(`M${x-14*s} ${y+20*s} L ${x-8*s} ${y-30*s} M${x+14*s} ${y+20*s} L ${x+8*s} ${y-30*s} M${x-8*s} ${y-30*s} q ${8*s} ${-12*s} ${16*s} 0`,lerp(a,b,0.5),b,{strokeWidth:3,stroke:on?'#c98a00':'#9aa3b2'},out);
  [a,b]=sub(t0,t1,0.5,0.8);
  F(`M${x-30*s} ${y+20*s} h ${60*s} v ${36*s} h ${-60*s} z`,a,b,'#9aa3b2',out);
  P(`M${x-30*s} ${y+20*s} h ${60*s} v ${36*s} h ${-60*s} z M${x-30*s} ${y+32*s} h ${60*s} M${x-30*s} ${y+44*s} h ${60*s}`,a,b,{strokeWidth:4},out);
  if(on&&rays){[a,b]=sub(t0,t1,0.75,1);
    for(let k=0;k<7;k++){const an=Math.PI*(1.05+k*0.15), r1=95*s, r2=130*s;
      L(x+Math.cos(an)*r1,y-40*s+Math.sin(an)*r1,x+Math.cos(an)*r2,y-40*s+Math.sin(an)*r2,lerp(a,b,k/7),lerp(a,b,(k+1)/7),{stroke:'#f5b800',strokeWidth:6},out);}}
}
// apartment cut-away: 2x2 rooms with lamps; lit[i] = whether room i light on (0 TL,1 TR,2 BL,3 BR)
function watch(x,y,s,t0,t1,out,{face=null}={}){ // smartwatch, face(x,y,w,h,a,b) draws on screen
  let [a,b]=sub(t0,t1,0,0.4);
  F(`M${x-50*s} ${y-150*s} h ${100*s} l ${10*s} ${50*s} h ${-120*s} z`,a,b,'#4a5468',out);
  F(`M${x-60*s} ${y+100*s} h ${120*s} l ${-10*s} ${50*s} h ${-100*s} z`,a,b,'#4a5468',out);
  P(`M${x-50*s} ${y-150*s} h ${100*s} l ${10*s} ${50*s} M${x-60*s} ${y+100*s} l ${10*s} ${50*s} h ${100*s} l ${10*s} ${-50*s} M${x-60*s} ${y-100*s} l ${10*s} ${-50*s}`,a,b,{strokeWidth:4},out);
  const body=`M${x-80*s} ${y-100*s} h ${160*s} q ${20*s} 0 ${20*s} ${20*s} v ${160*s} q 0 ${20*s} ${-20*s} ${20*s} h ${-160*s} q ${-20*s} 0 ${-20*s} ${-20*s} v ${-160*s} q 0 ${-20*s} ${20*s} ${-20*s} z`;
  F(body,a,b,'#1e2430',out); P(body,a,b,{strokeWidth:5},out);
  R(x+100*s,y-30*s,12*s,40*s,a,b,{fill:'#9aa3b2',fillStyle:'solid',strokeWidth:3},out);
  if(face){[a,b]=sub(t0,t1,0.4,1); face(x,y,150*s,170*s,a,b);}
}
function heart(x,y,s,t0,t1,out){const d=`M${x} ${y+20*s} c ${-50*s} ${-30*s} ${-40*s} ${-70*s} 0 ${-50*s} c ${40*s} ${-20*s} ${50*s} ${20*s} 0 ${50*s}`;F(d,t0,t1,RED,out);P(d,t0,t1,{stroke:RED,strokeWidth:3},out);}
function cube(x,y,sz,t0,t1,out,{top='#7cc47a',left='#8b5e3c',right='#6e4a2f'}={}){
  const h=sz*0.5;
  const T_=`M${x} ${y-h} L ${x+sz} ${y} L ${x} ${y+h} L ${x-sz} ${y} Z`;
  const Lf=`M${x-sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x-sz} ${y+sz} Z`;
  const Rf=`M${x+sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x+sz} ${y+sz} Z`;
  F(T_,t0,t1,top,out);F(Lf,t0,t1,left,out);F(Rf,t0,t1,right,out);
  P(`${T_} ${Lf} ${Rf}`,t0,t1,{strokeWidth:3,roughness:0.6},out);
}
// ground of cubes: grid cols x rows starting at (x,y)
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
