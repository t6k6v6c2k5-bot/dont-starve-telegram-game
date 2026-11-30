/* ======================= EP11 DOODLES (head unit / adb) ======================= */
function codeScreen(x,y,w,h,lines,t0,t1,out,title='hook.scad'){
  F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.3),'#1e2430',out);
  P(`M${x} ${y} h ${w} v ${h} h ${-w} z M${x} ${y+44} h ${w}`,t0,lerp(t0,t1,0.35),{strokeWidth:5},out);
  for(let i=0;i<3;i++)C(x+24+i*26,y+22,14,lerp(t0,t1,0.3),lerp(t0,t1,0.4),{fill:[RED,YEL,GRN][i],fillStyle:'solid',strokeWidth:2},out);
  T(title,x+w-20,y+32,30,lerp(t0,t1,0.3),lerp(t0,t1,0.4),{anchor:'end',color:'#9aa3b2',out,font:'cap',bold:0});
  lines.forEach(([txt,col],i)=>{const u0=lerp(t0,t1,0.4+0.6*i/lines.length),u1=lerp(t0,t1,0.4+0.6*(i+1)/lines.length);
    T(txt,x+26,y+92+i*52,38,u0,u1,{anchor:'start',color:col,out,font:'cap',bold:0});});
}
// dashboard with an Android head unit (centre x, screen centre y), s scale; screen content via cb
function dash(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.4);
  const d=`M${x-380*s} ${y+150*s} Q ${x-370*s} ${y-150*s} ${x-200*s} ${y-190*s} L ${x+200*s} ${y-190*s} Q ${x+370*s} ${y-150*s} ${x+380*s} ${y+150*s} Z`;
  F(d,a,b,'#4a4f5c',out); P(d,a,b,{strokeWidth:6},out);
  [a,b]=sub(t0,t1,0.3,0.6);
  // air vents
  [-1,1].forEach(k=>{const vx=x+k*300*s;F(`M${vx-40*s} ${y-40*s} h ${80*s} v ${70*s} h ${-80*s} z`,a,b,'#2f333c',out);
    for(let i=0;i<4;i++)L(vx-34*s,y-28*s+i*16*s,vx+34*s,y-28*s+i*16*s,a,b,{stroke:'#8a93a6',strokeWidth:3},out);});}
function headunit(x,y,s,t0,t1,out,{ads=true}={}){let [a,b]=sub(t0,t1,0,0.4);
  const w=420*s,h=250*s;
  F(`M${x-w/2-18*s} ${y-h/2-18*s} h ${w+36*s} v ${h+36*s} h ${-(w+36*s)} z`,a,b,'#1d1f24',out);
  F(`M${x-w/2} ${y-h/2} h ${w} v ${h} h ${-w} z`,a,b,'#2a5a9e',out);
  P(`M${x-w/2-18*s} ${y-h/2-18*s} h ${w+36*s} v ${h+36*s} h ${-(w+36*s)} z`,a,b,{strokeWidth:6},out);
  [a,b]=sub(t0,t1,0.4,1);
  const ic=[['#f5c542',''],['#e0483e',''],['#3aa76d',''],['#ff8a3d',''],['#9b6bd6',''],['#18bcf2','']];
  ic.forEach(([c],i)=>{const cx=x-w/2+55*s+(i%3)*150*s, cy=y-h/2+70*s+Math.floor(i/3)*110*s;
    const d=`M${cx-34*s} ${cy-34*s} h ${68*s} v ${68*s} h ${-68*s} z`;F(d,lerp(a,b,i/6),lerp(a,b,(i+1)/6),c,out);P(d,lerp(a,b,i/6),lerp(a,b,(i+1)/6),{strokeWidth:3},out);});
  if(ads){F(`M${x+w/2-150*s} ${y-h/2+10*s} h ${140*s} v ${50*s} h ${-140*s} z`,lerp(a,b,0.8),b,'#ffd23f',out);
    T('AD',x+w/2-80*s,y-h/2+48*s,38*s,lerp(a,b,0.85),b,{color:RED,out,font:'cap',bold:0});}}
