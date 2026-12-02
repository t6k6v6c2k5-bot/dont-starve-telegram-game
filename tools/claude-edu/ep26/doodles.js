/* ======================= EP26 DOODLES (Game Master MCP: 6 board games vs Claude, honest Battleship) ======================= */
const CLAWD='#d97757', WOODL='#e9c99a', WOODD='#b9834e', SEA='#cfe6fb', SHIP='#8a93a3';
function rbox(x,y,w,h,r=18){return `M${x+r} ${y} h ${w-2*r} q ${r} 0 ${r} ${r} v ${h-2*r} q 0 ${r} ${-r} ${r} h ${-(w-2*r)} q ${-r} 0 ${-r} ${-r} v ${-(h-2*r)} q 0 ${-r} ${r} ${-r} z`}
function disc(cx,cy,r){return `M${cx-r} ${cy} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`}
// Claude spark (asterisk)
function spark(cx,cy,r,t0,t1,out){for(let i=0;i<6;i++){const g=i*Math.PI/3;const [a,b]=sub(t0,t1,i/6,(i+1)/6);
  L(cx-r*Math.cos(g),cy-r*Math.sin(g),cx+r*Math.cos(g),cy+r*Math.sin(g),a,b,{stroke:CLAWD,strokeWidth:9,roughness:0.4},out);}}
// game box tile (shadow + card + label)
function tile(x,y,w,h,label,t0,t1,out,fill='#fffaf0'){F(rbox(x+8,y+10,w,h,20),t0,t1,'rgba(0,0,0,0.15)',out);F(rbox(x,y,w,h,20),t0,t1,fill,out);
  P(rbox(x,y,w,h,20),t0,t1,{strokeWidth:4.5},out);if(label)T(label,x+w/2,y+h-16,34,t0,t1,{out,color:'#5a4a3a'});}
// checker board n×n at x,y with side s (flat fills, crisp)
function board(x,y,s,n,t0,t1,out,{light=WOODL,dark=WOODD}={}){const c=s/n;let d='';
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if((i+j)%2)d+=`M${x+j*c} ${y+i*c} h ${c} v ${c} h ${-c} z`;
  F(`M${x} ${y} h ${s} v ${s} h ${-s} z`,t0,t1,light,out);F(d,t0,t1,dark,out);P(`M${x} ${y} h ${s} v ${s} h ${-s} z`,t0,t1,{strokeWidth:5},out);return c;}
// chess piece silhouette: kind p (pawn) / k (king) / q (queen-ish crown); white or black
function piece(cx,by,s,kind,white,t0,t1,out){const fill=white?'#fbfbf7':'#2f2f35',st=white?INK:'#111';
  const base=`M${cx-22*s} ${by} h ${44*s} l ${-6*s} ${-12*s} h ${-32*s} z`;
  const body=`M${cx-16*s} ${by-12*s} q ${4*s} ${-22*s} ${10*s} ${-30*s} h ${12*s} q ${6*s} ${8*s} ${10*s} ${30*s} z`;
  let head;
  if(kind==='p')head=disc(cx,by-50*s,12*s);
  else if(kind==='k')head=`M${cx-12*s} ${by-42*s} h ${24*s} l ${-4*s} ${-14*s} h ${-16*s} z M${cx-3*s} ${by-56*s} v ${-18*s} h ${6*s} v ${18*s} z M${cx-9*s} ${by-68*s} h ${18*s} v ${6*s} h ${-18*s} z`;
  else head=`M${cx-14*s} ${by-42*s} h ${28*s} l ${4*s} ${-22*s} l ${-10*s} ${10*s} l ${-8*s} ${-14*s} l ${-8*s} ${14*s} l ${-10*s} ${-10*s} z`;
  const d=base+' '+body+' '+head;F(d,t0,t1,fill,out);
  const g=el('g',{});el('path',{d,fill:'none',stroke:st,'stroke-width':3.2*Math.max(0.7,s),'stroke-linejoin':'round'},g);items.push({g,els:[],flat:true,t0,t1,out});}
