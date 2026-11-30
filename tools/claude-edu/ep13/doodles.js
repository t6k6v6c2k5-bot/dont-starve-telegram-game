/* ======================= EP13 DOODLES (PCB / KiCad) ======================= */
const PCBG='#2f8a52', PCBD='#1f6b3c', CU='#d9a441', SILK='#f4f1e6';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
// IC package with pins (x,y = top-left of body)
function ic(x,y,w,h,label,t0,t1,out,{pins=4}={}){let [a,b]=sub(t0,t1,0,0.6);
  for(let i=0;i<pins;i++){const py=y+(i+0.5)*h/pins-6;
    F(`M${x-18} ${py} h 18 v 12 h -18 z`,a,b,'#c9ccd3',out);F(`M${x+w} ${py} h 18 v 12 h -18 z`,a,b,'#c9ccd3',out);}
  F(rbox(x,y,w,h,6),a,b,'#23262d',out);P(rbox(x,y,w,h,6),a,b,{strokeWidth:3,stroke:'#0d0f12'},out);
  C(x+14,y+14,10,a,b,{fill:'#555b66',fillStyle:'solid',strokeWidth:1,stroke:'#555b66'},out);
  if(label)T(label,x+w/2,y+h/2+10,Math.min(28,w/4),lerp(t0,t1,0.5),t1,{color:'#cfd4dc',out,font:'cap',bold:0});}
function resistor(x,y,t0,t1,out,{v=false}={}){const w=v?22:56,h=v?56:22;
  F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,t1,'#d8c6a0',out);P(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,t1,{strokeWidth:3},out);
  const cols=[RED,'#6b3fa0',INK];cols.forEach((c,i)=>{if(v)F(`M${x} ${y+12+i*12} h ${w} v 6 h ${-w} z`,t0,t1,c,out);else F(`M${x+12+i*12} ${y} h 6 v ${h} h -6 z`,t0,t1,c,out);});}
function cap(x,y,r,t0,t1,out){C(x,y,r*2,t0,t1,{fill:'#3f6fb5',fillStyle:'solid',strokeWidth:3},out);
  P(`M${x-r*0.55} ${y-r*0.55} A ${r*0.78} ${r*0.78} 0 0 1 ${x+r*0.55} ${y-r*0.55}`,t0,t1,{stroke:'#d9e3f2',strokeWidth:4},out);}
