/* ======================= EP20 DOODLES (thermal receipt printer) ======================= */
const PAPER='#fffdf6', PINK='#f7a8a0', PRT='#3a3f4b', PRTL='#555c6b';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
// torn-edge receipt strip (zigzag bottom); returns nothing. op = paper opacity (fading)
function strip(x,y,w,h,t0,t1,out,{shadow=true,op=1}={}){let [a,b]=sub(t0,t1,0,0.5);
  let z='';const n=Math.round(w/24);for(let i=0;i<n;i++)z+=` l ${-w/n/2} 14 l ${-w/n/2} -14`;
  const d=`M${x} ${y} h ${w} v ${h}${z} z`;
  if(shadow)F(`M${x+12} ${y+14} h ${w} v ${h} h ${-w} z`,a,b,'rgba(0,0,0,0.16)',out);
  F(d,a,b,PAPER,out,op);P(d,a,b,{strokeWidth:4,stroke:'#6b6b6b',roughness:0.7},out);}
// printed text on receipt (Nunito, dark grey)
function pt(s,x,y,size,t0,t1,out,{anchor='start',color='#2a2a2a'}={}){T(s,x,y,size,t0,t1,{anchor,color,out,font:'cap',bold:0});}
function cbox(x,y,s,t0,t1,out,done=false){P(`M${x} ${y} h ${s} v ${s} h ${-s} z`,t0,t1,{strokeWidth:3.5,roughness:0.5},out);
  if(done)P(`M${x+5} ${y+s*0.5} l ${s*0.3} ${s*0.32} l ${s*0.55} ${-s*0.72}`,lerp(t0,t1,0.5),t1,{stroke:GRN,strokeWidth:5},out);}
// checklist on a strip: items [[text,done]]
function checklist(x,y,items,size,t0,t1,out,gap=64){items.forEach(([s,d],i)=>{const a=lerp(t0,t1,i/items.length),b=lerp(t0,t1,(i+1)/items.length);
  cbox(x,y+i*gap-size*0.8,size*0.85,a,lerp(a,b,0.5),out,d);pt(s,x+size*1.2,y+i*gap,size,lerp(a,b,0.3),b,out);});}
function dash(x1,x2,y,t0,t1,out){P(`M${x1} ${y} H ${x2}`,t0,t1,{stroke:'#9a9a9a',strokeWidth:3,strokeLineDash:[10,8],roughness:0.3},out);}
// receipt printer (front view). x,y = top-left of body, s scale. Paper slot on top.
function printer(x,y,s,t0,t1,out,{led=true}={}){const w=340*s,h=210*s;let [a,b]=sub(t0,t1,0,0.45);
  F(rbox(x+14*s,y+18*s,w,h,30*s),a,b,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,30*s),a,b,PRT,out);P(rbox(x,y,w,h,30*s),a,b,{strokeWidth:5},out);
  F(rbox(x+16*s,y+14*s,w-32*s,70*s,20*s),a,b,PRTL,out);
  [a,b]=sub(t0,t1,0.45,0.8);
  F(`M${x+40*s} ${y+38*s} h ${w-80*s} v ${14*s} h ${-(w-80*s)} z`,a,b,'#15171c',out);
  P(`M${x+40*s} ${y+120*s} h ${110*s}`,a,b,{stroke:'#8b93a3',strokeWidth:4},out);
  P(`M${x+40*s} ${y+150*s} h ${80*s}`,a,b,{stroke:'#8b93a3',strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.8,1);
  C(x+w-60*s,y+140*s,44*s,a,b,{fill:'#c9ccd3',fillStyle:'solid',strokeWidth:3},out);
  if(led)C(x+w-130*s,y+140*s,18*s,a,b,{fill:'#62d26f',fillStyle:'solid',strokeWidth:2},out);}
// paper roll (side view)
function roll(x,y,r,t0,t1,out){C(x,y,r*2,t0,t1,{fill:PAPER,fillStyle:'solid',strokeWidth:5},out);
  C(x,y,r*0.9,lerp(t0,t1,0.4),t1,{fill:'#d9d2c2',fillStyle:'solid',strokeWidth:3},out);
  P(`M${x} ${y+r} H ${x+r*2.2} v ${-r*0.25}`,lerp(t0,t1,0.5),t1,{strokeWidth:4},out);}
