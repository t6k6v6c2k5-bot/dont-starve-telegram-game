/* ======================= EP29 CHEAT-SHEET: blackout — 8 projects where Claude helps =======================
   Same technique as ep24/ep21: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep over the KLOD sticker. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['svitlo-guard','Claude Code знает','график отключений','kirilpolishchukdev-art/svitlo-guard','sched'],
 ['Claude Cube','кубик на столе:','когда дадут свет','defydef1/claude-cube-smalltv-ultra','cube'],
 ['deyecloud-skills','спроси инвертор','Deye про батарею','DeyeCloudDevelopers/deyecloud-skills','inverter'],
 ['growatt-mcp-server','Growatt: сколько','дали панели','ratoshniuk/growatt-mcp-server','panel'],
 ['weather-mcp','хватит ли солнца','панелям завтра','weather-mcp/weather-mcp','sun'],
 ['starlink-blade-mcp','Starlink: сигнал','и помехи','piersdd/starlink-blade-mcp','dish'],
 ['meshcore-mcp','чат по радио','без вышек','dpup/meshcore-mcp','mesh'],
 ['claude-code-local','нет интернета?','модель на ноутбуке','nicedreamzapp/claude-code-local','local'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});
const DARK='#3a3f4b';

/* ---------- icons (centre cx,cy; ~110x110) ---------- */
function smallBulb(bx,by,s,a,b,o,on){ // small light bulb
  F(`M${bx-14*s} ${by} a ${14*s} ${14*s} 0 1 1 ${28*s} 0 q 0 ${8*s} ${-7*s} ${14*s} h ${-14*s} q ${-7*s} ${-6*s} ${-7*s} ${-14*s} z`,a,b,on?'#ffd23f':'#d6dbe3',o);
  P(`M${bx-14*s} ${by} a ${14*s} ${14*s} 0 1 1 ${28*s} 0 q 0 ${8*s} ${-7*s} ${14*s} h ${-14*s} q ${-7*s} ${-6*s} ${-7*s} ${-14*s} z`,a,b,st(3),o);
  F(`M${bx-7*s} ${by+16*s} h ${14*s} v ${8*s} h ${-14*s} z`,a,b,'#9aa3b2',o);
}
function icSched(cx,cy,a,b,o){ // terminal window + outage bar + bulb
  cx=cx-10; const x=cx-50,y=cy-46;
  F(rbox(x,y,100,74,8),a,b,'#1d2430',o); F(`M${x} ${y+8} q 0 -8 8 -8 h 84 q 8 0 8 8 v 6 h -100 z`,a,b,'#c9ced6',o);
  [['#e0483e',0],['#f5c542',1],['#4fd18b',2]].forEach(([c,i])=>F(`M${x+8+i*10} ${y+7} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`,a,b,c,o));
  T('>_',x+10,y+40,22,a,b,{out:o,font:'cap',bold:0,color:'#4fd18b',anchor:'start'});
  // 24h schedule bar: green / dark (no power)
  [[0,'#4fd18b',30],[30,'#2b2b2b',22],[52,'#4fd18b',24],[76,'#2b2b2b',12]].forEach(([dx,c,w])=>F(`M${x+6+dx} ${y+54} h ${w} v 10 h ${-w} z`,a,b,c,o));
  P(rbox(x,y,100,74,8),a,b,st(4),o);
  smallBulb(cx+42,cy+30,0.8,a,b,o,true);
}
function icCube(cx,cy,a,b,o){ // little desk cube TV with a face + bars
  cx=cx-12; const x=cx-42,y=cy-50;
  F(rbox(x,y,84,84,12),a,b,'#f4f1e8',o); P(rbox(x,y,84,84,12),a,b,st(4),o);
  F(rbox(x+10,y+10,64,54,6),a,b,'#16202c',o);
  F(`M${x+24} ${y+28} a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0 M${x+50} ${y+28} a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`,a,b,'#f08a3c',o);
  [[0,'#4fd18b',22],[22,'#e0483e',14],[36,'#4fd18b',20]].forEach(([dx,c,w])=>F(`M${x+14+dx} ${y+46} h ${w} v 8 h ${-w} z`,a,b,c,o));
  F(`M${cx-26} ${y+84} h 52 l 8 12 h -68 z`,a,b,'#c9ced6',o); P(`M${cx-26} ${y+84} h 52 l 8 12 h -68 z`,a,b,st(3),o);
}
function battery(bx,by,w,h,lvl,a,b,o){
  F(rbox(bx,by,w,h,6),a,b,'#ffffff',o);
  F(`M${bx+5} ${by+h-5-(h-10)*lvl} h ${w-10} v ${(h-10)*lvl} h ${-(w-10)} z`,a,b,'#4fd18b',o);
  P(rbox(bx,by,w,h,6),a,b,st(3.5),o); F(`M${bx+w/2-8} ${by-7} h 16 v 7 h -16 z`,a,b,INK,o);
}
function icInverter(cx,cy,a,b,o){ // inverter box with display + battery
  cx=cx-26; const x=cx-34,y=cy-52;
  F(rbox(x,y,68,100,8),a,b,'#e8ecf2',o); P(rbox(x,y,68,100,8),a,b,st(4),o);
  F(rbox(x+10,y+14,48,26,4),a,b,'#1d3557',o);
  T('82%',x+34,y+34,18,a,b,{out:o,font:'cap',bold:0,color:'#4fd18b'});
  [0,1,2].forEach(i=>C(x+18+i*16,y+56,8,a,b,{fill:['#4fd18b','#f5c542','#c9ced6'][i],fillStyle:'solid',strokeWidth:2},o));
  P(`M${x+12} ${y+76} h 44 M${x+12} ${y+86} h 44`,a,b,{strokeWidth:2.5,stroke:'#7a8699',roughness:0.3},o);
  battery(cx+42,cy-14,28,58,0.8,a,b,o);
  P(`M${x+68} ${cy+10} L ${cx+42} ${cy+16}`,a,b,{strokeWidth:3,stroke:RED,roughness:0.4},o);
}
function icPanel(cx,cy,a,b,o){ // solar panel + sun
  cx=cx-10; const x=cx-54,y=cy-18;
  const sx=cx+34, sy=cy-40;
  F(`M${sx-16} ${sy} a 16 16 0 1 0 32 0 a 16 16 0 1 0 -32 0`,a,b,'#ffd23f',o);
  for(let i=0;i<8;i++){const an=i*Math.PI/4;P(`M${sx+Math.cos(an)*22} ${sy+Math.sin(an)*22} L ${sx+Math.cos(an)*31} ${sy+Math.sin(an)*31}`,a,b,{stroke:'#f0b429',strokeWidth:3.5,roughness:0.3},o);}
  const d=`M${x+14} ${y} h 84 l 14 46 h -112 z`;
  F(d,a,b,'#2f5d9e',o);
  P(`M${x+42} ${y} l 4 46 M${x+70} ${y} l 8 46 M${x+7} ${y+23} h 98`,a,b,{stroke:'#cfe3ff',strokeWidth:2.5,roughness:0.3},o);
  P(d,a,b,st(4),o);
  P(`M${cx} ${y+46} v 18 M${cx-20} ${y+64} h 40`,a,b,st(4),o);
}
function icSun(cx,cy,a,b,o){ // sun behind a cloud
  cx=cx-2;
  const sx=cx-10, sy=cy-22;
  F(`M${sx-22} ${sy} a 22 22 0 1 0 44 0 a 22 22 0 1 0 -44 0`,a,b,'#ffd23f',o);
  for(let i=0;i<8;i++){const an=i*Math.PI/4;P(`M${sx+Math.cos(an)*28} ${sy+Math.sin(an)*28} L ${sx+Math.cos(an)*37} ${sy+Math.sin(an)*37}`,a,b,{stroke:'#f0b429',strokeWidth:4,roughness:0.3},o);}
  const cd=`M${cx-26} ${cy+40} a 17 17 0 0 1 6 -32 a 22 22 0 0 1 40 -4 a 15 15 0 0 1 10 36 z`;
  F(cd,a,b,'#ffffff',o); P(cd,a,b,st(4),o);
  P(`M${cx-14} ${cy+50} l -4 10 M${cx+2} ${cy+50} l -4 10 M${cx+18} ${cy+50} l -4 10`,a,b,{stroke:BLUE,strokeWidth:3.5,roughness:0.3},o);
}
function icDish(cx,cy,a,b,o){ // flat Starlink dish on a pole + satellite
  cx=cx-22;
  F(`M${cx-34} ${cy-2} L ${cx+10} ${cy-36} L ${cx+30} ${cy-10} L ${cx-14} ${cy+24} Z`,a,b,'#f4f1e8',o);
  P(`M${cx-34} ${cy-2} L ${cx+10} ${cy-36} L ${cx+30} ${cy-10} L ${cx-14} ${cy+24} Z`,a,b,st(4),o);
  P(`M${cx-2} ${cy+10} L ${cx+4} ${cy+52} M${cx-14} ${cy+54} h 36`,a,b,st(4.5),o);
  const s1=cx+38, s2=cy-58;
  F(rbox(s1-7,s2-5,14,10,3),a,b,'#9aa3b2',o);
  F(`M${s1-24} ${s2-4} h 15 v 8 h -15 z M${s1+9} ${s2-4} h 15 v 8 h -15 z`,a,b,'#2f5d9e',o);
  P(`M${cx+18} ${cy-30} q 6 -8 12 -10 M${cx+24} ${cy-22} q 10 -14 22 -18`,a,b,{stroke:BLUE,strokeWidth:3.5,roughness:0.3},o);
}
function loraRadio(rx,ry,c,a,b,o){
  F(rbox(rx-16,ry-24,32,48,6),a,b,c,o); P(rbox(rx-16,ry-24,32,48,6),a,b,st(3),o);
  F(`M${rx-10} ${ry-16} h 20 v 12 h -20 z`,a,b,'#dff1ff',o);
  P(`M${rx+10} ${ry-24} L ${rx+10} ${ry-50}`,a,b,{strokeWidth:4,roughness:0.3},o);
}
function icMesh(cx,cy,a,b,o){ // two LoRa radios with a message hopping, crossed-out tower
  cx=cx-6;
  loraRadio(cx-30,cy+20,'#f08a3c',a,b,o); loraRadio(cx+30,cy+20,'#2f7dd1',a,b,o);
  P(`M${cx-20} ${cy-36} q 20 -22 40 0`,a,b,{stroke:GRN,strokeWidth:4,roughness:0.4,strokeLineDash:[8,6]},o);
  F(rbox(cx-16,cy-16,32,20,6),a,b,'#ffffff',o); P(rbox(cx-16,cy-16,32,20,6),a,b,st(2.5),o);
  P(`M${cx-9} ${cy-9} h 18 M${cx-9} ${cy-3} h 10`,a,b,{strokeWidth:2.5,stroke:'#7a8699',roughness:0.2},o);
  const tx=cx, ty=cy+46; // tiny crossed tower
  P(`M${tx-8} ${ty+12} L ${tx} ${ty-10} L ${tx+8} ${ty+12}`,a,b,{strokeWidth:3,stroke:'#7a8699',roughness:0.3},o);
  P(`M${tx-12} ${ty-8} L ${tx+12} ${ty+14}`,a,b,{strokeWidth:4,stroke:RED,roughness:0.3},o);
}
function icLocal(cx,cy,a,b,o){ // laptop with crossed wifi + chip
  cx=cx-14; const x=cx-46,y=cy-44;
  F(rbox(x,y,92,62,6),a,b,DARK,o); F(`M${x+6} ${y+6} h 80 v 50 h -80 z`,a,b,'#16202c',o);
  T('>_',x+14,y+38,22,a,b,{out:o,font:'cap',bold:0,color:'#f08a3c',anchor:'start'});
  P(rbox(x,y,92,62,6),a,b,st(4),o);
  F(`M${x-10} ${y+66} h 112 l -8 10 h -96 z`,a,b,'#c9ced6',o); P(`M${x-10} ${y+66} h 112 l -8 10 h -96 z`,a,b,st(3.5),o);
  const wx=cx+38, wy=cy+42; // wifi crossed
  F(`M${wx-22} ${wy} a 22 22 0 1 0 44 0 a 22 22 0 1 0 -44 0`,a,b,'#ffffff',o);
  P(`M${wx-12} ${wy-2} q 12 -10 24 0 M${wx-6} ${wy+4} q 6 -5 12 0`,a,b,{stroke:BLUE,strokeWidth:3,roughness:0.3},o);
  C(wx,wy,44,a,b,{stroke:RED,strokeWidth:4.5,roughness:0.4},o);
  P(`M${wx-15} ${wy+15} L ${wx+15} ${wy-15}`,a,b,{stroke:RED,strokeWidth:4.5,roughness:0.3},o);
}
const ICONS={sched:icSched,cube:icCube,inverter:icInverter,panel:icPanel,sun:icSun,dish:icDish,mesh:icMesh,local:icLocal};