function led(x,y,t0,t1,out,col=RED){C(x,y,30,t0,t1,{fill:col,fillStyle:'solid',strokeWidth:3},out);C(x-4,y-5,8,lerp(t0,t1,0.5),t1,{fill:'#fff',fillStyle:'solid',stroke:'none'},out);}
function pad(x,y,t0,t1,out){C(x,y,20,t0,t1,{fill:CU,fillStyle:'solid',strokeWidth:2,stroke:'#9c6f1f'},out);C(x,y,7,t0,t1,{fill:'#1b1b1b',fillStyle:'solid',stroke:'none'},out);}
function hole(x,y,t0,t1,out){C(x,y,34,t0,t1,{fill:CU,fillStyle:'solid',strokeWidth:2,stroke:'#9c6f1f'},out);C(x,y,18,t0,t1,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:2},out);}
function trace(d,t0,t1,out,w=9){P(d,t0,t1,{stroke:CU,strokeWidth:w,roughness:0.5,bowing:0.3},out);}
// full detailed board; phases: board 0–0.25, parts 0.25–0.6, traces 0.6–1 (so parts/traces can be timed via sub-ranges)
function pcb(x,y,w,h,t0,t1,out,{label='',parts=[t0,t1],traces=[t0,t1],shadow=true}={}){
  let [a,b]=sub(t0,t1,0,0.4);
  if(shadow)F(rbox(x+14,y+16,w,h,20),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,20),a,b,PCBG,out);P(rbox(x,y,w,h,20),a,b,{strokeWidth:6,stroke:PCBD},out);
  F(rbox(x+16,y+16,w-32,h-32,14),a,b,'#36985c',out,0.55);
  [[x+34,y+34],[x+w-34,y+34],[x+34,y+h-34],[x+w-34,y+h-34]].forEach(([hx,hy])=>hole(hx,hy,a,b,out));
  const sx=w/640, sy=h/420; const X=v=>x+v*sx, Y=v=>y+v*sy;
  // traces (under parts visually drawn first in time window traces)
  const [ta,tb]=traces, tr=[
    `M${X(150)} ${Y(170)} H ${X(230)} V ${Y(110)} H ${X(330)}`,
    `M${X(150)} ${Y(230)} H ${X(260)} V ${Y(300)} H ${X(420)}`,
    `M${X(400)} ${Y(140)} H ${X(500)} V ${Y(210)}`,
    `M${X(330)} ${Y(250)} V ${Y(350)} H ${X(560)}`,
    `M${X(470)} ${Y(300)} H ${X(560)} V ${Y(250)}`,
    `M${X(90)} ${Y(320)} H ${X(200)} V ${Y(370)} H ${X(300)}`];
  tr.forEach((d,i)=>trace(d,lerp(ta,tb,i/tr.length),lerp(ta,tb,(i+1)/tr.length),out,Math.max(5,9*sx)));
  // parts
  const [pa,pb]=parts, n=9, s=(i)=>[lerp(pa,pb,i/n),lerp(pa,pb,(i+1)/n)];
  ic(X(300),Y(160),160*sx,120*sy,'MCU',...s(0),out,{pins:5});
  ic(X(470),Y(110),70*sx,60*sy,'',...s(1),out,{pins:2});
  resistor(X(120),Y(150),...s(2),out); resistor(X(120),Y(215),...s(3),out);
  cap(X(520),Y(290),26*sx,...s(4),out); cap(X(590),Y(210),20*sx,...s(5),out);
  led(X(90),Y(110),...s(6),out,RED); led(X(150),Y(110),...s(6),out,GRN);
  [0,1,2,3].forEach(i=>pad(X(220+i*36),Y(375),...s(7),out));
  if(label)T(label,X(470),Y(395),Math.max(24,30*sx),...s(8),{color:SILK,out,font:'cap',bold:0});
}
// KiCad-like editor window with dotted grid
function editor(x,y,w,h,t0,t1,out,title='KiCad'){let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x,y,w,h,20),a,b,'#ffffff',out);P(rbox(x,y,w,h,20),a,b,{strokeWidth:5},out);
  F(`M${x+2} ${y+64} h ${w-4} v -42 q 0 -20 -20 -20 h ${-(w-44)} q -20 0 -20 20 z`,a,b,'#dfe7f3',out);P(`M${x} ${y+64} h ${w}`,a,b,{strokeWidth:3},out);
  [0,1,2].forEach(i=>C(x+30+i*30,y+34,16,a,b,{fill:[RED,YEL,GRN][i],fillStyle:'solid',strokeWidth:2},out));
  T(title,x+120,y+46,34,a,b,{out,font:'cap',bold:0,color:'#2d4a7a',anchor:'start'});
  const g=el('g',{});for(let gx=x+40;gx<x+w-20;gx+=40)for(let gy=y+100;gy<y+h-20;gy+=40)el('circle',{cx:gx,cy:gy,r:2.2,fill:'#b9c3d1'},g);
  items.push({g,els:[],flat:true,t0:lerp(t0,t1,0.4),t1,out});}
// reddit-like post card
function redditCard(x,y,w,h,t0,t1,out,{title='',votes=''}={}){let [a,b]=sub(t0,t1,0,0.4);
  F(rbox(x,y,w,h,20),a,b,'#ffffff',out);P(rbox(x,y,w,h,20),a,b,{strokeWidth:5},out);
  C(x+50,y+50,52,a,b,{fill:'#ff4500',fillStyle:'solid',strokeWidth:3},out);
  T('r/ClaudeAI',x+92,y+62,38,a,b,{anchor:'start',out,font:'cap',bold:0,color:'#ff4500'});
  [a,b]=sub(t0,t1,0.3,0.7);
  title.split('\n').forEach((s,i)=>T(s,x+36,y+150+i*66,54,lerp(a,b,i/2),lerp(a,b,(i+1)/2),{anchor:'start',out}));
  [a,b]=sub(t0,t1,0.7,1);
  P(`M${x+w-110} ${y+70} l 24 -30 l 24 30 h -14 v 22 h -20 v -22 z`,a,b,{stroke:'#ff4500',strokeWidth:5,fill:'#ffd2bf',fillStyle:'solid'},out);
  if(votes)T(votes,x+w-86,y+130,40,a,b,{out,color:'#ff4500',font:'cap',bold:0});}
