/* ======================= EP05 DOODLES (TV) ======================= */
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