// product box with printed specs
function box(x,y,s,t0,t1,out,lines){let [a,b]=sub(t0,t1,0,0.4);
  const front=`M${x-170*s} ${y-120*s} h ${340*s} v ${260*s} h ${-340*s} z`;
  const top=`M${x-170*s} ${y-120*s} l ${60*s} ${-50*s} h ${340*s} l ${-60*s} ${50*s} z`;
  const side=`M${x+170*s} ${y-120*s} l ${60*s} ${-50*s} v ${260*s} l ${-60*s} ${50*s} z`;
  F(front,a,b,'#f2d9a9',out);F(top,a,b,'#f8e7c4',out);F(side,a,b,'#d9b97f',out);
  [front,top,side].forEach(d=>P(d,a,b,{strokeWidth:5},out));
  [a,b]=sub(t0,t1,0.4,1);
  lines.forEach(([txt,col],i)=>T(txt,x,y-40*s+i*80*s,64*s,lerp(a,b,i/lines.length),lerp(a,b,(i+1)/lines.length),{color:col||INK,out}));}
// wifi arcs
function wifi(x,y,s,t0,t1,out,col=BLUE){[1,2,3].forEach(k=>{const r=k*34*s;
  P(`M${x-r*0.8} ${y-r*0.6} Q ${x} ${y-r*1.25} ${x+r*0.8} ${y-r*0.6}`,lerp(t0,t1,(k-1)/3),lerp(t0,t1,k/3),{stroke:col,strokeWidth:8},out);});
  C(x,y,16*s,t0,lerp(t0,t1,0.3),{fill:col,fillStyle:'solid',stroke:col},out);}
// big red cross over something
function cross(x,y,r,t0,t1,out){L(x-r,y-r,x+r,y+r,t0,lerp(t0,t1,0.5),{stroke:RED,strokeWidth:12},out);L(x+r,y-r,x-r,y+r,lerp(t0,t1,0.5),t1,{stroke:RED,strokeWidth:12},out);}
function tick(x,y,s,t0,t1,out){P(`M${x-30*s} ${y} L ${x-8*s} ${y+24*s} L ${x+34*s} ${y-26*s}`,t0,t1,{stroke:GRN,strokeWidth:12*s},out);}
// CPU chip with N cores grid
function cpu(x,y,s,n,t0,t1,out,{fill='#cfd6e2',core='#2f7dd1'}={}){let [a,b]=sub(t0,t1,0,0.35);
  const d=`M${x-110*s} ${y-110*s} h ${220*s} v ${220*s} h ${-220*s} z`;F(d,a,b,fill,out);P(d,a,b,{strokeWidth:5},out);
  for(let i=0;i<5;i++){const p=-80*s+i*40*s;[[x+p,y-110*s,x+p,y-140*s],[x+p,y+110*s,x+p,y+140*s],[x-110*s,y+p,x-140*s,y+p],[x+110*s,y+p,x+140*s,y+p]].forEach(c=>L(...c,a,b,{strokeWidth:4},out));}
  [a,b]=sub(t0,t1,0.35,1);const cols=n>4?4:2, rows=Math.ceil(n/cols);
  for(let i=0;i<n;i++){const cx=x-((cols-1)/2)*48*s+(i%cols)*48*s, cy=y-((rows-1)/2)*60*s+Math.floor(i/cols)*60*s;
    const q=`M${cx-18*s} ${cy-22*s} h ${36*s} v ${44*s} h ${-36*s} z`;F(q,lerp(a,b,i/n),lerp(a,b,(i+1)/n),core,out);P(q,lerp(a,b,i/n),lerp(a,b,(i+1)/n),{strokeWidth:3},out);}}
