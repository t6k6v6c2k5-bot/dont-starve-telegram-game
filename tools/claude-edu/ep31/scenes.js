/* ======================= EP31 CHEAT-SHEET: electronics bench — 8 open-source projects where Claude helps at the workbench =======================
   Same technique as ep29/ep24: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep over the KLOD sticker. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['Embedded Harness','прошивает ESP32','и сам тестирует','SensorsIot/Embedded-AI-Harness','esp'],
 ['embeddedskills','собирает и шьёт','прошивку STM32','zhinkgit/embeddedskills','chip'],
 ['Debugger MCP','ищет, почему','плата зависла','Adancurusul/embedded-debugger-mcp','bug'],
 ['ChannelTerm','общий UART-','терминал с Claude','akira-init1/ChannelTerm','serial'],
 ['LabWired','симулятор платы','без железа','w1ne/labwired-core','sim'],
 ['circuit-synth','схема кодом','→ проект KiCad','circuit-synth/circuit-synth','schem'],
 ['kicad-happy','проверит плату','до заказа','aklofas/kicad-happy','pcb'],
 ['OrcaSlicer MCP','настроит печать','под задачу','MaxEllis/orcaslicer-mcp','print'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});
const DARK='#3a3f4b';
const circ=(x,y,r)=>`M${x-r} ${y} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`;

/* ---------- icons (centre cx,cy; ~110x110) ---------- */
const PCBG='#2f8f5b', CU='#e8b04a';
function icEsp(cx,cy,a,b,o){ // ESP32 dev board (antenna, shield, pins) + green check
  cx=cx-14; const x=cx-40,y=cy-58;
  F(rbox(x,y,80,116,6),a,b,'#1d2430',o);
  P(`M${x+10} ${y+8} h 14 v 12 h 12 v -12 h 12 v 12 h 12 v -12 h 10`,a,b,{stroke:CU,strokeWidth:3.5,roughness:0.3},o);
  F(rbox(x+12,y+30,56,44,4),a,b,'#c9ced6',o); P(rbox(x+12,y+30,56,44,4),a,b,st(3),o);
  T('ESP32',cx,y+58,17,a,b,{out:o,font:'cap',bold:0,color:'#3a3f4b'});
  for(let i=0;i<6;i++){F(`M${x-7} ${y+34+i*12} h 8 v 6 h -8 z M${x+79} ${y+34+i*12} h 8 v 6 h -8 z`,a,b,'#b9c4d2',o);}
  F(rbox(x+28,y+98,24,12,3),a,b,'#9aa3b2',o);
  P(rbox(x,y,80,116,6),a,b,st(4),o);
  const sx=cx+34, sy=cy+46;
  F(circ(sx,sy,17),a,b,'#4fd18b',o); C(sx,sy,34,a,b,st(3),o);
  P(`M${sx-9} ${sy} l 6 7 l 12 -14`,a,b,{strokeWidth:4.5,stroke:'#ffffff',roughness:0.2},o);
}
function icChip(cx,cy,a,b,o){ // QFP chip + download arrow (flash)
  cx=cx-12; const x=cx-38,y=cy-30;
  for(let i=0;i<5;i++){const d=8+i*14;
    F(`M${x+d} ${y-12} h 6 v 12 h -6 z M${x+d} ${y+76} h 6 v 12 h -6 z M${x-12} ${y+d} h 12 v 6 h -12 z M${x+76} ${y+d} h 12 v 6 h -12 z`,a,b,'#b9c4d2',o);}
  F(rbox(x,y,76,76,6),a,b,'#2b2f38',o); P(rbox(x,y,76,76,6),a,b,st(4),o);
  F(circ(x+14,y+14,4),a,b,'#7a8699',o);
  T('STM32',cx,y+46,17,a,b,{out:o,font:'cap',bold:0,color:'#ffffff'});
  const ax=cx+42, ay=cy-74;
  F(`M${ax-6} ${ay} h 12 v 16 h 8 l -14 16 l -14 -16 h 8 z`,a,b,BLUE,o);
  P(`M${ax-6} ${ay} h 12 v 16 h 8 l -14 16 l -14 -16 h 8 z`,a,b,st(3),o);
}
function icBug(cx,cy,a,b,o){ // bug under a magnifier
  cx=cx-14;
  const bx=cx-8, by=cy-6;
  F(`M${bx-16} ${by} a 16 22 0 1 0 32 0 a 16 22 0 1 0 -32 0`,a,b,RED,o);
  F(circ(bx,by-26,10),a,b,INK,o);
  P(`M${bx} ${by-20} v 42 M${bx-16} ${by-8} l -14 -8 M${bx-16} ${by+4} h -16 M${bx-14} ${by+16} l -12 10 M${bx+16} ${by-8} l 14 -8 M${bx+16} ${by+4} h 16 M${bx+14} ${by+16} l 12 10 M${bx-5} ${by-34} l -6 -10 M${bx+5} ${by-34} l 6 -10`,a,b,{strokeWidth:3.5,roughness:0.4},o);
  C(bx,by,64,a,b,{stroke:'#3a3f4b',strokeWidth:6,roughness:0.4},o);
  P(`M${bx+24} ${by+24} L ${bx+50} ${by+50}`,a,b,{stroke:'#7a5230',strokeWidth:11,roughness:0.2},o);
}
function icSerial(cx,cy,a,b,o){ // terminal window with text lines + USB cable
  cx=cx-12; const x=cx-50,y=cy-48;
  F(rbox(x,y,100,78,8),a,b,'#1d2430',o);
  F(`M${x} ${y+8} q 0 -8 8 -8 h 84 q 8 0 8 8 v 6 h -100 z`,a,b,'#3a3f4b',o);
  T('>_',x+18,y+38,24,a,b,{out:o,font:'cap',bold:0,color:'#4fd18b'});
  F(`M${x+38} ${y+28} h 46 v 6 h -46 z`,a,b,'#4fd18b',o); F(`M${x+12} ${y+46} h 56 v 6 h -56 z`,a,b,'#7cc4ef',o); F(`M${x+12} ${y+60} h 34 v 6 h -34 z`,a,b,'#ffd23f',o);
  P(rbox(x,y,100,78,8),a,b,st(4),o);
  P(`M${cx-10} ${y+78} q 0 22 26 22`,a,b,{strokeWidth:5,roughness:0.4},o);
  F(rbox(cx+16,y+92,26,16,3),a,b,'#9aa3b2',o); P(rbox(cx+16,y+92,26,16,3),a,b,st(3),o);
}
function icSim(cx,cy,a,b,o){ // browser window with a virtual board + play
  cx=cx-10; const x=cx-54,y=cy-48;
  F(rbox(x,y,108,86,8),a,b,'#ffffff',o);
  F(`M${x} ${y+8} q 0 -8 8 -8 h 92 q 8 0 8 8 v 8 h -108 z`,a,b,'#d6dbe3',o);
  F(circ(x+10,y+8,3)+circ(x+20,y+8,3)+circ(x+30,y+8,3),a,b,RED,o);
  F(rbox(x+12,y+26,52,46,4),a,b,PCBG,o);
  P(`M${x+18} ${y+36} h 18 v 14 h 20 M${x+18} ${y+62} h 34`,a,b,{stroke:CU,strokeWidth:3,roughness:0.3},o);
  F(circ(x+52,y+38,5),a,b,'#ffd23f',o);
  F(`M${x+74} ${y+34} l 22 15 l -22 15 z`,a,b,BLUE,o); P(`M${x+74} ${y+34} l 22 15 l -22 15 z`,a,b,st(3),o);
  P(rbox(x,y,108,86,8),a,b,st(4),o);
}
function icSchem(cx,cy,a,b,o){ // code brackets -> resistor + capacitor schematic
  cx=cx-10;
  F(rbox(cx-46,cy-62,92,46,8),a,b,'#efe6ff',o); P(rbox(cx-46,cy-62,92,46,8),a,b,st(3.5),o);
  T('</>',cx,cy-26,34,a,b,{out:o,font:'cap',bold:0,color:'#9b6bd6'});
  P(`M${cx-4} ${cy-12} v 16 M${cx-10} ${cy-2} l 6 8 l 6 -8`,a,b,{strokeWidth:4,roughness:0.3},o);
  P(`M${cx-44} ${cy+30} h 10 l 5 -12 l 8 24 l 8 -24 l 8 24 l 8 -24 l 5 12 h 10 M${cx+8} ${cy+16} v 28 M${cx+18} ${cy+16} v 28 M${cx+18} ${cy+30} h 14`,a,b,{strokeWidth:4.5,roughness:0.3},o);
  F(circ(cx-44,cy+30,5)+circ(cx+32,cy+30,5),a,b,INK,o);
}
function icPcb(cx,cy,a,b,o){ // green PCB with traces + magnifier with check
  cx=cx-14; const x=cx-50,y=cy-46;
  F(rbox(x,y,96,80,8),a,b,PCBG,o);
  P(`M${x+10} ${y+16} h 30 l 12 12 h 34 M${x+10} ${y+40} h 20 l 10 10 h 46 M${x+10} ${y+64} h 70`,a,b,{stroke:CU,strokeWidth:3.5,roughness:0.3},o);
  F(rbox(x+52,y+8,30,22,3),a,b,'#2b2f38',o);
  F(circ(x+10,y+16,4)+circ(x+10,y+40,4)+circ(x+10,y+64,4)+circ(x+86,y+28,4),a,b,'#f4f1e8',o);
  P(rbox(x,y,96,80,8),a,b,st(4),o);
  const mx=cx+38, my=cy+24;
  F(circ(mx,my,22),a,b,'rgba(255,255,255,0.85)',o); C(mx,my,44,a,b,{strokeWidth:5,roughness:0.4},o);
  P(`M${mx-9} ${my} l 6 7 l 12 -14`,a,b,{strokeWidth:4.5,stroke:GRN,roughness:0.2},o);
  P(`M${mx+16} ${my+16} L ${mx+32} ${my+32}`,a,b,{stroke:'#7a5230',strokeWidth:9,roughness:0.2},o);
}
function icPrint(cx,cy,a,b,o){ // 3D-printer nozzle laying orange layers on a bed
  cx=cx-12;
  F(`M${cx-34} ${cy-60} h 68 v 40 h -68 z`,a,b,'#e0483e',o); P(`M${cx-34} ${cy-60} h 68 v 40 h -68 z`,a,b,st(4),o);
  F(`M${cx-12} ${cy-20} h 24 l -8 16 h -8 z`,a,b,'#c9ced6',o); P(`M${cx-12} ${cy-20} h 24 l -8 16 h -8 z`,a,b,st(3),o);
  for(let i=0;i<3;i++){const ly=cy+30-i*12, w=80-i*16;
    F(`M${cx-w/2} ${ly} h ${w} v 12 h ${-w} z`,a,b,'#f5a35b',o);
    P(`M${cx-w/2} ${ly} h ${w} v 12 h ${-w} z`,a,b,{stroke:'#b8652a',strokeWidth:2.5,roughness:0.4},o);}
  F(`M${cx-58} ${cy+42} h 116 v 10 h -116 z`,a,b,'#3a3f4b',o);
  P(`M${cx-6} ${cy-4} v 10`,a,b,{stroke:'#f08a3c',strokeWidth:4,roughness:0.2},o);
}
const ICONS={esp:icEsp,chip:icChip,bug:icBug,serial:icSerial,sim:icSim,schem:icSchem,pcb:icPcb,print:icPrint};

const PATHS=[],BEN=[],NAMES=[],HEAD=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  HEAD.push(T('Паяешь или собираешь электронику?',CX,165,90,a,b,{out:o,color:RED}));
  HEAD.push(T('Claude — напарник за рабочим столом',CX,255,72,a,b,{out:o,color:RED}));
  HEAD.push(T('8 open-source проектов: прошивка, платы, отладка, печать',CX,322,40,a,b,{out:o,color:BLUE}));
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
