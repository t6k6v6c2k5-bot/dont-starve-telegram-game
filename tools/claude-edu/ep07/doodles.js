/* EP07 DOODLES: reused from ep04/ep05/ep06 */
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
function dongle(x,y,s,t0,t1,out){ // USB stick receiver with antenna socket
  let [a,b]=sub(t0,t1,0,0.4);
  const rr=12*s, bodyD=`M${x-90*s+rr} ${y-34*s} h ${150*s-2*rr} q ${rr} 0 ${rr} ${rr} v ${68*s-2*rr} q 0 ${rr} ${-rr} ${rr} h ${-(150*s-2*rr)} q ${-rr} 0 ${-rr} ${-rr} v ${-(68*s-2*rr)} q 0 ${-rr} ${rr} ${-rr} z`;
  F(bodyD,a,b,'#3a3f4b',out); P(bodyD,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.35,0.6);
  F(`M${x+60*s} ${y-22*s} h ${55*s} v ${44*s} h ${-55*s} z`,a,b,'#c9ced6',out); P(`M${x+60*s} ${y-22*s} h ${55*s} v ${44*s} h ${-55*s} z M${x+75*s} ${y-8*s} h 10 M${x+95*s} ${y-8*s} h 10`,a,b,{strokeWidth:4},out);
  T('SDR',x-15*s,y+14*s,40*s,lerp(a,b,0.5),b,{color:'#fff',out,bold:0.6,font:'cap'});
  [a,b]=sub(t0,t1,0.6,1);
  P(`M${x-90*s} ${y} L ${x-130*s} ${y} Q ${x-150*s} ${y} ${x-150*s} ${y-20*s} L ${x-150*s} ${y-60*s}`,a,lerp(a,b,0.5),{strokeWidth:4},out);
  L(x-150*s,y-60*s,x-150*s,y-200*s,lerp(a,b,0.5),b,{strokeWidth:6},out);
  C(x-150*s,y-206*s,14*s,b-0.05,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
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
function remote(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x-40*s} ${y-150*s} h ${80*s} q ${14*s} 0 ${14*s} ${14*s} v ${272*s} q 0 ${14*s} ${-14*s} ${14*s} h ${-80*s} q ${-14*s} 0 ${-14*s} ${-14*s} v ${-272*s} q 0 ${-14*s} ${14*s} ${-14*s} z`;
  F(d,a,b,'#3a3f4b',out); P(d,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);
  C(x,y-110*s,26*s,a,lerp(a,b,0.3),{fill:RED,fillStyle:'solid',strokeWidth:3},out);
  for(let r=0;r<4;r++)for(let c=0;c<3;c++)C(x-28*s+c*28*s,y-50*s+r*32*s,18*s,lerp(a,b,0.3+0.05*(r*3+c)),lerp(a,b,0.35+0.05*(r*3+c)),{fill:'#c9ced6',fillStyle:'solid',strokeWidth:2.5},out);
}
function router(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-90*s} ${y-30*s} h ${180*s} v ${60*s} h ${-180*s} z`,a,b,'#ffffff',out);
  P(`M${x-90*s} ${y-30*s} h ${180*s} v ${60*s} h ${-180*s} z M${x-60*s} ${y-30*s} L ${x-80*s} ${y-110*s} M${x+60*s} ${y-30*s} L ${x+80*s} ${y-110*s}`,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1); for(let i=0;i<4;i++)C(x-50*s+i*30*s,y,12*s,lerp(a,b,i/4),lerp(a,b,(i+1)/4),{fill:i%2?GRN:YEL,fillStyle:'solid',strokeWidth:2},out);
}
function sofa(x,y,s,t0,t1,out){ // y = floor
  let [a,b]=sub(t0,t1,0,0.6);
  const d=`M${x-170*s} ${y} v ${-70*s} q 0 ${-20*s} ${20*s} ${-20*s} h ${300*s} q ${20*s} 0 ${20*s} ${20*s} v ${70*s} z`;
  F(d,a,b,'#e8a07a',out); P(d,a,b,{strokeWidth:5},out);
  const back=`M${x-150*s} ${y-90*s} v ${-80*s} q 0 ${-20*s} ${20*s} ${-20*s} h ${260*s} q ${20*s} 0 ${20*s} ${20*s} v ${80*s}`;
  [a,b]=sub(t0,t1,0.4,1); F(back+' z',a,b,'#d98a63',out); P(back,a,b,{strokeWidth:5},out);
}

