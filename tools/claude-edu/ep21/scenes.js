/* ======================= EP21 CHEAT-SHEET (part 3): home & workshop =======================
   Lesson 01.12: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['ZigZag','рисует вышивку','и шьёт машинкой','simpsoka/zigzag','hoop'],
 ['Tapo MCP','включает розетки','и считает кВт·ч','mihai-dinculescu/tapo','plug'],
 ['TRMNL','рисует экраны','для e-ink TRMNL','usetrmnl/trmnl-agent-skills','eink'],
 ['victron-tcp','видит солнце,','батареи и сеть','lubosstrejcek/victron-tcp','solar'],
 ['zigbee2mqtt-mcp','находит слабые','Zigbee-датчики','alexpfau/zigbee2mqtt-mcp','zigbee'],
 ['BLE MCP Server','общается с','BLE-датчиками','es617/ble-mcp-server','ble'],
 ['sigrok MCP','читает сигналы','I2C, SPI, UART','KenosInc/sigrok-mcp-server','logic'],
 ['mcp-printer','печатает файлы','на твоём принтере','steveclarke/mcp-printer','printer'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});

/* ---------- icons (centre cx,cy; ~110×110) ---------- */
function icHoop(cx,cy,a,b,o){ // embroidery hoop with a stitched heart
  cx=cx-6;
  F(`M${cx-50} ${cy} a 50 50 0 1 0 100 0 a 50 50 0 1 0 -100 0`,a,b,'#c98b4f',o);
  F(`M${cx-40} ${cy} a 40 40 0 1 0 80 0 a 40 40 0 1 0 -80 0`,a,b,'#fbf6ea',o);
  C(cx,cy,100,a,b,st(4),o); C(cx,cy,80,a,b,{strokeWidth:2.5,roughness:0.5},o);
  F(rbox(cx-9,cy-60,18,12,3),a,b,'#8a5a2b',o);
  const h=`M${cx} ${cy+22} C ${cx-34} ${cy}, ${cx-24} ${cy-26}, ${cx} ${cy-10} C ${cx+24} ${cy-26}, ${cx+34} ${cy}, ${cx} ${cy+22} Z`;
  F(h,a,b,'#e0483e',o,0.9);
  P(h,a,b,{stroke:'#ffffff',strokeWidth:2.5,roughness:0.3,strokeLineDash:[5,4]},o);
  P(`M${cx+30} ${cy+30} L ${cx+52} ${cy+54}`,a,b,{strokeWidth:3,stroke:'#6b6b6b',roughness:0.3},o);
}
function icPlug(cx,cy,a,b,o){ // smart plug + kWh bubble
  cx=cx-14;
  F(rbox(cx-34,cy-36,68,80,16),a,b,'#ffffff',o); P(rbox(cx-34,cy-36,68,80,16),a,b,st(4),o);
  F(`M${cx-18} ${cy+4} a 18 18 0 1 0 36 0 a 18 18 0 1 0 -36 0`,a,b,'#e8ecf2',o);
  F(`M${cx-9} ${cy-1} h 5 v 10 h -5 z M${cx+4} ${cy-1} h 5 v 10 h -5 z`,a,b,INK,o);
  C(cx,cy-24,10,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
  F(rbox(cx+22,cy-58,44,26,8),a,b,'#ffd23f',o); P(rbox(cx+22,cy-58,44,26,8),a,b,st(2.5),o);
  P(`M${cx+48} ${cy-54} l -9 10 h 8 l -8 10`,a,b,{strokeWidth:3,roughness:0.2},o);
}
function icEink(cx,cy,a,b,o){ // e-ink display on a stand
  const x=cx-52,y=cy-40;
  F(rbox(x,y,104,72,8),a,b,'#efefe9',o);
  F(`M${x+8} ${y+8} h 88 v 56 h -88 z`,a,b,'#d9d9d2',o);
  F(`M${x+14} ${y+14} h 40 v 7 h -40 z M${x+14} ${y+26} h 28 v 5 h -28 z`,a,b,'#3a3a3a',o);
  F(`M${x+16} ${y+56} v -10 h 8 v 10 z M${x+30} ${y+56} v -18 h 8 v 18 z M${x+44} ${y+56} v -14 h 8 v 14 z M${x+58} ${y+56} v -24 h 8 v 24 z`,a,b,'#555555',o);
  F(`M${x+74} ${y+24} a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0`,a,b,'#555555',o);
  P(rbox(x,y,104,72,8),a,b,st(4),o);
  P(`M${cx-18} ${y+72} L ${cx-26} ${y+88} M${cx+18} ${y+72} L ${cx+26} ${y+88}`,a,b,{strokeWidth:5,roughness:0.4},o);
}
function icSolar(cx,cy,a,b,o){ // sun + panel + battery
  const k=cx-8;
  F(`M${k-33} ${cy-36} a 13 13 0 1 0 26 0 a 13 13 0 1 0 -26 0`,a,b,'#ffd23f',o);
  P(`M${k-20} ${cy-60} v 7 M${k-44} ${cy-36} h 7 M${k-3} ${cy-36} h 7 M${k-37} ${cy-53} l 5 5 M${k-3} ${cy-53} l -5 5`,a,b,{stroke:'#f0a020',strokeWidth:3.5,roughness:0.3},o);
  const pnl=`M${k-44} ${cy+44} L ${k-24} ${cy-2} L ${k+38} ${cy-2} L ${k+22} ${cy+44} Z`;
  F(pnl,a,b,'#2f5fa8',o);
  P(`M${k-34} ${cy+21} L ${k+30} ${cy+21} M${k-3} ${cy-2} L ${k-12} ${cy+44} M${k+18} ${cy-2} L ${k+6} ${cy+44}`,a,b,{stroke:'#9cc7f0',strokeWidth:2.5,roughness:0.3},o);
  P(pnl,a,b,st(4),o);
  F(rbox(k+30,cy+10,22,36,5),a,b,'#3aa76d',o); F(`M${k+36} ${cy+5} h 10 v 6 h -10 z`,a,b,INK,o);
  F(`M${k+34} ${cy+16} h 14 v 26 h -14 z`,a,b,'#8be0a8',o,0.7);
  P(rbox(k+30,cy+10,22,36,5),a,b,st(3),o);
}
function icZigbee(cx,cy,a,b,o){ // mesh of sensors, one weak (red)
  cx=cx+2;
  const N=[[cx-36,cy-30],[cx+34,cy-36],[cx-40,cy+34],[cx+30,cy+30],[cx,cy]];
  P(`M${N[4][0]} ${N[4][1]} L ${N[0][0]} ${N[0][1]} M${N[4][0]} ${N[4][1]} L ${N[1][0]} ${N[1][1]} M${N[4][0]} ${N[4][1]} L ${N[3][0]} ${N[3][1]} M${N[0][0]} ${N[0][1]} L ${N[1][0]} ${N[1][1]}`,a,b,{strokeWidth:3,stroke:'#7a8699',roughness:0.4},o);
  P(`M${N[4][0]} ${N[4][1]} L ${N[2][0]} ${N[2][1]}`,a,b,{strokeWidth:3,stroke:'#e0483e',roughness:0.4,strokeLineDash:[6,6]},o);
  F(rbox(cx-16,cy-16,32,32,8),a,b,'#2f7dd1',o); P(rbox(cx-16,cy-16,32,32,8),a,b,st(3),o);
  P(`M${cx-7} ${cy-6} h 14 l -14 12 h 14`,a,b,{stroke:'#ffffff',strokeWidth:3,roughness:0.2},o);
  [[0,'#ffffff'],[1,'#ffffff'],[3,'#ffffff'],[2,'#ffd9d6']].forEach(([i,c])=>{const [x,y]=N[i];
    F(rbox(x-12,y-12,24,24,6),a,b,c,o); P(rbox(x-12,y-12,24,24,6),a,b,st(3),o);});
  F(`M${N[2][0]-4} ${N[2][1]-6} h 8 v 8 h -8 z`,a,b,'#e0483e',o);
}
function icBle(cx,cy,a,b,o){ // bluetooth rune + waves + sensor
  cx=cx-12;
  F(`M${cx-30} ${cy} a 30 30 0 1 0 60 0 a 30 30 0 1 0 -60 0`,a,b,'#2f7dd1',o);
  C(cx,cy,60,a,b,st(3.5),o);
  P(`M${cx-12} ${cy-10} L ${cx+12} ${cy+12} L ${cx} ${cy+24} L ${cx} ${cy-24} L ${cx+12} ${cy-12} L ${cx-12} ${cy+10}`,a,b,{stroke:'#ffffff',strokeWidth:4.5,roughness:0.2},o);
  P(`M${cx+40} ${cy-20} q 12 20 0 40 M${cx+52} ${cy-32} q 22 32 0 64`,a,b,{stroke:'#2f7dd1',strokeWidth:4,roughness:0.3},o);
}
function icLogic(cx,cy,a,b,o){ // logic analyzer box + square wave + probe wires
  cx=cx-8; const x=cx-46,y=cy-6;
  F(rbox(x,y,70,46,8),a,b,'#3a3f4b',o); P(rbox(x,y,70,46,8),a,b,st(4),o);
  C(x+56,y+12,8,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
  const cols=['#e0483e','#f5c542','#3aa76d','#2f7dd1'];
  cols.forEach((c,i)=>P(`M${x+10+i*12} ${y+46} q 2 10 ${-4+i*3} 16`,a,b,{stroke:c,strokeWidth:4,roughness:0.3},o));
  F(rbox(cx-40,cy-56,96,40,6),a,b,'#16202c',o);
  P(`M${cx-32} ${cy-26} h 10 v -20 h 14 v 20 h 10 v -20 h 8 v 20 h 14 v -20 h 10 v 20 h 10`,a,b,{stroke:'#4fd18b',strokeWidth:3.5,roughness:0.2},o);
  P(rbox(cx-40,cy-56,96,40,6),a,b,st(3),o);
}
function icPrinter(cx,cy,a,b,o){ // office printer with a page
  cx=cx-10; const x=cx-48,y=cy-14;
  F(`M${cx-28} ${y-40} h 56 v 44 h -56 z`,a,b,'#ffffff',o); P(`M${cx-28} ${y-40} h 56 v 44 h -56 z`,a,b,st(3),o);
  P(`M${cx-18} ${y-28} h 36 M${cx-18} ${y-18} h 28`,a,b,{strokeWidth:3,stroke:'#7a8699',roughness:0.3},o);
  F(rbox(x,y,96,50,10),a,b,'#c9ced6',o); P(rbox(x,y,96,50,10),a,b,st(4),o);
  F(`M${x+12} ${y+32} h 72 v 8 h -72 z`,a,b,'#3a3f4b',o);
  C(x+82,y+14,9,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
  F(`M${cx-26} ${y+40} h 52 v 26 h -52 z`,a,b,'#ffffff',o); P(`M${cx-26} ${y+40} h 52 v 26 h -52 z`,a,b,st(3),o);
  P(`M${cx-16} ${y+52} h 32`,a,b,{strokeWidth:3,stroke:'#2f7dd1',roughness:0.3},o);
}
const ICONS={hoop:icHoop,plug:icPlug,eink:icEink,solar:icSolar,zigbee:icZigbee,ble:icBle,logic:icLogic,printer:icPrinter};

const PATHS=[],BEN=[],NAMES=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  T('Подключи Claude',CX,165,88,a,b,{out:o,color:RED});
  T('к дому и мастерской',CX,255,84,a,b,{out:o,color:RED});
  T('Часть 3: вышивка, розетки, солнце и ещё 5',CX,322,44,a,b,{out:o,color:BLUE});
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

