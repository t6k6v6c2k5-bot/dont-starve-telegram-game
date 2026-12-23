/* ======================= EP30 CHEAT-SHEET: creators — 8 free open-source tools that turn Claude into a studio =======================
   Same technique as ep29/ep24: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep over the KLOD sticker. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['video-use','монтаж: режет','«эээ» и паузы','browser-use/video-use','cut'],
 ['HyperFrames','ролик с титрами','по описанию','heygen-com/hyperframes','play'],
 ['Animated Shorts','мультик-шортс','на минуту','mromidev/claude-animated-shorts','toon'],
 ['yovoice','озвучка и песни','на твоём ПК','leemysw/yovoice','mic'],
 ['Strudel MCP','пишет бит','и мелодию','williamzujkowski/live-coding-music-mcp','music'],
 ['Godot MCP','собирает игру','в движке Godot','Coding-Solo/godot-mcp','game'],
 ['OpenPencil','макет экрана','по описанию','ZSeven-W/openpencil','design'],
 ['Excalidraw MCP','рисует схемы','«от руки»','yctimlin/mcp_excalidraw','sketch'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});
const DARK='#3a3f4b';
const circ=(x,y,r)=>`M${x-r} ${y} a ${r} ${r} 0 1 0 ${2*r} 0 a ${r} ${r} 0 1 0 ${-2*r} 0`;

/* ---------- icons (centre cx,cy; ~110x110) ---------- */
function icCut(cx,cy,a,b,o){ // film strip + scissors
  cx=cx-8; const x=cx-50,y=cy-40;
  F(rbox(x,y,100,62,6),a,b,'#1d2430',o);
  for(let i=0;i<6;i++){F(`M${x+6+i*16} ${y+5} h 8 v 7 h -8 z M${x+6+i*16} ${y+50} h 8 v 7 h -8 z`,a,b,'#f4f1e8',o);}
  F(`M${x+8} ${y+17} h 38 v 28 h -38 z`,a,b,'#7cc4ef',o); F(`M${x+54} ${y+17} h 38 v 28 h -38 z`,a,b,'#ffb86b',o);
  P(`M${x+50} ${y-6} L ${x+50} ${y+70}`,a,b,{stroke:RED,strokeWidth:4,roughness:0.3,strokeLineDash:[7,5]},o);
  P(rbox(x,y,100,62,6),a,b,st(4),o);
  // scissors
  const sx=cx+18, sy=cy+44;
  F(circ(sx-14,sy+8,9),a,b,RED,o); F(circ(sx+14,sy+8,9),a,b,RED,o);
  C(sx-14,sy+8,18,a,b,st(3),o); C(sx+14,sy+8,18,a,b,st(3),o);
  P(`M${sx-8} ${sy+1} L ${sx+16} ${sy-26} M${sx+8} ${sy+1} L ${sx-16} ${sy-26}`,a,b,{strokeWidth:4.5,stroke:'#7a8699',roughness:0.3},o);
}
function icPlay(cx,cy,a,b,o){ // video window with play + title bars
  cx=cx-8; const x=cx-52,y=cy-46;
  F(rbox(x,y,104,80,8),a,b,'#2f5d9e',o);
  F(`M${x+10} ${y+12} h 56 v 12 h -56 z`,a,b,'#ffd23f',o); F(`M${x+10} ${y+30} h 36 v 8 h -36 z`,a,b,'#ffffff',o);
  F(`M${cx+10} ${cy-8} l 30 18 l -30 18 z`,a,b,'#ffffff',o); P(`M${cx+10} ${cy-8} l 30 18 l -30 18 z`,a,b,st(3),o);
  P(rbox(x,y,104,80,8),a,b,st(4),o);
  // timeline bar
  F(`M${x} ${y+92} h 104 v 10 h -104 z`,a,b,'#d6dbe3',o); F(`M${x} ${y+92} h 62 v 10 h -62 z`,a,b,RED,o);
  F(circ(x+62,y+97,8),a,b,'#ffffff',o); C(x+62,y+97,16,a,b,st(3),o);
}
function icToon(cx,cy,a,b,o){ // vertical phone with a cartoon character + house
  cx=cx-14; const x=cx-34,y=cy-58;
  F(rbox(x,y,68,116,12),a,b,DARK,o); F(`M${x+6} ${y+10} h 56 v 92 h -56 z`,a,b,'#bfe6ff',o);
  F(`M${x+6} ${y+80} h 56 v 22 h -56 z`,a,b,'#8fd18b',o);
  F(`M${x+38} ${y+60} h 18 v 20 h -18 z`,a,b,'#ffb86b',o); F(`M${x+35} ${y+60} l 12 -12 l 12 12 z`,a,b,RED,o);
  F(circ(x+22,y+52,11),a,b,'#ffe0b8',o); C(x+22,y+52,22,a,b,st(2.5),o);
  F(circ(x+19,y+50,1.8)+circ(x+25,y+50,1.8),a,b,INK,o);
  P(`M${x+18} ${y+56} q 4 4 8 0 M${x+22} ${y+63} v 14 M${x+22} ${y+77} l -6 9 M${x+22} ${y+77} l 6 9 M${x+14} ${y+68} h 16`,a,b,{strokeWidth:2.5,roughness:0.3},o);
  P(rbox(x,y,68,116,12),a,b,st(4),o);
  // little film clap / star
  const sx=cx+50, sy=cy-36;
  F(`M${sx} ${sy-14} l 4 9 l 10 1 l -7 7 l 2 10 l -9 -5 l -9 5 l 2 -10 l -7 -7 l 10 -1 z`,a,b,'#ffd23f',o);
  P(`M${sx} ${sy-14} l 4 9 l 10 1 l -7 7 l 2 10 l -9 -5 l -9 5 l 2 -10 l -7 -7 l 10 -1 z`,a,b,st(2.5),o);
}
function icMic(cx,cy,a,b,o){ // studio microphone with sound waves
  cx=cx-16;
  F(rbox(cx-18,cy-56,36,62,18),a,b,'#c9ced6',o);
  P(`M${cx-18} ${cy-38} h 36 M${cx-18} ${cy-26} h 36 M${cx-18} ${cy-14} h 36`,a,b,{strokeWidth:2.5,stroke:'#7a8699',roughness:0.2},o);
  P(rbox(cx-18,cy-56,36,62,18),a,b,st(4),o);
  P(`M${cx-28} ${cy-14} q 0 34 28 34 q 28 0 28 -34 M${cx} ${cy+20} v 22 M${cx-20} ${cy+44} h 40`,a,b,st(4),o);
  P(`M${cx+40} ${cy-38} q 12 14 0 28 M${cx+52} ${cy-48} q 22 24 0 48`,a,b,{stroke:'#9b6bd6',strokeWidth:4,roughness:0.4},o);
  P(`M${cx-40} ${cy-38} q -12 14 0 28`,a,b,{stroke:'#9b6bd6',strokeWidth:4,roughness:0.4},o);
}
function icMusic(cx,cy,a,b,o){ // two notes + waveform
  cx=cx-10;
  const n=`M${cx-26} ${cy-36} L ${cx+30} ${cy-50} L ${cx+30} ${cy+2} M${cx-26} ${cy-36} L ${cx-26} ${cy+14}`;
  F(`M${cx-40} ${cy+14} a 14 10 -20 1 0 28 0 a 14 10 -20 1 0 -28 0 M${cx+16} ${cy+2} a 14 10 -20 1 0 28 0 a 14 10 -20 1 0 -28 0`,a,b,INK,o);
  P(n,a,b,{strokeWidth:5,roughness:0.3},o);
  F(`M${cx-26} ${cy-36} L ${cx+30} ${cy-50} L ${cx+30} ${cy-38} L ${cx-26} ${cy-24} z`,a,b,INK,o);
  P(`M${cx-50} ${cy+46} l 10 -10 l 8 18 l 10 -26 l 10 30 l 10 -22 l 10 14 l 10 -8 l 10 8 l 10 -4`,a,b,{stroke:'#9b6bd6',strokeWidth:4,roughness:0.3},o);
}
function icGame(cx,cy,a,b,o){ // gamepad
  cx=cx-8;
  const d=`M${cx-50} ${cy-10} q 0 -24 26 -24 h 48 q 26 0 26 24 l 8 34 q 4 22 -14 24 q -12 2 -22 -16 h -44 q -10 18 -22 16 q -18 -2 -14 -24 z`;
  F(d,a,b,'#478cbf',o); P(d,a,b,st(4),o);
  F(`M${cx-34} ${cy-4} h 24 v 8 h -24 z M${cx-26} ${cy-12} h 8 v 24 h -8 z`,a,b,'#ffffff',o);
  F(circ(cx+22,cy-6,6),a,b,'#ffd23f',o); F(circ(cx+36,cy+6,6),a,b,RED,o); F(circ(cx+22,cy+18,6),a,b,'#4fd18b',o); F(circ(cx+8,cy+6,6),a,b,'#ffffff',o);
  // pixel heart above
  F(`M${cx-6} ${cy-56} h 8 v 6 h 6 v -6 h 8 v 6 h 6 v 10 h -6 v 6 h -6 v 6 h -8 v -6 h -6 v -6 h -6 v -10 h 6 z`,a,b,RED,o);
}
function icDesign(cx,cy,a,b,o){ // screen mockup + pencil
  cx=cx-14; const x=cx-46,y=cy-50;
  F(rbox(x,y,92,96,8),a,b,'#ffffff',o);
  F(`M${x+8} ${y+10} h 76 v 26 h -76 z`,a,b,'#ffd6e7',o);
  F(`M${x+8} ${y+44} h 34 v 22 h -34 z`,a,b,'#bfe6ff',o); F(`M${x+50} ${y+44} h 34 v 22 h -34 z`,a,b,'#c8f0d0',o);
  F(`M${x+24} ${y+74} h 44 v 12 h -44 z`,a,b,'#9b6bd6',o);
  P(rbox(x,y,92,96,8),a,b,st(4),o);
  // pencil
  const px=cx+48, py=cy+28;
  const pen=`M${px-6} ${py-70} l 14 4 l -16 62 l -14 -4 z`;
  F(pen,a,b,'#ffd23f',o); P(pen,a,b,st(3),o);
  F(`M${px-16} ${py-4} l 14 4 l -10 12 z`,a,b,'#f4d1a6',o); F(`M${px-14} ${py+8} l 4 1 l -4 4 z`,a,b,INK,o);
  F(`M${px-6} ${py-70} l 14 4 l 3 -10 l -14 -4 z`,a,b,'#f08a8a',o);
}
function icSketch(cx,cy,a,b,o){ // hand-drawn boxes + arrows
  cx=cx-10;
  R(cx-54,cy-52,46,32,a,b,{fill:'#fff3b0',fillStyle:'solid',strokeWidth:3.5,roughness:1.6},o);
  R(cx+12,cy-52,46,32,a,b,{fill:'#c8f0d0',fillStyle:'solid',strokeWidth:3.5,roughness:1.6},o);
  E(cx+2,cy+34,70,38,a,b,{fill:'#d9ecff',fillStyle:'solid',strokeWidth:3.5,roughness:1.6},o);
  P(`M${cx-8} ${cy-36} L ${cx+10} ${cy-36} M${cx+2} ${cy-42} L ${cx+10} ${cy-36} L ${cx+2} ${cy-30}`,a,b,{strokeWidth:3.5,roughness:1.2},o);
  P(`M${cx-30} ${cy-20} Q ${cx-30} ${cy+20} ${cx-34} ${cy+28} M${cx-40} ${cy+20} L ${cx-34} ${cy+28} L ${cx-26} ${cy+22}`,a,b,{strokeWidth:3.5,roughness:1.2},o);
  P(`M${cx+36} ${cy-20} Q ${cx+40} ${cy+6} ${cx+30} ${cy+18}`,a,b,{strokeWidth:3.5,roughness:1.2,stroke:BLUE},o);
}
const ICONS={cut:icCut,play:icPlay,toon:icToon,mic:icMic,music:icMusic,game:icGame,design:icDesign,sketch:icSketch};

const PATHS=[],BEN=[],NAMES=[],HEAD=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  HEAD.push(T('Делаешь контент?',CX,165,90,a,b,{out:o,color:RED}));
  HEAD.push(T('Claude станет твоей студией',CX,255,72,a,b,{out:o,color:RED}));
  HEAD.push(T('8 бесплатных инструментов: видео, голос, музыка, игры',CX,322,40,a,b,{out:o,color:BLUE}));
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