// skill card (document with Claude spark)
function skillCard(x,y,w,h,t0,t1,out){let [a,b]=sub(t0,t1,0,0.45);
  F(rbox(x+10,y+12,w,h,20),a,b,'rgba(0,0,0,0.15)',out);F(rbox(x,y,w,h,20),a,b,'#ffffff',out);P(rbox(x,y,w,h,20),a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,0.75);const cx=x+70,cy=y+70;
  for(let i=0;i<6;i++){const g=i*Math.PI/3;L(cx,cy,cx+34*Math.cos(g),cy+34*Math.sin(g),a,b,{stroke:'#d97757',strokeWidth:9,roughness:0.4},out);}
  T('скилл',x+120,y+88,54,a,b,{anchor:'start',out});
  [a,b]=sub(t0,t1,0.75,1);
  [0,1,2].forEach(i=>L(x+36,y+150+i*34,x+w-40-i*50,y+150+i*34,lerp(a,b,i/3),lerp(a,b,(i+1)/3),{stroke:'#9aa3ad',strokeWidth:5},out));}
// ink cartridge crossed out
function inkX(x,y,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  F(rbox(x,y,130,170,14),a,b,'#2f3440',out);P(rbox(x,y,130,170,14),a,b,{strokeWidth:5},out);
  F(`M${x+20} ${y+60} h 90 v 80 h -90 z`,a,b,'#4b8bd9',out);
  P(`M${x+65} ${y-34} q -22 30 0 40 q 22 -10 0 -40 z`,a,b,{fill:'#4b8bd9',fillStyle:'solid',strokeWidth:4},out);
  [a,b]=sub(t0,t1,0.55,1);
  L(x-30,y-50,x+160,y+200,a,lerp(a,b,0.5),{stroke:RED,strokeWidth:14},out);L(x+160,y-50,x-30,y+200,lerp(a,b,0.5),b,{stroke:RED,strokeWidth:14},out);}
// price tag
function priceTag(x,y,text,t0,t1,out,w=300,size=64){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x} ${y} h ${w} l 60 70 l -60 70 h ${-w} z`;
  F(`M${x+10} ${y+12} h ${w} l 60 70 l -60 70 h ${-w} z`,a,b,'rgba(0,0,0,0.15)',out);F(d,a,b,'#ffd86b',out);P(d,a,b,{strokeWidth:5},out);
  C(x+w+10,y+70,22,a,b,{fill:'#f6f1e7',fillStyle:'solid',strokeWidth:3},out);
  T(text,x+w/2,y+92,size,lerp(t0,t1,0.45),t1,{out,color:INK});}
// sudoku mini grid
function sudoku(x,y,c,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  for(let i=0;i<=6;i++){const w=i%3==0?4:2;L(x+i*c,y,x+i*c,y+6*c,lerp(a,b,i/14),lerp(a,b,(i+1)/14),{strokeWidth:w,roughness:0.3},out);
    L(x,y+i*c,x+6*c,y+i*c,lerp(a,b,(i+7)/14),lerp(a,b,(i+8)/14),{strokeWidth:w,roughness:0.3},out);}
  [a,b]=sub(t0,t1,0.5,1);[[0,0,'5'],[2,1,'3'],[4,0,'1'],[1,3,'6'],[5,2,'4'],[3,4,'2'],[0,5,'9'],[4,5,'7']].forEach(([i,j,s],k)=>pt(s,x+i*c+c/2,y+j*c+c*0.78,c*0.7,lerp(a,b,k/8),lerp(a,b,(k+1)/8),out,{anchor:'middle'}));}
// small sun + cloud weather icon
function weatherIcon(x,y,t0,t1,out){sun(x,y,t0,lerp(t0,t1,0.6),out);smallCloud(x+40,y+30,0.55,lerp(t0,t1,0.4),t1,out,'#ffffff','#6b6b6b');}
// promptik small head
function pHead(x,y,s,t0,t1,out,{sad=false}={}){const d=rbox(x-70*s,y-60*s,140*s,120*s,30*s);
  F(d,t0,lerp(t0,t1,0.5),'#ffffff',out);P(d,t0,lerp(t0,t1,0.6),{strokeWidth:5},out);
  E(x-26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);E(x+26*s,y-8*s,16*s,24*s,lerp(t0,t1,0.6),t1,{fill:INK,fillStyle:'solid',strokeWidth:2},out);
  P(sad?`M${x-22*s} ${y+34*s} q ${22*s} ${-18*s} ${44*s} 0`:`M${x-22*s} ${y+24*s} q ${22*s} ${18*s} ${44*s} 0`,lerp(t0,t1,0.7),t1,{strokeWidth:5},out);
  E(x-48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:PINK,fillStyle:'solid',stroke:'none'},out);E(x+48*s,y+16*s,18*s,10*s,lerp(t0,t1,0.7),t1,{fill:PINK,fillStyle:'solid',stroke:'none'},out);}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