const ORANGE='#f08a3c', PLA='#f5a35b';
// 3D printer: x = centre, y = floor; prog = 0..1 how much of the part is printed (layers), part drawn by partFn on bed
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
function hook(x,y,s,t0,t1,out,{broken=false,color=PLA}={}){
  const plate=`M${x} ${y} h ${50*s} v ${190*s} h ${-50*s} z`;
  const arm=broken
    ? `M${x+50*s} ${y+120*s} h ${60*s} l ${10*s} ${12*s} l ${-12*s} ${10*s} l ${8*s} ${12*s} l ${-66*s} 0 z`
    : `M${x+50*s} ${y+120*s} h ${80*s} q ${40*s} 0 ${40*s} ${-40*s} v ${-30*s} h ${34*s} v ${30*s} q 0 ${74*s} ${-74*s} ${74*s} h ${-80*s} z`;
  let [a,b]=sub(t0,t1,0,0.6);
  F(plate,a,b,color,out); P(plate,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,1);
  F(arm,a,b,color,out); P(arm,a,b,{strokeWidth:5},out);
  // screw hole
  C(x+25*s,y+40*s,16*s,b-0.1,b,{fill:'#ffffff',fillStyle:'solid',strokeWidth:3},out);
  if(broken){ // snapped piece falling
    P(`M${x+140*s} ${y+150*s} l ${30*s} ${8*s} l ${-6*s} ${26*s} l ${-30*s} ${-6*s} z`,a,b,{strokeWidth:4,fill:color,fillStyle:'solid'},out);
  }
}
// caliper (штангенциркуль), horizontal; x,y left end of the beam
function caliper(x,y,s,t0,t1,out,reading='5.0'){
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x} ${y} h ${420*s} v ${34*s} h ${-420*s} z`,a,b,'#d7dce3',out);
  P(`M${x} ${y} h ${420*s} v ${34*s} h ${-420*s} z`,a,b,{strokeWidth:4},out);
  for(let i=1;i<20;i++)L(x+i*20*s,y,x+i*20*s,y+(i%5?10:18)*s,lerp(a,b,0.5),b,{strokeWidth:2},out);
  // fixed jaw
  P(`M${x} ${y+34*s} v ${90*s} l ${30*s} 0 l 0 ${-90*s}`,a,b,{strokeWidth:4,fill:'#d7dce3',fillStyle:'solid'},out);
  [a,b]=sub(t0,t1,0.5,1);
  // sliding jaw with display
  F(`M${x+110*s} ${y-40*s} h ${170*s} v ${110*s} h ${-170*s} z`,a,b,'#f5c542',out);
  P(`M${x+110*s} ${y-40*s} h ${170*s} v ${110*s} h ${-170*s} z M${x+110*s} ${y+70*s} v ${54*s} l ${-30*s} 0 l 0 ${-54*s}`,a,b,{strokeWidth:4},out);
  R(x+128*s,y-26*s,134*s,52*s,a,b,{fill:'#c8d6b9',fillStyle:'solid',strokeWidth:3},out);
  T(reading+' мм',x+195*s,y+12*s,34*s,lerp(a,b,0.6),b,{out,font:'cap',bold:0});
}
// code screen: lines of OpenSCAD-like code
function codeScreen(x,y,w,h,lines,t0,t1,out,title='hook.scad'){
  F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.3),'#1e2430',out);
  P(`M${x} ${y} h ${w} v ${h} h ${-w} z M${x} ${y+44} h ${w}`,t0,lerp(t0,t1,0.35),{strokeWidth:5},out);
  for(let i=0;i<3;i++)C(x+24+i*26,y+22,14,lerp(t0,t1,0.3),lerp(t0,t1,0.4),{fill:[RED,YEL,GRN][i],fillStyle:'solid',strokeWidth:2},out);
  T(title,x+w-20,y+32,30,lerp(t0,t1,0.3),lerp(t0,t1,0.4),{anchor:'end',color:'#9aa3b2',out,font:'cap',bold:0});
  lines.forEach(([txt,col],i)=>{const u0=lerp(t0,t1,0.4+0.6*i/lines.length),u1=lerp(t0,t1,0.4+0.6*(i+1)/lines.length);
    T(txt,x+26,y+92+i*52,38,u0,u1,{anchor:'start',color:col,out,font:'cap',bold:0});});
}
// isometric-ish render of the hook (preview picture)
function hookRender(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.5);
  // back plate box
  F(`M${x} ${y} l ${40*s} ${-20*s} v ${180*s} l ${-40*s} ${20*s} z`,a,b,'#d9824a',out);
  F(`M${x-30*s} ${y-15*s} l ${30*s} ${15*s} v ${180*s} l ${-30*s} ${-15*s} z`,a,b,PLA,out);
  F(`M${x-30*s} ${y-15*s} l ${40*s} ${-20*s} l ${30*s} ${15*s} l ${-40*s} ${20*s} z`,a,b,'#f8c495',out);
  P(`M${x-30*s} ${y-15*s} l ${40*s} ${-20*s} l ${30*s} ${15*s} v ${180*s} l ${-40*s} ${20*s} l ${-30*s} ${-15*s} z M${x} ${y} v ${180*s} M${x} ${y} l ${40*s} ${-20*s}`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.4,1);
  // arm: thick band drawn as outlined stroke
  const arm=`M${x+10*s} ${y+120*s} L ${x+120*s} ${y+175*s} Q ${x+175*s} ${y+200*s} ${x+178*s} ${y+130*s} L ${x+178*s} ${y+100*s}`;
  P(arm,a,b,{stroke:INK,strokeWidth:42*s,roughness:0.5},out);
  P(arm,a,b,{stroke:PLA,strokeWidth:32*s,roughness:0.5},out);
  P(arm,a,b,{stroke:'#f8c495',strokeWidth:8*s,roughness:0.5},out);
  C(x-15*s,y+30*s,14*s,b-0.1,b,{fill:'#ffffff',fillStyle:'solid',strokeWidth:2.5},out);
}
