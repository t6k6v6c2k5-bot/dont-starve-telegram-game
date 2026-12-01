/* ======================= EP22 DOODLES (M5StickC buddy: Claude asks permission on a $20 stick) ======================= */
const ORG='#f08a24', ORGD='#c96a12', SCR='#14161c', PINK='#f7a8a0', CLAWD='#d97757';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
// M5StickC-style stick, portrait. x,y top-left; returns screen rect {x,y,w,h}
function stick(x,y,s,t0,t1,out,{led=false}={}){const w=180*s,h=360*s;let [a,b]=sub(t0,t1,0,0.4);
  F(rbox(x+14*s,y+18*s,w,h,30*s),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,30*s),a,b,ORG,out);
  F(`M${x+w-26*s} ${y+30*s} h ${16*s} v ${h-60*s} h ${-16*s} z`,a,b,ORGD,out);
  P(rbox(x,y,w,h,30*s),a,b,{strokeWidth:5},out);
  // side button B (right edge)
  F(rbox(x+w-4*s,y+110*s,18*s,70*s,6*s),a,b,'#9aa0aa',out);P(rbox(x+w-4*s,y+110*s,18*s,70*s,6*s),a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.4,0.75);
  const sc={x:x+24*s,y:y+30*s,w:w-58*s,h:200*s};
  F(rbox(sc.x-8*s,sc.y-8*s,sc.w+16*s,sc.h+16*s,12*s),a,b,'#2a2d35',out);
  F(`M${sc.x} ${sc.y} h ${sc.w} v ${sc.h} h ${-sc.w} z`,a,b,SCR,out);
  [a,b]=sub(t0,t1,0.75,1);
  // big front button A ("M5")
  F(rbox(x+40*s,y+262*s,w-90*s,64*s,14*s),a,b,'#d7dadf',out);P(rbox(x+40*s,y+262*s,w-90*s,64*s,14*s),a,b,{strokeWidth:4},out);
  T('M5',x+40*s+(w-90*s)/2,y+305*s,34*s,a,b,{color:'#4a4f59',out,bold:0.6});
  // little red LED on top
  C(x+w/2-14*s,y+14*s,10*s,a,b,{fill:led?'#ff2b2b':'#7a2222',fillStyle:'solid',strokeWidth:2},out);
  return sc;}