// round check / cross / question
function mark(cx,cy,kind,t0,t1,out,r=46){let [a,b]=sub(t0,t1,0,0.5);const col=kind==='yes'?GRN:RED;
  F(disc(cx,cy,r),a,b,kind==='yes'?'#d4efdc':'#fbd5d2',out);
  C(cx,cy,2*r,a,b,{stroke:col,strokeWidth:6},out);[a,b]=sub(t0,t1,0.5,1);
  if(kind==='yes')P(`M${cx-r*0.45} ${cy} l ${r*0.3} ${r*0.32} l ${r*0.6} ${-r*0.7}`,a,b,{stroke:col,strokeWidth:9},out);
  else P(`M${cx-r*0.38} ${cy-r*0.38} l ${r*0.76} ${r*0.76} M${cx+r*0.38} ${cy-r*0.38} l ${-r*0.76} ${r*0.76}`,a,b,{stroke:col,strokeWidth:9},out);}
// battleship 10×10 grid; returns cell size
function seaGrid(x,y,s,t0,t1,out){const c=s/10;let d='';
  for(let i=1;i<10;i++)d+=`M${x+i*c} ${y} v ${s} M${x} ${y+i*c} h ${s} `;
  F(`M${x} ${y} h ${s} v ${s} h ${-s} z`,t0,t1,SEA,out);
  const g=el('g',{});el('path',{d,stroke:'#7fa9cf','stroke-width':2,fill:'none'},g);items.push({g,els:[],flat:true,t0,t1,out});
  P(`M${x} ${y} h ${s} v ${s} h ${-s} z`,t0,t1,{strokeWidth:5},out);
  const lbl=(t,cx,cy)=>{const tg=el('text',{x:cx,y:cy,'font-size':c*0.62,'text-anchor':'middle',fill:'#5b6b7b','font-family':'Cap','font-weight':800},el('g',{}));tg.textContent=t;
    items.push({g:tg.parentNode,els:[],flat:true,t0,t1,out});};
  'ABCDEFGHIJ'.split('').forEach((L_,j)=>lbl(L_,x+j*c+c/2,y-c*0.25));
  for(let i=0;i<10;i++)lbl(String(i+1),x-c*0.5,y+i*c+c*0.72);
  return c;}
// ship from (col,row) length n, dir 'h'/'v'
function ship(x,y,c,col,row,n,dir,t0,t1,out){const w=dir==='h'?n*c:c,h=dir==='v'?n*c:c;
  const d=rbox(x+col*c+c*0.12,y+row*c+c*0.12,w-c*0.24,h-c*0.24,c*0.3);F(d,t0,t1,SHIP,out);
  const g=el('g',{});el('path',{d,fill:'none',stroke:'#3d4450','stroke-width':3},g);items.push({g,els:[],flat:true,t0,t1,out});}
function splash(x,y,c,col,row,t0,t1,out){const cx=x+col*c+c/2,cy=y+row*c+c/2;F(disc(cx,cy,c*0.22),t0,t1,'#2f7dd1',out);}
function boom(x,y,c,col,row,t0,t1,out){const cx=x+col*c+c/2,cy=y+row*c+c/2,r=c*0.32;
  P(`M${cx-r} ${cy-r} L${cx+r} ${cy+r} M${cx+r} ${cy-r} L${cx-r} ${cy+r}`,t0,t1,{stroke:RED,strokeWidth:6,roughness:0.5},out);}
function qmark(x,y,c,col,row,t0,t1,out){T('?',x+col*c+c/2,y+row*c+c*0.78,c*0.8,t0,t1,{out,color:'#7f93a8',bold:0.6});}
// crossed eye
function eyeOff(cx,cy,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);const d=`M${cx-60*s} ${cy} Q ${cx} ${cy-50*s} ${cx+60*s} ${cy} Q ${cx} ${cy+50*s} ${cx-60*s} ${cy} z`;
  F(d,a,b,'#ffffff',out);P(d,a,b,{strokeWidth:5},out);C(cx,cy,36*s,a,b,{fill:INK,fillStyle:'solid',strokeWidth:3},out);
  [a,b]=sub(t0,t1,0.6,1);L(cx-58*s,cy+44*s,cx+58*s,cy-44*s,a,b,{stroke:RED,strokeWidth:9,roughness:0.5},out);}
// star (github)
function star(cx,cy,r,t0,t1,out){let d='';for(let i=0;i<10;i++){const g=-Math.PI/2+i*Math.PI/5,rr=i%2?r*0.45:r;d+=(i?'L':'M')+(cx+rr*Math.cos(g))+' '+(cy+rr*Math.sin(g))+' ';}
  d+='z';F(d,t0,t1,'#ffd23f',out);P(d,t0,t1,{strokeWidth:4,roughness:0.5},out);}
