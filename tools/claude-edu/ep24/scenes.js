/* ======================= EP24 CHEAT-SHEET: old devices, new life with Claude =======================
   Same technique as ep21/ep18: the WHOLE grid + header + sticker is fully drawn at frame 0 (no build-up).
   Motion: slow seamless camera push-in/out (max +5%) and one soft highlight sweep over the KLOD sticker. */
const CX=455, A0=-1, A1=-0.5, D=8.0;
const CARDS=[
 ['pihole-mcp','Pi режет рекламу','во всём доме','hexamatic/pihole-mcp','pi'],
 ['PhoneBox','старый Android:','пульт для Claude','ersinkoc/phonebox','phone'],
 ['jellyfin-mcp','ноутбук → кино,','Claude подберёт','jaredtrent/jellyfin-mcp','film'],
 ['immich-photo-manager','своё фото-облако,','Claude найдёт фото','drolosoft/immich-photo-manager','photo'],
 ['DinkyDash','планшет → общий','календарь семьи','caspii/dinkydash','tablet'],
 ['ProxmoxMCP-Plus','старый ПК →','домашний сервер','im-xiangda-li/ProxmoxMCP-Plus','server'],
 ['PaperlessMCP','бумаги в архив,','Claude найдёт чек','barryw/PaperlessMCP','docs'],
 ['openzim-mcp','Википедия','на старом диске','cameronrye/openzim-mcp','wiki'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
const st=(w=4)=>({strokeWidth:w,roughness:0.7});

/* ---------- icons (centre cx,cy; ~110×110) ---------- */
function icPi(cx,cy,a,b,o){ // green Pi board + "no ads" badge
  cx=cx-10; const x=cx-46,y=cy-30;
  F(rbox(x,y,92,64,8),a,b,'#3aa76d',o); P(rbox(x,y,92,64,8),a,b,st(4),o);
  for(let i=0;i<8;i++)F(`M${x+10+i*10} ${y+6} h 5 v 5 h -5 z`,a,b,'#f5c542',o);
  F(rbox(x+14,y+24,26,22,3),a,b,'#2b2b2b',o);
  F(rbox(x+48,y+30,18,14,2),a,b,'#c9ced6',o);
  F(`M${x+86} ${y+20} h 10 v 12 h -10 z M${x+86} ${y+38} h 10 v 12 h -10 z`,a,b,'#c9ced6',o);
  const bx=cx+40, by=cy+34;
  F(`M${bx-22} ${by} a 22 22 0 1 0 44 0 a 22 22 0 1 0 -44 0`,a,b,'#ffffff',o);
  C(bx,by,44,a,b,{stroke:RED,strokeWidth:5,roughness:0.4},o);
  T('AD',bx,by+7,19,a,b,{out:o,font:'cap',bold:0,color:INK});
  P(`M${bx-15} ${by+15} L ${bx+15} ${by-15}`,a,b,{stroke:RED,strokeWidth:5,roughness:0.3},o);
}
function icPhone(cx,cy,a,b,o){ // old Android phone showing panel tiles
  cx=cx-14; const x=cx-30,y=cy-58;
  F(rbox(x,y,60,112,12),a,b,'#3a3f4b',o);
  F(`M${x+6} ${y+12} h 48 v 82 h -48 z`,a,b,'#16202c',o);
  [['#f08a3c',0,0],['#4fd18b',1,0],['#2f7dd1',0,1],['#f5c542',1,1],['#e0483e',0,2],['#9b6bd6',1,2]].forEach(([c,i,j])=>
    F(rbox(x+10+i*21,y+17+j*25,18,20,4),a,b,c,o));
  P(rbox(x,y,60,112,12),a,b,st(4),o);
  C(cx,y+103,7,a,b,{strokeWidth:2,roughness:0.3},o);
  // crack in the corner: it's an OLD phone
  P(`M${x+44} ${y+12} l -6 10 l 5 6 l -7 12`,a,b,{stroke:'#ffffff',strokeWidth:2,roughness:0.3},o);
  P(`M${cx+40} ${cy-18} q 12 18 0 36 M${cx+52} ${cy-30} q 22 30 0 60`,a,b,{stroke:BLUE,strokeWidth:4,roughness:0.3},o);
}
function icFilm(cx,cy,a,b,o){ // laptop with play button
  cx=cx-10; const x=cx-46,y=cy-44;
  F(rbox(x,y,92,62,6),a,b,'#3a3f4b',o); F(`M${x+6} ${y+6} h 80 v 50 h -80 z`,a,b,'#1d3557',o);
  F(`M${cx-10} ${y+18} L ${cx+14} ${y+31} L ${cx-10} ${y+44} Z`,a,b,'#ffffff',o);
  P(rbox(x,y,92,62,6),a,b,st(4),o);
  F(`M${x-10} ${y+66} h 112 l -8 10 h -96 z`,a,b,'#c9ced6',o); P(`M${x-10} ${y+66} h 112 l -8 10 h -96 z`,a,b,st(3.5),o);
  // popcorn box
  const px=cx+48, py=cy+40;
  F(`M${px-14} ${py-20} h 28 l -4 34 h -20 z`,a,b,'#ffffff',o);
  F(`M${px-10} ${py-20} h 6 l -1 34 h -4 z M${px+4} ${py-20} h 6 l -2 34 h -4 z`,a,b,RED,o);
  P(`M${px-14} ${py-20} h 28 l -4 34 h -20 z`,a,b,st(3),o);
  F(`M${px-14} ${py-20} a 7 7 0 0 1 9 -9 a 7 7 0 0 1 11 -2 a 7 7 0 0 1 8 11 z`,a,b,'#fff3c4',o);
}
function icPhoto(cx,cy,a,b,o){ // stack of photos + magnifier
  cx=cx-14;
  F(rbox(cx-40,cy-46,74,60,6),a,b,'#e8ecf2',o); P(rbox(cx-40,cy-46,74,60,6),a,b,st(3),o);
  const x=cx-32,y=cy-34;
  F(rbox(x,y,78,64,6),a,b,'#ffffff',o);
  F(`M${x+6} ${y+6} h 66 v 42 h -66 z`,a,b,'#9cc7f0',o);
  F(`M${x+6} ${y+48} L ${x+26} ${y+24} L ${x+40} ${y+38} L ${x+52} ${y+28} L ${x+72} ${y+48} Z`,a,b,GRN,o);
  F(`M${x+52} ${y+16} a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0`,a,b,'#ffd23f',o);
  P(rbox(x,y,78,64,6),a,b,st(4),o);
  const mx=cx+44, my=cy+36;
  F(`M${mx-17} ${my} a 17 17 0 1 0 34 0 a 17 17 0 1 0 -34 0`,a,b,'#dff1ff',o,0.9);
  C(mx,my,34,a,b,st(4.5),o);
  P(`M${mx+12} ${my+12} L ${mx+26} ${my+26}`,a,b,{strokeWidth:7,roughness:0.3},o);
}
function icTablet(cx,cy,a,b,o){ // tablet with a family calendar
  cx=cx-8; const x=cx-54,y=cy-40;
  F(rbox(x,y,108,78,10),a,b,'#3a3f4b',o);
  F(`M${x+7} ${y+7} h 94 v 64 h -94 z`,a,b,'#ffffff',o);
  F(`M${x+7} ${y+7} h 94 v 14 h -94 z`,a,b,RED,o);
  for(let r=0;r<3;r++)for(let c=0;c<5;c++)F(`M${x+13+c*18} ${y+27+r*15} h 12 v 10 h -12 z`,a,b,r===1&&c===2?'#ffd23f':'#e8ecf2',o);
  P(rbox(x,y,108,78,10),a,b,st(4),o);
  P(`M${x+40} ${y+38} a 12 10 0 1 0 1 0`,a,b,{stroke:RED,strokeWidth:3,roughness:0.6},o);
  P(`M${cx-24} ${y+78} L ${cx-34} ${y+96} M${cx+24} ${y+78} L ${cx+34} ${y+96}`,a,b,{strokeWidth:5,roughness:0.4},o);
}
function icServer(cx,cy,a,b,o){ // old tower PC hosting VMs
  cx=cx-28; const x=cx-26,y=cy-52;
  F(rbox(x,y,52,106,8),a,b,'#d9d4c7',o); P(rbox(x,y,52,106,8),a,b,st(4),o);
  F(`M${x+8} ${y+12} h 36 v 8 h -36 z M${x+8} ${y+26} h 36 v 8 h -36 z`,a,b,'#8a8578',o);
  C(x+26,y+56,14,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
  P(`M${x+10} ${y+80} h 32 M${x+10} ${y+88} h 32 M${x+10} ${y+96} h 32`,a,b,{strokeWidth:2.5,stroke:'#8a8578',roughness:0.3},o);
  [[0,'#2f7dd1'],[1,'#f08a3c'],[2,'#9b6bd6']].forEach(([i,c])=>{const bx=cx+36,by=cy-46+i*34;
    F(rbox(bx,by,36,26,5),a,b,c,o); P(rbox(bx,by,36,26,5),a,b,st(2.5),o);
    P(`M${bx+7} ${by+9} h 22 M${bx+7} ${by+17} h 12`,a,b,{stroke:'#ffffff',strokeWidth:2.5,roughness:0.2},o);
    P(`M${x+52} ${cy-20+i*14} L ${bx} ${by+13}`,a,b,{strokeWidth:2,stroke:'#7a8699',roughness:0.4,strokeLineDash:[4,4]},o);});
}
function icDocs(cx,cy,a,b,o){ // paper stack + receipt + folder
  cx=cx-12;
  F(`M${cx-44} ${cy-20} h 40 l 8 -10 h 46 v 74 h -94 z`,a,b,'#f5c542',o);
  P(`M${cx-44} ${cy-20} h 40 l 8 -10 h 46 v 74 h -94 z`,a,b,st(3.5),o);
  F(`M${cx-34} ${cy-56} h 52 v 66 h -52 z`,a,b,'#ffffff',o); P(`M${cx-34} ${cy-56} h 52 v 66 h -52 z`,a,b,st(3),o);
  P(`M${cx-26} ${cy-44} h 36 M${cx-26} ${cy-34} h 30 M${cx-26} ${cy-24} h 36`,a,b,{strokeWidth:3,stroke:'#7a8699',roughness:0.3},o);
  const rx=cx+16, ry=cy-50;
  F(`M${rx} ${ry} h 30 v 56 l -5 -4 l -5 4 l -5 -4 l -5 4 l -5 -4 l -5 4 z`,a,b,'#fffdf5',o);
  P(`M${rx} ${ry} h 30 v 56 l -5 -4 l -5 4 l -5 -4 l -5 4 l -5 -4 l -5 4 z`,a,b,st(3),o);
  P(`M${rx+6} ${ry+12} h 18 M${rx+6} ${ry+22} h 14 M${rx+6} ${ry+34} h 18`,a,b,{strokeWidth:2.5,stroke:GRN,roughness:0.3},o);
  F(`M${cx-44} ${cy-4} h 94 v 48 h -94 z`,a,b,'#f0b429',o); P(`M${cx-44} ${cy-4} h 94 v 48 h -94 z`,a,b,st(3.5),o);
}
function icWiki(cx,cy,a,b,o){ // open book with a W on top of an old hard drive
  cx=cx-10;
  const hx=cx-46, hy=cy+12;
  F(rbox(hx,hy,92,40,8),a,b,'#9aa3b2',o); P(rbox(hx,hy,92,40,8),a,b,st(3.5),o);
  F(`M${hx+12} ${hy+20} a 12 12 0 1 0 24 0 a 12 12 0 1 0 -24 0`,a,b,'#d6dbe3',o);
  C(hx+24,hy+20,24,a,b,st(2),o);
  C(hx+78,hy+30,8,a,b,{fill:'#4fd18b',fillStyle:'solid',strokeWidth:2},o);
  const by=cy-50;
  F(`M${cx} ${by+12} C ${cx-20} ${by} ${cx-40} ${by+2} ${cx-50} ${by+8} V ${by+56} C ${cx-40} ${by+50} ${cx-20} ${by+50} ${cx} ${by+60} Z`,a,b,'#ffffff',o);
  F(`M${cx} ${by+12} C ${cx+20} ${by} ${cx+40} ${by+2} ${cx+50} ${by+8} V ${by+56} C ${cx+40} ${by+50} ${cx+20} ${by+50} ${cx} ${by+60} Z`,a,b,'#f4f1e8',o);
  P(`M${cx} ${by+12} C ${cx-20} ${by} ${cx-40} ${by+2} ${cx-50} ${by+8} V ${by+56} C ${cx-40} ${by+50} ${cx-20} ${by+50} ${cx} ${by+60} C ${cx+20} ${by+50} ${cx+40} ${by+50} ${cx+50} ${by+56} V ${by+8} C ${cx+40} ${by+2} ${cx+20} ${by} ${cx} ${by+12} V ${by+60}`,a,b,st(3.5),o);
  T('W',cx-25,by+42,30,a,b,{out:o,font:'cap',bold:0,color:INK});
  P(`M${cx+12} ${by+22} h 28 M${cx+12} ${by+32} h 24 M${cx+12} ${by+42} h 28`,a,b,{strokeWidth:2.5,stroke:'#7a8699',roughness:0.3},o);
}
const ICONS={pi:icPi,phone:icPhone,film:icFilm,photo:icPhoto,tablet:icTablet,server:icServer,docs:icDocs,wiki:icWiki};

const PATHS=[],BEN=[],NAMES=[];
window.setup=function(tl){
  const o=99, a=A0, b=A1; scene(o);
  T('Старое железо в ящике?',CX,165,84,a,b,{out:o,color:RED});
  T('Claude вернёт его к жизни',CX,255,80,a,b,{out:o,color:RED});
  T('8 способов: Raspberry Pi, телефон, ноутбук, планшет',CX,322,40,a,b,{out:o,color:BLUE});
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
