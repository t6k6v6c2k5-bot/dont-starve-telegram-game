/* ======================= EP14 CHEAT-SHEET: 8 open-source projects ======================= */
const CX=455;
const CARDS=[
 ['MESH-API','ИИ по рации','без интернета','mr-tbot/mesh-api','radio'],
 ['shadetree-ai','читает ошибки','машины','iamneilroberts/shadetree-ai','car'],
 ['AetherLink SDR','видит самолёты','над домом','N-Erickson/AetherLink-SDR-MCP','plane'],
 ['smartest-tv','включает кино','по просьбе','Hybirdss/smartest-tv','tv'],
 ['openscad-mcp','чертит деталь','для 3D-печати','RobertCoop/openscad-mcp','printer'],
 ['ha-mcp','гасит свет','прямо из чата','homeassistant-ai/ha-mcp','bulb'],
 ['garmin_mcp','разбирает сон','и пульс','Taxuspt/garmin_mcp','watch'],
 ['mindcraft','играет с тобой','в Minecraft','mindcraft-bots/mindcraft','cube'],
];
const NUMC=[RED,BLUE,GRN,'#f08a3c','#9b6bd6',RED,BLUE,GRN];
function icon(kind,cx,cy,a,b,o){
  if(kind==='radio')radio(cx,cy+8,0.44,a,b,o,{lit:true});
  else if(kind==='car')car(cx,cy+22,0.17,a,b,o);
  else if(kind==='plane')plane(cx,cy,0.19,a,b,o,-10);
  else if(kind==='tv')tv(cx,cy-4,0.18,a,b,o);
  else if(kind==='printer')printer3d(cx-8,cy+44,0.14,a,b,o,{layers:4});
  else if(kind==='bulb')bulb(cx,cy+14,0.42,a,b,o);
  else if(kind==='watch')watch(cx,cy,0.27,a,b,o);
  else if(kind==='cube')cube(cx,cy,36,a,b,o);
}
const PATHS=[],BEN=[];
window.setup=function(tl){
  const o=99; scene(o);
  T('Подключи Claude',CX,165,88,0,0.35,{out:o,color:RED});
  T('к реальным вещам',CX,255,88,0.1,0.45,{out:o,color:RED});
  T('8 бесплатных open-source проектов',CX,322,46,0.25,0.6,{out:o,color:BLUE});
  P(`M${CX-330} 340 Q ${CX} 358 ${CX+330} 336`,0.3,0.6,{stroke:YEL,strokeWidth:14,roughness:1.3},o);
  const W=385,H=250,X0=[60,465],Y0=372,GAP=16;
  CARDS.forEach(([name,b1,b2,path,kind],i)=>{
    const x=X0[i%2], y=Y0+Math.floor(i/2)*(H+GAP), t0=0.35+i*0.12, t1=t0+0.45;
    F(rbox(x+6,y+8,W,H,22),t0,t1,'rgba(0,0,0,0.10)',o);
    F(rbox(x,y,W,H,22),t0,t1,'#ffffff',o); P(rbox(x,y,W,H,22),t0,t1,{strokeWidth:4,roughness:0.9},o);
    F(`M${x+16} ${y+42} a 26 26 0 1 0 52 0 a 26 26 0 1 0 -52 0`,t0,t1,NUMC[i],o);
    T(String(i+1),x+42,y+54,34,t0,t1,{out:o,font:'cap',bold:0,color:'#ffffff'});
    T(name,x+82,y+56,34,t0,t1,{out:o,font:'cap',bold:0,anchor:'start'});
    icon(kind,x+58,y+146,t0+0.05,t1+0.1,o);
    BEN.push(T(b1,x+112,y+130,42,t0+0.1,t1+0.1,{out:o,anchor:'start'}));
    BEN.push(T(b2,x+112,y+176,42,t0+0.15,t1+0.15,{out:o,anchor:'start'}));
    PATHS.push(T(path,x+20,y+228,30,t0+0.2,t1+0.2,{out:o,anchor:'start',color:'#5b6577',bold:0.6}));
  });
  T('📌 Сохрани, чтобы не потерять',CX,1478,52,1.4,1.75,{out:o});
  klod(CX,1500,1.5,1.85,o);
  // fit long paths into card width
  for(const g of BEN){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>262)tx.setAttribute('font-size',Math.max(38,Math.floor(42*262/w)));}
  for(const g of PATHS){const tx=g.querySelector('text'); const w=tx.getBBox().width; if(w>350)tx.setAttribute('font-size',Math.floor(30*350/w));}
};
function klod(cx,y,t0,t1,out){const w=770,h=96,x=cx-w/2;
  F(rbox(x+8,y+10,w,h,24),t0,t1,'rgba(0,0,0,0.18)',out);
  F(rbox(x,y,w,h,24),t0,t1,'#ffd23f',out); P(rbox(x,y,w,h,24),t0,t1,{strokeWidth:6,roughness:0.8},out);
  T('Пиши КЛОД — пришлю ссылки и инструкции',cx,y+60,32,t0,t1,{out,font:'cap',bold:0});}
