/* ======================= EP18 CHEAT-SHEET (part 2): 8 more real-world projects =======================
   Lesson 01.12: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['ESP32 iPhone Agent','жмёт кнопки','на твоём iPhone','onehumanbeing/esp32-iphone-agent','iphone'],
 ['Unitree Go2 MCP','командует','робопсом','lpigeon/unitree-go2-mcp-server','dog'],
 ['Stack-chan MCP','даёт Claude','тело робота','migratorywhale/stackchan-mcp','stackchan'],
 ['ROS MCP Server','управляет','роботами ROS','robotmcp/ros-mcp-server','arm'],
 ['PlatformIO MCP','прошивает','Arduino и ESP32','jl-codes/platformio-mcp','board'],
 ['rigol-mcp','меряет сигнал','осциллографом','erebusnz/rigol-mcp','scope'],
 ['wld','зажигает','LED-ленту WLED','timrogers/wld','led'],
 ['Desk Hub','экран лимитов','Claude на столе','zacharyinserra/deskhub','desk'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});

/* ---------- icons (centre cx,cy; ~110×110) ---------- */
function icIphone(cx,cy,a,b,o){
  cx=cx-10; const x=cx-30,y=cy-52;
  F(rbox(x,y,60,104,12),a,b,'#2b2b2b',o);
  F(rbox(x+6,y+12,48,78,5),a,b,'#7fb8f0',o);
  F(`M${x+12} ${y+24} h 14 v 14 h -14 z M${x+32} ${y+24} h 14 v 14 h -14 z M${x+12} ${y+46} h 14 v 14 h -14 z M${x+32} ${y+46} h 14 v 14 h -14 z`,a,b,'#ffffff',o,0.85);
  P(rbox(x,y,60,104,12),a,b,st(4),o);
  // little ESP32 board with a cable
  F(rbox(cx+8,cy+26,40,28,4),a,b,'#2f9e6a',o); F(`M${cx+20} ${cy+33} h 16 v 14 h -16 z`,a,b,'#1d1d1d',o);
  P(rbox(cx+8,cy+26,40,28,4),a,b,st(3),o);
}
function icDog(cx,cy,a,b,o){
  const y=cy+6; cx=cx-8;
  P(`M${cx-30} ${y+8} L ${cx-37} ${y+28} L ${cx-31} ${y+46} M${cx-15} ${y+8} L ${cx-21} ${y+28} L ${cx-14} ${y+46} M${cx+16} ${y+8} L ${cx+23} ${y+28} L ${cx+16} ${y+46} M${cx+30} ${y+8} L ${cx+37} ${y+28} L ${cx+31} ${y+46}`,a,b,{strokeWidth:7,stroke:'#3a3f4b',roughness:0.5},o);
  F(rbox(cx-42,y-18,82,32,11),a,b,'#d9dee6',o); F(`M${cx-34} ${y-6} h 66 v 7 h -66 z`,a,b,'#3a3f4b',o);
  P(rbox(cx-42,y-18,82,32,11),a,b,st(4),o);
  F(rbox(cx+30,y-32,28,24,7),a,b,'#3a3f4b',o); P(rbox(cx+30,y-32,28,24,7),a,b,st(3),o);
  C(cx+49,y-20,7,a,b,{fill:'#4fd1ff',fillStyle:'solid',strokeWidth:2},o);
}
function icStack(cx,cy,a,b,o){
  const x=cx-42,y=cy-44;
  F(rbox(x,y,84,74,12),a,b,'#f2f2f2',o);
  F(rbox(x+8,y+8,68,52,6),a,b,'#1d1d1d',o);
  F(`M${x+24} ${y+26} a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0 M${x+48} ${y+26} a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0`,a,b,'#ffffff',o);
  P(`M${x+30} ${y+44} Q ${x+42} ${y+52} ${x+54} ${y+44}`,a,b,{stroke:'#ffffff',strokeWidth:4,roughness:0.4},o);
  P(rbox(x,y,84,74,12),a,b,st(4),o);
  // feet / servo base
  F(rbox(x+14,y+76,56,20,6),a,b,'#f5a35b',o); P(rbox(x+14,y+76,56,20,6),a,b,st(3),o);
  F(`M${x-6} ${y+18} a 8 8 0 1 0 1 0 z M${x+90} ${y+18} a 8 8 0 1 0 1 0 z`,a,b,'#e0483e',o,0.9);
}
function icArm(cx,cy,a,b,o){
  const bx=cx-20,by=cy+44;
  F(rbox(bx-26,by-12,52,16,5),a,b,'#3a3f4b',o); P(rbox(bx-26,by-12,52,16,5),a,b,st(3),o);
  P(`M${bx} ${by-12} L ${bx+4} ${cy-6} L ${cx+26} ${cy-30}`,a,b,{strokeWidth:15,stroke:'#f08a3c',roughness:0.4},o);
  P(`M${bx} ${by-12} L ${bx+4} ${cy-6} L ${cx+26} ${cy-30}`,a,b,{strokeWidth:3,stroke:INK,roughness:0.4},o);
  C(bx+4,cy-6,16,a,b,{fill:'#3a3f4b',fillStyle:'solid',strokeWidth:2},o);
  C(bx,by-12,16,a,b,{fill:'#3a3f4b',fillStyle:'solid',strokeWidth:2},o);
  P(`M${cx+26} ${cy-30} L ${cx+38} ${cy-42} M${cx+26} ${cy-30} L ${cx+40} ${cy-20}`,a,b,{strokeWidth:6,stroke:'#3a3f4b',roughness:0.4},o);
}
function icBoard(cx,cy,a,b,o){
  const x=cx-46,y=cy-34;
  F(rbox(x,y,92,68,6),a,b,'#2f7dd1',o);
  F(`M${x+30} ${y+18} h 34 v 30 h -34 z`,a,b,'#1d1d1d',o);
  F(`M${x-8} ${y+22} h 16 v 22 h -16 z`,a,b,'#c9ced6',o);
  for(let i=0;i<8;i++)F(`M${x+10+i*10} ${y+4} h 5 v 7 h -5 z M${x+10+i*10} ${y+57} h 5 v 7 h -5 z`,a,b,'#f5c542',o);
  P(rbox(x,y,92,68,6),a,b,st(4),o);
  C(x+80,y+30,8,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
}
function icScope(cx,cy,a,b,o){
  const x=cx-50,y=cy-38;
  F(rbox(x,y,100,76,8),a,b,'#c9ced6',o);
  F(`M${x+8} ${y+10} h 60 v 46 h -60 z`,a,b,'#16202c',o);
  P(`M${x+10} ${y+33} q 7 -18 14 0 t 14 0 t 14 0 t 14 0`,a,b,{stroke:'#ffd23f',strokeWidth:3.5,roughness:0.3},o);
  P(rbox(x,y,100,76,8),a,b,st(4),o);
  C(x+84,y+22,13,a,b,{fill:'#3a3f4b',fillStyle:'solid',strokeWidth:2},o);
  C(x+84,y+46,13,a,b,{fill:'#3a3f4b',fillStyle:'solid',strokeWidth:2},o);
  P(`M${x+10} ${y+76} v 8 M${x+90} ${y+76} v 8`,a,b,st(4),o);
}
function icLed(cx,cy,a,b,o){
  const d=`M${cx-48} ${cy+26} C ${cx-28} ${cy-46}, ${cx+8} ${cy+56}, ${cx+44} ${cy-26}`;
  P(d,a,b,{strokeWidth:16,stroke:'#e8e8e8',roughness:0.3},o);
  P(d,a,b,{strokeWidth:2.5,stroke:INK,roughness:0.3},o);
  const cols=['#e0483e','#f08a3c','#f5c542','#3aa76d','#2f7dd1','#9b6bd6'];
  const tmp=document.createElementNS(NS,'path'); tmp.setAttribute('d',d); const L_=tmp.getTotalLength();
  for(let i=0;i<6;i++){const p=tmp.getPointAtLength(L_*(0.08+i*0.168));
    F(`M${p.x-9} ${p.y} a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0`,a,b,cols[i],o,0.25);
    F(`M${p.x-5} ${p.y} a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`,a,b,cols[i],o);}
}
function icDesk(cx,cy,a,b,o){
  const x=cx-48,y=cy-40;
  F(rbox(x,y,96,64,8),a,b,'#2b2b2b',o);
  F(`M${x+7} ${y+7} h 82 v 50 h -82 z`,a,b,'#f6f1e7',o);
  F(`M${x+14} ${y+16} h 56 v 10 h -56 z`,a,b,'#d97757',o);
  F(`M${x+14} ${y+16} h 68 v 10 h -68 z`,a,b,'#e8ddd0',o,0.6);
  F(`M${x+14} ${y+16} h 50 v 10 h -50 z`,a,b,'#d97757',o);
  F(`M${x+14} ${y+36} h 30 v 10 h -30 z`,a,b,'#3aa76d',o);
  P(rbox(x,y,96,64,8),a,b,st(4),o);
  P(`M${cx} ${y+64} L ${cx} ${y+80} M${cx-24} ${y+82} L ${cx+24} ${y+82}`,a,b,{strokeWidth:6,roughness:0.4},o);
}
const ICONS={iphone:icIphone,dog:icDog,stackchan:icStack,arm:icArm,board:icBoard,scope:icScope,led:icLed,desk:icDesk};

const PATHS=[],BEN=[],NAMES=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  T('Подключи Claude',CX,165,88,a,b,{out:o,color:RED});
  T('к реальным вещам',CX,255,88,a,b,{out:o,color:RED});
  T('Часть 2: ещё 8 — от робопса до iPhone',CX,322,44,a,b,{out:o,color:BLUE});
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
  for(const g of [...NAMES,...BEN,...PATHS]){const tx=g.querySelector('text'); if(!tx.dataset.fs)tx.dataset.fs=tx.getAttribute('font-size'); tx.setAttribute('font-size',tx.dataset.fs);}
  for(const g of NAMES){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>290)tx.setAttribute('font-size',Math.floor(34*290/w));}
  for(const g of BEN){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>250)tx.setAttribute('font-size',Math.max(36,Math.floor(42*250/w)));}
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