// connect-four mini
function c4(x,y,w,t0,t1,out){const c=w/7,h=c*6;F(rbox(x,y,w,h,12),t0,t1,'#2f6fd1',out);P(rbox(x,y,w,h,12),t0,t1,{strokeWidth:4},out);
  const rows=['.......','.......','...Y...','..RY...','.YRR...','RYRYY.R'];
  rows.forEach((r,i)=>[...r].forEach((ch,j)=>F(disc(x+j*c+c/2,y+i*c+c/2,c*0.36),t0,t1,ch==='R'?'#e0483e':ch==='Y'?'#ffd23f':'#f6f1e7',out)));}
// tic-tac-toe mini
function ttt(x,y,s,t0,t1,out){const c=s/3;P(`M${x+c} ${y} v ${s} M${x+2*c} ${y} v ${s} M${x} ${y+c} h ${s} M${x} ${y+2*c} h ${s}`,t0,t1,{strokeWidth:5},out);
  const X=(i,j)=>P(`M${x+j*c+c*0.22} ${y+i*c+c*0.22} l ${c*0.56} ${c*0.56} M${x+j*c+c*0.78} ${y+i*c+c*0.22} l ${-c*0.56} ${c*0.56}`,t0,t1,{stroke:RED,strokeWidth:6},out);
  const O=(i,j)=>C(x+j*c+c/2,y+i*c+c/2,c*0.6,t0,t1,{stroke:BLUE,strokeWidth:6},out);
  X(0,0);O(0,2);X(1,1);O(2,0);X(2,2);}
// checkers mini (board + discs)
function checkersMini(x,y,s,t0,t1,out){const c=board(x,y,s,6,t0,t1,out,{light:'#f3e3c8',dark:'#5c3b22'});
  [[0,1,'r'],[0,3,'r'],[1,0,'r'],[1,4,'r'],[4,1,'k'],[4,5,'k'],[5,2,'k'],[3,2,'r']].forEach(([i,j,k])=>{
    F(disc(x+j*c+c/2,y+i*c+c/2,c*0.38),t0,t1,k==='r'?'#e0483e':'#2f2f35',out);});}
// backgammon mini
function bgMini(x,y,w,h,t0,t1,out){F(rbox(x,y,w,h,10),t0,t1,'#e9c99a',out);P(rbox(x,y,w,h,10),t0,t1,{strokeWidth:4},out);
  const n=6,c=w/n;let d1='',d2='';for(let j=0;j<n;j++){const tri=`M${x+j*c} ${y} l ${c/2} ${h*0.42} l ${c/2} ${-h*0.42} z M${x+j*c} ${y+h} l ${c/2} ${-h*0.42} l ${c/2} ${h*0.42} z `;(j%2?d1+=tri:d2+=tri);}
  F(d1,t0,t1,'#b9834e',out);F(d2,t0,t1,'#7a3b2a',out);
  F(rbox(x+w*0.32,y+h*0.36,h*0.3,h*0.3,5),t0,t1,'#fff',out);P(rbox(x+w*0.32,y+h*0.36,h*0.3,h*0.3,5),t0,t1,{strokeWidth:3},out);
  F(rbox(x+w*0.55,y+h*0.36,h*0.3,h*0.3,5),t0,t1,'#fff',out);P(rbox(x+w*0.55,y+h*0.36,h*0.3,h*0.3,5),t0,t1,{strokeWidth:3},out);
  F(disc(x+w*0.32+h*0.15,y+h*0.51,4)+' '+disc(x+w*0.55+h*0.08,y+h*0.44,4)+' '+disc(x+w*0.55+h*0.22,y+h*0.58,4),t0,t1,INK,out);}
// limit meter: n segments that vanish one by one at times ts[]
function meter(x,y,w,h,n,ts,t0,t1,out){F(rbox(x,y,w,h,16),t0,t1,'#ffffff',out);P(rbox(x,y,w,h,16),t0,t1,{strokeWidth:5},out);
  const c=(w-20)/n;for(let i=0;i<n;i++){const gone=ts[n-1-i]==null?out:ts[n-1-i];
    F(rbox(x+10+i*c+4,y+10,c-8,h-20,6),t0,t1,i<2?'#f0a33a':'#3aa76d',gone);}}
// yellow CTA sticker (cover + first ~3 s)
function klodSticker(cx,y,t0,t1,out){const w=700,h=118,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,26),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,26),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,26),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно —',cx,y+50,44,t0,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',cx,y+100,50,t0,t1,{out,font:'cap',bold:0,color:RED});}