// pet face drawn on screen centre (Clawd-like orange critter). mood: idle|alert|happy|sleep
function pet(cx,cy,s,t0,t1,out,mood='idle'){let [a,b]=sub(t0,t1,0,0.5);
  const body=`M${cx-50*s} ${cy-34*s} h ${100*s} v ${62*s} h ${-100*s} z`;
  F(body,a,b,CLAWD,out);
  F(`M${cx-66*s} ${cy-10*s} h ${16*s} v ${18*s} h ${-16*s} z M${cx+50*s} ${cy-10*s} h ${16*s} v ${18*s} h ${-16*s} z`,a,b,CLAWD,out);
  F(`M${cx-40*s} ${cy+28*s} h ${12*s} v ${18*s} h ${-12*s} z M${cx-14*s} ${cy+28*s} h ${12*s} v ${18*s} h ${-12*s} z M${cx+4*s} ${cy+28*s} h ${12*s} v ${18*s} h ${-12*s} z M${cx+28*s} ${cy+28*s} h ${12*s} v ${18*s} h ${-12*s} z`,a,b,CLAWD,out);
  [a,b]=sub(t0,t1,0.5,1);
  if(mood==='sleep'){P(`M${cx-30*s} ${cy-8*s} h ${16*s} M${cx+14*s} ${cy-8*s} h ${16*s}`,a,b,{stroke:SCR,strokeWidth:5*s,roughness:0.3},out);}
  else if(mood==='happy'){P(`M${cx-32*s} ${cy-2*s} l ${10*s} ${-12*s} l ${10*s} ${12*s} M${cx+12*s} ${cy-2*s} l ${10*s} ${-12*s} l ${10*s} ${12*s}`,a,b,{stroke:SCR,strokeWidth:5*s,roughness:0.3},out);}
  else{const eh=mood==='alert'?20:14;F(`M${cx-28*s} ${cy-18*s} h ${10*s} v ${eh*s} h ${-10*s} z M${cx+18*s} ${cy-18*s} h ${10*s} v ${eh*s} h ${-10*s} z`,a,b,SCR,out);}
  if(mood==='alert'){T('!',cx+70*s,cy-34*s,54*s,a,b,{color:'#ffd23f',out,bold:1});}
  if(mood==='happy'){P(`M${cx+58*s} ${cy-46*s} c -6 -10 -20 -4 -13 6 l 13 13 l 13 -13 c 7 -10 -7 -16 -13 -6`,a,b,{stroke:'#ff6b6b',strokeWidth:3,fill:'#ff6b6b',fillStyle:'solid'},out);}
}
// small text on the stick screen (white mono-ish)
function st(sv,x,y,size,t0,t1,out,{anchor='middle',color='#ffffff'}={}){T(sv,x,y,size,t0,t1,{anchor,color,out,font:'cap',bold:0});}
// price tag
function priceTag(x,y,text,t0,t1,out,w=300,size=64,h=140){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x} ${y} h ${w} l 60 ${h/2} l -60 ${h/2} h ${-w} z`;
  F(`M${x+10} ${y+12} h ${w} l 60 ${h/2} l -60 ${h/2} h ${-w} z`,a,b,'rgba(0,0,0,0.15)',out);F(d,a,b,'#ffd86b',out);P(d,a,b,{strokeWidth:5},out);
  C(x+w+10,y+h/2,22,a,b,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:3},out);
  T(text,x+w/2,y+h/2+size*0.36,size,lerp(t0,t1,0.45),t1,{out,color:INK});}
// round decision button chip: kind 'yes'|'no'
function decision(cx,cy,kind,t0,t1,out,r=62){let [a,b]=sub(t0,t1,0,0.5);const col=kind==='yes'?GRN:RED;
  F(`M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`,a,b,kind==='yes'?'#d4efdc':'#fbd5d2',out);
  C(cx,cy,2*r,a,b,{stroke:col,strokeWidth:6},out);[a,b]=sub(t0,t1,0.5,1);
  if(kind==='yes')P(`M${cx-r*0.45} ${cy} l ${r*0.3} ${r*0.32} l ${r*0.6} ${-r*0.7}`,a,b,{stroke:col,strokeWidth:10},out);
  else P(`M${cx-r*0.38} ${cy-r*0.38} l ${r*0.76} ${r*0.76} M${cx+r*0.38} ${cy-r*0.38} l ${-r*0.76} ${r*0.76}`,a,b,{stroke:col,strokeWidth:10},out);}
// Claude spark (asterisk)
function spark(cx,cy,r,t0,t1,out){for(let i=0;i<6;i++){const g=i*Math.PI/3;const [a,b]=sub(t0,t1,i/6,(i+1)/6);
  L(cx-r*Math.cos(g),cy-r*Math.sin(g),cx+r*Math.cos(g),cy+r*Math.sin(g),a,b,{stroke:CLAWD,strokeWidth:9,roughness:0.4},out);}}
// radio waves between two points (Bluetooth link)
function waves(x,y,t0,t1,out,dir=1){for(let i=0;i<3;i++){const [a,b]=sub(t0,t1,i/3,(i+1)/3);const r=22+i*22;
  P(`M${x} ${y-r} A ${r} ${r} 0 0 ${dir>0?1:0} ${x} ${y+r}`,a,b,{stroke:BLUE,strokeWidth:5,roughness:0.5},out);}}
// gear icon
function gear(cx,cy,r,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  for(let i=0;i<8;i++){const g=i*Math.PI/4;F(`M${cx+(r+4)*Math.cos(g)-9} ${cy+(r+4)*Math.sin(g)-9} h 18 v 18 h -18 z`,a,b,'#8b93a3',out);}
  F(`M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`,a,b,'#8b93a3',out);
  C(cx,cy,2*r,a,b,{strokeWidth:4},out);[a,b]=sub(t0,t1,0.6,1);
  C(cx,cy,r*0.8,a,b,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:4},out);}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