// factory
function factory(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x} ${y} v ${-120*s} l ${70*s} ${-50*s} v ${50*s} l ${70*s} ${-50*s} v ${50*s} l ${70*s} ${-50*s} v ${170*s} z`;
  F(`M${x+150*s} ${y-170*s} h ${40*s} v ${-110*s} h ${-40*s} z`,a,b,'#b0624b',out);P(`M${x+150*s} ${y-170*s} h ${40*s} v ${-110*s} h ${-40*s} z`,a,b,{strokeWidth:4},out);
  F(d,a,b,'#9aa6b8',out);P(d,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);
  for(let i=0;i<3;i++)F(`M${x+(20+i*70)*s} ${y-80*s} h ${40*s} v ${30*s} h ${-40*s} z`,lerp(a,b,i/3),lerp(a,b,(i+1)/3),'#ffd86b',out);
  smallCloud(x+170*s,y-310*s,0.6*s,a,b,out,'#e6e6e6','#9aa3ad');}
// parcel
function parcel(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  const d=`M${x} ${y} l ${90*s} ${-40*s} l ${90*s} ${40*s} v ${110*s} l ${-90*s} ${40*s} l ${-90*s} ${-40*s} z`;
  F(d,a,b,'#d6a868',out);P(d+` M${x} ${y} l ${90*s} ${40*s} l ${90*s} ${-40*s} M${x+90*s} ${y+40*s} v ${110*s}`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.6,1);P(`M${x+45*s} ${y-20*s} l ${90*s} ${40*s} v ${30*s}`,a,b,{stroke:'#8a5a24',strokeWidth:8},out);}
// magnifier
function magnifier(x,y,r,t0,t1,out){C(x,y,r*2,t0,t1,{fill:'rgba(220,235,255,0.55)',fillStyle:'solid',strokeWidth:8},out);
  L(x+r*0.72,y+r*0.72,x+r*1.5,y+r*1.5,lerp(t0,t1,0.5),t1,{strokeWidth:18,stroke:WOOD},out);}
// tiny schematic (resistor zigzag + wires) for the "check" scene
function schematic(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.3);
  F(rbox(x,y,w,h,16),a,b,'#ffffff',out);P(rbox(x,y,w,h,16),a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.3,1);const S={stroke:'#2d4a7a',strokeWidth:5};
  P(`M${x+40} ${y+90} H ${x+130} l 12 -22 l 22 44 l 22 -44 l 22 44 l 22 -44 l 12 22 H ${x+340}`,a,lerp(a,b,0.4),S,out);
  P(`M${x+340} ${y+90} V ${y+h-70} M${x+310} ${y+h-70} H ${x+370} M${x+322} ${y+h-56} H ${x+358}`,lerp(a,b,0.4),lerp(a,b,0.6),S,out);
  P(`M${x+40} ${y+90} V ${y+h-60} H ${x+200}`,lerp(a,b,0.6),lerp(a,b,0.8),S,out);
  R(x+200,y+h-100,90,80,lerp(a,b,0.8),b,{strokeWidth:4,stroke:'#2d4a7a',fill:'#eef3fb',fillStyle:'solid'},out);}
// promptik small head (copied from ep12)
function pHead(x,y,s,t0,t1,out,{sad=false}={}){const d=rbox(x-70*s,y-60*s,140*s,120*s,30*s);
  F(d,t0,lerp(t0,t1,0.5),'#ffffff',out);P(d,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);
  E(x-26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);E(x+26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(sad?`M${x-22*s} ${y+34*s} q ${22*s} ${-18*s} ${44*s} 0`:`M${x-22*s} ${y+24*s} q ${22*s} ${18*s} ${44*s} 0`,lerp(t0,t1,0.7),t1,{strokeWidth:5},out);
  E(x-48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);E(x+48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);}
// lightbulb idea
function bulb(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  C(x,y,110*s,a,b,{fill:'#ffe27a',fillStyle:'solid',strokeWidth:5},out);
  R(x-24*s,y+50*s,48*s,34*s,a,b,{fill:'#c9ccd3',fillStyle:'solid',strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.6,1);[[-90,0],[90,0],[0,-95],[-66,-66],[66,-66]].forEach(([dx,dy],i)=>L(x+dx*0.75*s,y+dy*0.75*s,x+dx*s,y+dy*s,lerp(a,b,i/5),lerp(a,b,(i+1)/5),{stroke:'#e8a92a',strokeWidth:6},out));}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
