/* ======================= EP12 DOODLES (limits) ======================= */
// rounded box path
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
// battery-like limit gauge: level 0..1, colour by level
function gauge(x,y,w,h,level,t0,t1,out,{label='',col=null}={}){
  const d=rbox(x,y,w,h,16); F(d,t0,lerp(t0,t1,0.3),'#ffffff',out); P(d,t0,lerp(t0,t1,0.5),{strokeWidth:6},out);
  F(rbox(x+w,y+h*0.3,22,h*0.4,6),t0,lerp(t0,t1,0.4),INK,out);
  const c=col||(level<0.2?RED:level<0.5?YEL:GRN);
  if(level>0.01)F(rbox(x+10,y+10,Math.max(24,(w-20)*level),h-20,10),lerp(t0,t1,0.5),t1,c,out);
  if(label)T(label,x+w/2,y+h+58,50,lerp(t0,t1,0.6),t1+0.2,{out});
}
// chat window (claude.ai-ish): header + n message bars
function chatWin(x,y,w,h,t0,t1,out,{title='Claude',msgs=4,tiny=false}={}){
  const d=rbox(x,y,w,h,22); let [a,b]=sub(t0,t1,0,0.35);
  F(d,a,b,'#ffffff',out); P(d,a,b,{strokeWidth:5},out);
  F(`M${x+2} ${y+70} h ${w-4} v -48 q 0 -20 -20 -20 h ${-(w-44)} q -20 0 -20 20 z`,a,b,'#f1e3d3',out);
  P(`M${x} ${y+70} h ${w}`,a,b,{strokeWidth:3},out);
  [0,1,2].forEach(i=>C(x+30+i*30,y+36,16,a,b,{fill:[RED,YEL,GRN][i],fillStyle:'solid',strokeWidth:2},out));
  T(title,x+118,y+48,34,a,b,{out,font:'cap',bold:0,color:'#7a5230',anchor:'start'});
  const rowH=tiny?44:64, gap=tiny?14:22;
  for(let i=0;i<msgs;i++){const [u,v]=sub(t0,t1,0.35+0.65*i/msgs,0.35+0.65*(i+1)/msgs);
    const me=i%2===0, bw=w*(me?0.55:0.72), bx=me?x+w-bw-24:x+24, by=y+96+i*(rowH+gap); if(by+rowH>y+h-10)break;
    F(rbox(bx,by,bw,rowH,14),u,v,me?'#dbe8fb':'#f3efe8',out); P(rbox(bx,by,bw,rowH,14),u,v,{strokeWidth:3,stroke:'#6b7280'},out);}
}
// document sheet with folded corner
function doc(x,y,s,t0,t1,out,color='#ffffff'){const w=90*s,h=118*s;
  const d=`M${x} ${y} h ${w-26*s} l ${26*s} ${26*s} v ${h-26*s} h ${-w} z`;
  F(d,t0,t1,color,out); P(d+` M${x+w-26*s} ${y} v ${26*s} h ${26*s}`,t0,t1,{strokeWidth:4},out);
  for(let i=0;i<3;i++)L(x+14*s,y+48*s+i*20*s,x+w-16*s,y+48*s+i*20*s,lerp(t0,t1,0.5),t1,{strokeWidth:3,stroke:'#9aa3ad'},out);}
// folder
function folder(x,y,w,h,t0,t1,out,label){let [a,b]=sub(t0,t1,0,0.5);
  const back=`M${x} ${y} h ${w*0.38} l ${24} ${-30} h ${w*0.62-24} v ${h+30} h ${-w} z`;
  F(back,a,b,'#e8a33c',out); P(back,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,1);
  const front=`M${x-10} ${y+40} h ${w+20} l ${-20} ${h-40} h ${-w+20} z`;
  F(front,a,b,'#f5c542',out); P(front,a,b,{strokeWidth:5},out);
  if(label)T(label,x+w/2,y+h*0.62+20,58,lerp(t0,t1,0.7),t1+0.2,{out,color:'#7a5230'});}
// gear
function gear(x,y,r,t0,t1,out){let d='';const n=8;for(let i=0;i<n*2;i++){const a=i*Math.PI/n, rr=i%2?r:r*1.28;d+=(i?' L ':'M')+(x+rr*Math.cos(a))+' '+(y+rr*Math.sin(a));}d+=' Z';
  F(d,t0,t1,'#c9d3df',out);P(d,t0,t1,{strokeWidth:5},out);C(x,y,r*0.8,lerp(t0,t1,0.5),t1,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:5},out);}
// clock face with "5 ч"
function clock(x,y,r,t0,t1,out,label){C(x,y,r*2,t0,lerp(t0,t1,0.6),{fill:'#ffffff',fillStyle:'solid',strokeWidth:6},out);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;L(x+r*0.8*Math.cos(a),y+r*0.8*Math.sin(a),x+r*0.92*Math.cos(a),y+r*0.92*Math.sin(a),lerp(t0,t1,0.4),lerp(t0,t1,0.7),{strokeWidth:3},out);}
  L(x,y,x,y-r*0.6,lerp(t0,t1,0.6),t1,{strokeWidth:6},out);L(x,y,x+r*0.45,y+r*0.2,lerp(t0,t1,0.6),t1,{strokeWidth:6,stroke:RED},out);
  if(label)T(label,x,y+r+70,56,lerp(t0,t1,0.7),t1+0.2,{out});}
// calendar page
function calendar(x,y,w,t0,t1,out,label){const h=w*0.9;let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x,y,w,h,14),a,b,'#ffffff',out);F(`M${x+2} ${y+60} v -44 q 0 -14 14 -14 h ${w-32} q 14 0 14 14 v 44 z`,a,b,RED,out);P(rbox(x,y,w,h,14),a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);for(let r=0;r<3;r++)for(let c=0;c<5;c++)R(x+20+c*(w-40)/5,y+80+r*(h-100)/3,(w-40)/5-10,(h-100)/3-12,lerp(a,b,(r*5+c)/15),lerp(a,b,(r*5+c+1)/15),{strokeWidth:2,stroke:'#6b7280',fill:(r===1&&c===2)?'#f7b4b4':'#f6f1e7',fillStyle:'solid'},out);
  if(label)T(label,x+w/2,y+h+70,56,lerp(t0,t1,0.7),t1+0.2,{out});}
// coin
function coin(x,y,r,t0,t1,out){C(x,y,r*2,t0,t1,{fill:'#f5c542',fillStyle:'solid',strokeWidth:4},out);T('₽',x,y+r*0.38,r*1.1,lerp(t0,t1,0.5),t1,{out,color:'#7a5230'});}
// promptik small head (sad/happy)
function pHead(x,y,s,t0,t1,out,{sad=false}={}){const d=rbox(x-70*s,y-60*s,140*s,120*s,30*s);
  F(d,t0,lerp(t0,t1,0.5),'#ffffff',out);P(d,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);
  E(x-26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);E(x+26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(sad?`M${x-22*s} ${y+34*s} q ${22*s} ${-18*s} ${44*s} 0`:`M${x-22*s} ${y+24*s} q ${22*s} ${18*s} ${44*s} 0`,lerp(t0,t1,0.7),t1,{strokeWidth:5},out);
  E(x-48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);E(x+48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:'#f7a8a0',fillStyle:'solid',stroke:'none'},out);}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