// Android robot head-ish badge with number
function droid(x,y,s,num,t0,t1,out,col='#3ddc84'){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x-90*s} ${y} A ${90*s} ${90*s} 0 0 1 ${x+90*s} ${y} Z`;F(d,a,b,col,out);P(d,a,b,{strokeWidth:5},out);
  L(x-50*s,y-78*s,x-70*s,y-110*s,a,b,{strokeWidth:5},out);L(x+50*s,y-78*s,x+70*s,y-110*s,a,b,{strokeWidth:5},out);
  C(x-35*s,y-40*s,14*s,a,b,{fill:'#fff',fillStyle:'solid',strokeWidth:3},out);C(x+35*s,y-40*s,14*s,a,b,{fill:'#fff',fillStyle:'solid',strokeWidth:3},out);
  [a,b]=sub(t0,t1,0.5,1);T(String(num),x,y+110*s,110*s,a,b,{color:INK,out});}
// rec icon: phone handset + red record dot
function recCall(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.5);
  const h=`M${x-60*s} ${y-50*s} q ${-20*s} ${40*s} ${20*s} ${90*s} q ${40*s} ${40*s} ${80*s} ${20*s} l ${-20*s} ${-30*s} l ${-30*s} ${10*s} q ${-30*s} ${-20*s} ${-40*s} ${-50*s} l ${15*s} ${-25*s} z`;
  F(h,a,b,'#2b2b2b',out);P(h,a,b,{strokeWidth:4},out);[a,b]=sub(t0,t1,0.5,1);
  C(x+70*s,y-50*s,60*s,a,b,{fill:RED,fillStyle:'solid',strokeWidth:4},out);T('REC',x+70*s,y+30*s,40*s,a,b,{color:RED,out,font:'cap',bold:0});}
// CPU load bar: fill fraction p
function loadBar(x,y,w,p,t0,t1,out,label){const d=`M${x} ${y} h ${w} v 60 h ${-w} z`;F(d,t0,lerp(t0,t1,0.3),'#eef0f3',out);
  F(`M${x} ${y} h ${w*p} v 60 h ${-w*p} z`,lerp(t0,t1,0.3),t1,RED,out);P(d,t0,lerp(t0,t1,0.3),{strokeWidth:5},out);
  if(label)T(label,x+w*p+20,y+46,48,lerp(t0,t1,0.6),t1,{anchor:'start',color:RED,out,font:'cap',bold:0});}
// folder (backup)
function folder(x,y,s,t0,t1,out,label){let [a,b]=sub(t0,t1,0,0.5);
  const d=`M${x-90*s} ${y-60*s} h ${60*s} l ${16*s} ${18*s} h ${104*s} v ${112*s} h ${-180*s} z`;F(d,a,b,'#ffcf5c',out);P(d,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.5,1);if(label)T(label,x,y+120*s,52*s,a,b,{out});}
// rear camera icon
function camIcon(x,y,s,t0,t1,out){let [a,b]=sub(t0,t1,0,0.6);
  const d=`M${x-70*s} ${y-40*s} h ${30*s} l ${14*s} ${-20*s} h ${52*s} l ${14*s} ${20*s} h ${30*s} v ${90*s} h ${-140*s} z`;F(d,a,b,'#9aa3b2',out);P(d,a,b,{strokeWidth:5},out);
  C(x,y+4*s,56*s,a,b,{fill:'#1d1f24',fillStyle:'solid',strokeWidth:4},out);}
// KLOD sticker for first seconds
function klodSticker(t0,t1,out){const d='M120 1165 h 670 v 118 h -670 z';
  F(d,t0,t0+0.15,'#ffd23f',out);P('M132 1165 h 646 q 12 0 12 12 v 94 q 0 12 -12 12 h -646 q -12 0 -12 -12 v -94 q 0 -12 12 -12 z',t0,t1,{strokeWidth:5},out);
  T('Инструкция бесплатно —',455,1215,46,t0+0.1,t1,{out,font:'cap',bold:0});
  T('пиши КЛОД',455,1267,50,t0+0.2,t1+0.1,{color:RED,out,font:'cap',bold:0});}
