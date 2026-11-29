/* ======================= EP10 DOODLES (block world) ======================= */
// isometric cube: top, left, right faces
function cube(x,y,sz,t0,t1,out,{top='#7cc47a',left='#8b5e3c',right='#6e4a2f'}={}){
  const h=sz*0.5;
  const T_=`M${x} ${y-h} L ${x+sz} ${y} L ${x} ${y+h} L ${x-sz} ${y} Z`;
  const Lf=`M${x-sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x-sz} ${y+sz} Z`;
  const Rf=`M${x+sz} ${y} L ${x} ${y+h} L ${x} ${y+h+sz} L ${x+sz} ${y+sz} Z`;
  F(T_,t0,t1,top,out);F(Lf,t0,t1,left,out);F(Rf,t0,t1,right,out);
  P(`${T_} ${Lf} ${Rf}`,t0,t1,{strokeWidth:3,roughness:0.6},out);
}
// ground of cubes: grid cols x rows starting at (x,y)
function cubeField(x,y,sz,cols,rows,t0,t1,out,colors){
  const cells=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.push([c,r]);
  cells.sort((p,q)=>(p[0]+p[1])-(q[0]+q[1]));const n=cells.length;
  cells.forEach(([c,r],k)=>{const cx=x+(c-r)*sz, cy=y+(c+r)*sz*0.5; cube(cx,cy,sz,lerp(t0,t1,k/n),lerp(t0,t1,(k+1)/n),out,colors);});
}
// oak log house made of cubes (iso), grows layer by layer between t0..t1
function blockHouse(x,y,sz,t0,t1,out){
  const wood={top:'#c8925f',left:'#a8743f',right:'#8a5e32'}, roof={top:'#b94a3c',left:'#9a3a2f',right:'#7d2f26'};
  const layers=[[0,wood],[1,wood],[2,roof]]; let k=0;
  for(const [lv,col] of layers){
    const pts=lv<2?[[0,2],[0,1],[0,0],[1,0],[2,0],[2,1],[2,2],[1,2]]:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]];
    pts.sort((p,q)=>(p[0]+p[1])-(q[0]+q[1]));
    pts.forEach(([c,r])=>{if(lv<2&&c===1&&r===2)return;const u0=lerp(t0,t1,k/26),u1=lerp(t0,t1,(k+1)/26);k++;
      cube(x+(c-r)*sz,y+(c+r)*sz*0.5-lv*sz,sz,u0,u1,out,col);});
  }
}
function pickaxe(x,y,s,t0,t1,out,rot=-30){
  L(x-70*s,y+70*s,x+40*s,y-40*s,t0,t1,{stroke:'#8b5e3c',strokeWidth:14*s},out);
  P(`M${x-10*s} ${y-90*s} Q ${x+60*s} ${y-80*s} ${x+90*s} ${y-10*s} L ${x+70*s} ${y} Q ${x+50*s} ${y-50*s} ${x} ${y-70*s} Z`,t0,t1,{fill:'#9fd8e8',fillStyle:'solid',strokeWidth:5},out);
}
// blocky Promptik-bot: square head with face + body; hold = pickaxe
function blockBot(x,y,s,t0,t1,out,{label='Claude'}={}){ // y = feet
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-40*s} ${y} v ${-110*s} h ${80*s} v ${110*s} z`,a,b,'#2f7dd1',out); P(`M${x-40*s} ${y} v ${-110*s} h ${80*s} v ${110*s} z M${x} ${y} v ${-50*s}`,a,b,{strokeWidth:4},out);
  F(`M${x-80*s} ${y-110*s} h ${160*s} v ${-60*s} h ${-160*s} z`,a,b,'#2f7dd1',out);
  [a,b]=sub(t0,t1,0.4,1);
  const head=`M${x-70*s} ${y-170*s} h ${140*s} v ${-130*s} h ${-140*s} z`;
  F(head,a,b,'#ffffff',out); P(head,a,b,{strokeWidth:5},out);
  R(x-38*s,y-250*s,22*s,30*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);R(x+16*s,y-250*s,22*s,30*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(`M${x-26*s} ${y-204*s} q ${26*s} ${20*s} ${52*s} 0`,a,b,{strokeWidth:5},out);
  F(`M${x-60*s} ${y-210*s} h ${18*s} v ${10*s} h ${-18*s} z M${x+42*s} ${y-210*s} h ${18*s} v ${10*s} h ${-18*s} z`,a,b,'#f7a8a0',out);
  if(label)T(label,x,y-320*s,40*s,b-0.1,b+0.2,{color:BLUE,out,font:'cap',bold:0});
}
// simple player (you): blocky but different colours
function blockPlayer(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,1);
  F(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,'#3c6e47',out);P(`M${x-36*s} ${y} v ${-100*s} h ${72*s} v ${100*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,'#e0b04a',out);P(`M${x-70*s} ${y-100*s} h ${140*s} v ${-55*s} h ${-140*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,'#f3c9a5',out);P(`M${x-55*s} ${y-155*s} h ${110*s} v ${-110*s} h ${-110*s} z`,a,b,{strokeWidth:4},out);
  F(`M${x-55*s} ${y-245*s} h ${110*s} v ${-20*s} h ${-110*s} z`,a,b,'#5a3a22',out);
  R(x-30*s,y-215*s,16*s,20*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);R(x+14*s,y-215*s,16*s,20*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);
  T('ты',x,y-290*s,40*s,a,b,{color:DGRN,out,font:'cap',bold:0});}
// in-game chat line box
function gameChat(x,y,w,lines,t0,t1,out){
  F(`M${x} ${y} h ${w} v ${30+lines.length*54} h ${-w} z`,t0,lerp(t0,t1,0.2),'#1e2430',out,0.85);
  lines.forEach(([txt,col],i)=>T(txt,x+20,y+58+i*54,36,lerp(t0,t1,0.2+0.8*i/lines.length),lerp(t0,t1,0.2+0.8*(i+1)/lines.length),{anchor:'start',color:col||'#ffffff',out,font:'cap',bold:0}));
}