const PATHS=[],BEN=[],NAMES=[],HEAD=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  HEAD.push(T('Свет отключили?',CX,165,90,a,b,{out:o,color:RED}));
  HEAD.push(T('Claude поможет пережить блэкаут',CX,255,72,a,b,{out:o,color:RED}));
  HEAD.push(T('8 проектов: график, инвертор, Starlink, связь',CX,322,40,a,b,{out:o,color:BLUE}));
  P(`M${CX-330} 340 Q ${CX} 358 ${CX+330} 336`,a,b,{stroke:YEL,strokeWidth:14,roughness:1.3},o);
  const W=385,H=250,X0=[60,465],Y0=372,GAP=16;
  CARDS.forEach(([name,b1,b2,path,kind],i)=>{
    const x=X0[i%2], y=Y0+Math.floor(i/2)*(H+GAP);
    F(rbox(x+6,y+8,W,H,22),a,b,'rgba(0,0,0,0.10)',o);
    F(rbox(x,y,W,H,22),a,b,'#ffffff',o); P(rbox(x,y,W,H,22),a,b,{strokeWidth:4,roughness:0.9},o);
    F(`M${x+16} ${y+42} a 26 26 0 1 0 52 0 a 26 26 0 1 0 -52 0`,a,b,NUMC[i],o);
    T(String(i+1),x+42,y+54,34,a,b,{out:o,font:'cap',bold:0,color:'#ffffff'});
    NAMES.push(T(name,x+82,y+56,34,a,b,{out:o,font:'cap',bold:0,anchor:'start'}));
    ICONS[kind](x+62,y+142,a,b,o);
    BEN.push(T(b1,x+124,y+130,42,a,b,{out:o,anchor:'start'}));
    BEN.push(T(b2,x+124,y+176,42,a,b,{out:o,anchor:'start'}));
    PATHS.push(T(path,x+20,y+230,32,a,b,{out:o,anchor:'start',color:'#4a5568',bold:0.8}));
  });
  T('📌 Сохрани, чтобы не потерять',CX,1478,52,a,b,{out:o});
  klod(CX,1500,a,b,o);
  window.fitAll=function(){
  for(const g of [...HEAD,...NAMES,...BEN,...PATHS]){const tx=g.querySelector('text'); if(!tx.dataset.fs)tx.dataset.fs=tx.getAttribute('font-size'); tx.setAttribute('font-size',tx.dataset.fs);}
  for(const g of HEAD){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>800)tx.setAttribute('font-size',Math.floor(+tx.dataset.fs*800/w));}
  for(const g of NAMES){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>290)tx.setAttribute('font-size',Math.floor(34*290/w));}
  for(const g of BEN){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>240)tx.setAttribute('font-size',Math.max(34,Math.floor(42*240/w)));}
  for(const g of PATHS){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>352)tx.setAttribute('font-size',Math.floor(32*352/w));}
  };
  // highlight sweep: a soft shine passes across the yellow KLOD sticker (clipped to it)
  const svg=document.getElementById('s'), defs=svg.querySelector('defs');
  const lg=document.createElementNS(NS,'linearGradient'); lg.id='sweepG';
  [['0',0],['0.5',0.6],['1',0]].forEach(([off,op])=>{const s=document.createElementNS(NS,'stop');s.setAttribute('offset',off);s.setAttribute('stop-color','#ffffff');s.setAttribute('stop-opacity',op);lg.appendChild(s);});
  defs.appendChild(lg);
  const cp=document.createElementNS(NS,'clipPath'); cp.id='stickClip'; const cpp=document.createElementNS(NS,'path'); cpp.setAttribute('d',rbox(CX-385,1500,770,96,24)); cp.appendChild(cpp); defs.appendChild(cp);
  const gg=document.createElementNS(NS,'g'); gg.setAttribute('clip-path','url(#stickClip)');
  const sw=document.createElementNS(NS,'rect'); sw.setAttribute('x',0);sw.setAttribute('y',1440);sw.setAttribute('width',120);sw.setAttribute('height',220);
  sw.setAttribute('fill','url(#sweepG)'); sw.id='sweep'; gg.appendChild(sw);
  document.getElementById('cam').appendChild(gg);
  // camera + sweep driver (wraps the library seek; installed here because lib_tail loads after this file)
  const _seek=window.seek;
  window.seek=function(t){
    _seek(t);
    const z=1+0.05*(1-Math.cos(2*Math.PI*t/D))/2; // 0 -> +5% -> 0, seamless loop
    document.getElementById('cam').setAttribute('transform',`translate(455 900) scale(${z}) translate(-455 -900)`);
    const u=(t-2.0)/1.4; // one shine pass 2.0 -> 3.4 s
    if(u<0||u>1)sw.style.opacity=0; else {sw.style.opacity=1; sw.setAttribute('transform',`translate(${-60+u*920} 1550) skewX(-20) translate(0 -1550)`);}
  };
};
function klod(cx,y,t0,t1,out){const w=770,h=96,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,24),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,24),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,24),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Инструкция бесплатно — пиши КЛОД',cx,y+61,37,t0,t1,{out,font:'cap',bold:0});}
