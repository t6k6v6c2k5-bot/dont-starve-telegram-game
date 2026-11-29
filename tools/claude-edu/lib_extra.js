/* ======================= EP03 DOODLES ======================= */
function smallCloud(x,y,s,t0,t1,out,fill='#ffffff',stroke='#8a96a8'){
  const d=`M${x-60*s} ${y} c ${-30*s} 0 ${-30*s} ${-36*s} 0 ${-38*s} c ${6*s} ${-30*s} ${50*s} ${-34*s} ${62*s} ${-10*s} c ${16*s} ${-22*s} ${64*s} ${-12*s} ${58*s} ${18*s} c ${30*s} ${2*s} ${30*s} ${30*s} 0 ${30*s} z`;
  F(d,t0,t1,fill,out); P(d,t0,t1,{stroke,strokeWidth:4},out);}
function car(x,y,s,t0,t1,out){ // y = ground under wheels, x = centre
  const body=`M${x-230*s} ${y-40*s} L ${x-230*s} ${y-95*s} Q ${x-225*s} ${y-120*s} ${x-185*s} ${y-125*s} L ${x-120*s} ${y-130*s} L ${x-60*s} ${y-195*s} Q ${x-45*s} ${y-205*s} ${x-20*s} ${y-205*s} L ${x+90*s} ${y-205*s} Q ${x+115*s} ${y-205*s} ${x+130*s} ${y-190*s} L ${x+180*s} ${y-130*s} L ${x+215*s} ${y-122*s} Q ${x+240*s} ${y-115*s} ${x+240*s} ${y-90*s} L ${x+240*s} ${y-40*s} Z`;
  let [a,b]=sub(t0,t1,0,0.35);
  F(body,a,b,'#4f8fd6',out); F(`M${x-230*s} ${y-40*s} L ${x+240*s} ${y-40*s} L ${x+240*s} ${y-70*s} L ${x-230*s} ${y-70*s} Z`,a,b,'#3b74b5',out);
  P(body,a,b,{strokeWidth:5.5},out);
  [a,b]=sub(t0,t1,0.3,0.5);
  const w1=`M${x-100*s} ${y-135*s} L ${x-50*s} ${y-188*s} L ${x+20*s} ${y-188*s} L ${x+20*s} ${y-135*s} Z`;
  const w2=`M${x+35*s} ${y-135*s} L ${x+35*s} ${y-188*s} L ${x+95*s} ${y-188*s} Q ${x+110*s} ${y-186*s} ${x+120*s} ${y-175*s} L ${x+155*s} ${y-135*s} Z`;
  F(w1,a,b,'#d8ecfb',out); F(w2,a,b,'#d8ecfb',out); P(w1,a,b,{strokeWidth:4},out); P(w2,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.45,0.6);
  L(x+28*s,y-130*s,x+28*s,y-45*s,a,b,{strokeWidth:3.5},out); L(x-30*s,y-110*s,x-5*s,y-110*s,a,b,{strokeWidth:4},out); L(x+60*s,y-110*s,x+85*s,y-110*s,a,b,{strokeWidth:4},out);
  F(`M${x+215*s} ${y-105*s} h ${24*s} v ${22*s} h ${-24*s} z`,a,b,'#ffe38a',out); P(`M${x+215*s} ${y-105*s} h ${24*s} v ${22*s} h ${-24*s} z`,a,b,{strokeWidth:3.5},out);
  F(`M${x-230*s} ${y-105*s} h ${16*s} v ${20*s} h ${-16*s} z`,a,b,'#ff6b5b',out);
  for(const wx of [x-130*s,x+140*s]){const [c,d]=sub(t0,t1,0.6,0.9);
    F(`M${wx-48*s} ${y-40*s} a ${48*s} ${48*s} 0 1 0 ${96*s} 0 a ${48*s} ${48*s} 0 1 0 ${-96*s} 0`,c,d,'#2e2e2e',out);
    C(wx,y-40*s,96*s,c,d,{strokeWidth:5},out);
    C(wx,y-40*s,46*s,lerp(c,d,0.5),d,{fill:'#c9ced6',fillStyle:'solid',strokeWidth:4},out);
    for(let k=0;k<5;k++){const g=k*Math.PI*2/5;L(wx,y-40*s,wx+18*s*Math.cos(g),y-40*s+18*s*Math.sin(g),lerp(c,d,0.7),d,{strokeWidth:2.5},out);}}
}
function engineIcon(x,y,s,t0,t1,out,color='#f39c12'){
  const d=`M${x-60*s} ${y-20*s} h ${20*s} v ${-15*s} h ${25*s} v ${-12*s} h ${40*s} v ${12*s} h ${20*s} l ${15*s} ${15*s} h ${15*s} v ${-10*s} h ${12*s} v ${50*s} h ${-12*s} v ${-10*s} h ${-15*s} l ${-20*s} ${22*s} h ${-55*s} l ${-12*s} ${-12*s} h ${-13*s} v ${12*s} h ${-12*s} v ${-50*s} h ${12*s} z`;
  F(d,t0,t1,color,out); P(d,t0,t1,{strokeWidth:5},out);
}
function adapter(x,y,s,t0,t1,out){ // OBD adapter: trapezoid plug + body + LED
  let [a,b]=sub(t0,t1,0,0.5);
  const plug=`M${x-70*s} ${y} L ${x+70*s} ${y} L ${x+58*s} ${y+38*s} L ${x-58*s} ${y+38*s} Z`;
  F(plug,a,b,'#5a5f6b',out); P(plug,a,b,{strokeWidth:4.5},out);
  for(let i=0;i<8;i++)L(x-52*s+i*15*s,y+8*s,x-52*s+i*15*s,y+30*s,lerp(a,b,0.5),b,{stroke:'#e7c46a',strokeWidth:3},out);
  [a,b]=sub(t0,t1,0.4,0.9);
  const body=`M${x-64*s} ${y} L ${x-64*s} ${y-80*s} Q ${x-64*s} ${y-100*s} ${x-44*s} ${y-100*s} L ${x+44*s} ${y-100*s} Q ${x+64*s} ${y-100*s} ${x+64*s} ${y-80*s} L ${x+64*s} ${y} Z`;
  F(body,a,b,'#2f3440',out); P(body,a,b,{strokeWidth:5},out);
  T('OBD',x,y-38*s,40*s,lerp(a,b,0.5),b,{color:'#ffffff',out,bold:0.8});
  C(x+38*s,y-80*s,14*s,b-0.05,b,{fill:'#4fc3ff',fillStyle:'solid',stroke:'#4fc3ff',strokeWidth:2},out);
}
function btIcon(x,y,s,t0,t1,out){P(`M${x-18*s} ${y-18*s} L ${x+18*s} ${y+18*s} L ${x} ${y+36*s} L ${x} ${y-36*s} L ${x+18*s} ${y-18*s} L ${x-18*s} ${y+18*s}`,t0,t1,{stroke:BLUE,strokeWidth:6},out)}
function steering(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.4);
  F(`M${x-300*s} ${y-60*s} Q ${x} ${y-120*s} ${x+300*s} ${y-60*s} L ${x+300*s} ${y+90*s} L ${x-300*s} ${y+90*s} Z`,a,b,'#4a4f5a',out);
  P(`M${x-300*s} ${y-60*s} Q ${x} ${y-120*s} ${x+300*s} ${y-60*s} M${x-300*s} ${y+90*s} L ${x+300*s} ${y+90*s}`,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.3,0.8);
  C(x,y-120*s,260*s,a,b,{strokeWidth:16*s+4,stroke:'#2b2b2b'},out);
  P(`M${x-125*s} ${y-120*s} Q ${x} ${y-80*s} ${x+125*s} ${y-120*s} M${x} ${y-80*s} L ${x} ${y+8*s}`,lerp(a,b,0.4),b,{strokeWidth:12*s+3},out);
  C(x,y-100*s,60*s,lerp(a,b,0.7),b,{fill:'#777',fillStyle:'solid',strokeWidth:4},out);
}
function sparkPlug(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-14*s} ${y-130*s} h ${28*s} v ${60*s} h ${-28*s} z`,a,b,'#f2f2f2',out);
  P(`M${x-14*s} ${y-130*s} h ${28*s} v ${60*s} h ${-28*s} z M${x-14*s} ${y-115*s} h ${28*s} M${x-14*s} ${y-100*s} h ${28*s} M${x-14*s} ${y-85*s} h ${28*s}`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.4,1);
  F(`M${x-26*s} ${y-70*s} h ${52*s} v ${26*s} h ${-52*s} z`,a,b,'#b9bec8',out); P(`M${x-26*s} ${y-70*s} h ${52*s} v ${26*s} h ${-52*s} z`,a,b,{strokeWidth:4},out);
  P(`M${x-16*s} ${y-44*s} h ${32*s} v ${30*s} h ${-32*s} z M${x-16*s} ${y-34*s} l ${32*s} ${-6*s} M${x-16*s} ${y-24*s} l ${32*s} ${-6*s} M${x} ${y-14*s} v ${10*s} h ${14*s}`,a,b,{strokeWidth:3.5},out);
}
function coil(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.6);
  F(`M${x-34*s} ${y-150*s} h ${68*s} v ${40*s} h ${-68*s} z`,a,b,'#3a3f4b',out);
  F(`M${x-16*s} ${y-110*s} h ${32*s} v ${100*s} h ${-32*s} z`,a,b,'#e05b4b',out);
  P(`M${x-34*s} ${y-150*s} h ${68*s} v ${40*s} h ${-68*s} z M${x-16*s} ${y-110*s} h ${32*s} v ${100*s} h ${-32*s} z`,a,b,{strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.6,1); for(let i=0;i<4;i++)L(x-16*s,y-95*s+i*20*s,x+16*s,y-95*s+i*20*s,lerp(a,b,i/4),lerp(a,b,(i+1)/4),{strokeWidth:3},out);
  F(`M${x+34*s} ${y-140*s} h ${26*s} v ${20*s} h ${-26*s} z`,a,b,'#555',out); P(`M${x+34*s} ${y-140*s} h ${26*s} v ${20*s} h ${-26*s} z`,a,b,{strokeWidth:3},out);
  F(`M${x-8*s} ${y-10*s} h ${16*s} v ${22*s} h ${-16*s} z`,a,b,'#b9bec8',out); P(`M${x-8*s} ${y-10*s} h ${16*s} v ${22*s} h ${-16*s} z`,a,b,{strokeWidth:3},out);
}
function parkingSign(x,y,s,t0,t1,out){
  let [a,b]=sub(t0,t1,0,0.4); L(x,y,x,y-200*s,a,b,{stroke:'#777',strokeWidth:7},out);
  [a,b]=sub(t0,t1,0.3,0.8); F(`M${x-55*s} ${y-310*s} h ${110*s} v ${110*s} h ${-110*s} z`,a,b,'#2f7dd1',out);
  P(`M${x-55*s} ${y-310*s} h ${110*s} v ${110*s} h ${-110*s} z`,a,b,{strokeWidth:5},out);
  T('P',x,y-222*s,90*s,lerp(a,b,0.6),b,{color:'#ffffff',out,bold:1});
}
function chip(x,y,w,h,text,t0,t1,out,{fill='#fff',color=INK,size=46}={}){
  F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,t0+0.12,fill,out);
  P(`M${x+14} ${y} h ${w-28} q 14 0 14 14 v ${h-28} q 0 14 -14 14 h ${-(w-28)} q -14 0 -14 -14 v ${-(h-28)} q 0 -14 14 -14 z`,t0,t1,{strokeWidth:4},out);
  T(text,x+w/2,y+h/2+size*0.33,size,lerp(t0,t1,0.5),t1+0.2,{color,out});
}
function promptikCTA(S,W,tl,line,CX){
  const o=99; scene(o);
  T('Хочешь так же?',CX,380,92,S(line,0),S(line,0.6),{out:o});
  R(100,500,710,200,S(line,0.6),S(line,1.0),{strokeWidth:5,fill:'#ffffff',fillStyle:'solid'},o);
  C(185,600,96,S(line,0.9),S(line,1.1),{fill:'#f5c542',fillStyle:'solid',strokeWidth:4},o);
  T('ты',185,616,46,S(line,1.0),S(line,1.2),{out:o});
  const tk=Math.max(1.2,W(line,tl.lines[line].wt.length-3));
  T('КЛОД',260,650,150,S(line,tk),S(line,tk+0.5),{anchor:'start',color:RED,out:o});
  P('M270 684 Q 400 704 530 680',S(line,tk+0.5),S(line,tk+0.8),{stroke:YEL,strokeWidth:14,roughness:1.4},o);
  P('M730 565 c -12 -22 -44 -10 -30 14 l 30 30 l 30 -30 c 14 -24 -18 -36 -30 -14',S(line,tk+0.8),S(line,tk+1.1),{stroke:RED,strokeWidth:4,fill:'#f7b4b4',fillStyle:'solid'},o);
  const mx=230,my=1060,k=0.5;
  const trn=(x,y)=>`${mx+(x-540)*k} ${my+(y-540)*k}`;
  P(`M${trn(300,300)} C ${trn(300,220)} ${trn(360,180)} ${trn(440,180)} L ${trn(660,180)} C ${trn(760,180)} ${trn(800,230)} ${trn(800,310)} L ${trn(800,560)} C ${trn(800,640)} ${trn(750,690)} ${trn(660,690)} L ${trn(500,690)} L ${trn(380,800)} L ${trn(410,690)} C ${trn(340,690)} ${trn(300,640)} ${trn(300,560)} Z`,S(line,1.2),S(line,1.7),{fill:'#fff',fillStyle:'solid',strokeWidth:7},o);
  E(mx+(470-540)*k,my+(420-540)*k,28,38,S(line,1.7),S(line,1.8),{fill:INK,fillStyle:'solid',strokeWidth:3},o);
  E(mx+(630-540)*k,my+(420-540)*k,28,38,S(line,1.75),S(line,1.85),{fill:INK,fillStyle:'solid',strokeWidth:3},o);
  E(mx+(420-540)*k,my+(520-540)*k,34,18,S(line,1.85),S(line,1.95),{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},o);
  E(mx+(680-540)*k,my+(520-540)*k,34,18,S(line,1.85),S(line,1.95),{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},o);
  P(`M${trn(480,540)} Q ${trn(550,610)} ${trn(620,540)}`,S(line,1.9),S(line,2.1),{strokeWidth:6},o);
  T('пришлю',420,1010,72,S(line,2.3),S(line,2.7),{anchor:'start',out:o});
  T('инструкцию',420,1090,72,S(line,2.6),S(line,3.1),{anchor:'start',out:o});
}

