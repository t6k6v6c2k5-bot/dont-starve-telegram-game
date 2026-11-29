/* ======================= EP09 DOODLES (watch & sleep) ======================= */
const NIGHT='#2a3352', MOON='#ffe08a';
function watch(x,y,s,t0,t1,out,{face=null}={}){ // smartwatch, face(x,y,w,h,a,b) draws on screen
  let [a,b]=sub(t0,t1,0,0.4);
  F(`M${x-50*s} ${y-150*s} h ${100*s} l ${10*s} ${50*s} h ${-120*s} z`,a,b,'#4a5468',out);
  F(`M${x-60*s} ${y+100*s} h ${120*s} l ${-10*s} ${50*s} h ${-100*s} z`,a,b,'#4a5468',out);
  P(`M${x-50*s} ${y-150*s} h ${100*s} l ${10*s} ${50*s} M${x-60*s} ${y+100*s} l ${10*s} ${50*s} h ${100*s} l ${10*s} ${-50*s} M${x-60*s} ${y-100*s} l ${10*s} ${-50*s}`,a,b,{strokeWidth:4},out);
  const body=`M${x-80*s} ${y-100*s} h ${160*s} q ${20*s} 0 ${20*s} ${20*s} v ${160*s} q 0 ${20*s} ${-20*s} ${20*s} h ${-160*s} q ${-20*s} 0 ${-20*s} ${-20*s} v ${-160*s} q 0 ${-20*s} ${20*s} ${-20*s} z`;
  F(body,a,b,'#1e2430',out); P(body,a,b,{strokeWidth:5},out);
  R(x+100*s,y-30*s,12*s,40*s,a,b,{fill:'#9aa3b2',fillStyle:'solid',strokeWidth:3},out);
  if(face){[a,b]=sub(t0,t1,0.4,1); face(x,y,150*s,170*s,a,b);}
}
function heart(x,y,s,t0,t1,out){const d=`M${x} ${y+20*s} c ${-50*s} ${-30*s} ${-40*s} ${-70*s} 0 ${-50*s} c ${40*s} ${-20*s} ${50*s} ${20*s} 0 ${50*s}`;F(d,t0,t1,RED,out);P(d,t0,t1,{stroke:RED,strokeWidth:3},out);}
function moon(x,y,s,t0,t1,out){const d=`M${x+20*s} ${y-46*s} A ${50*s} ${50*s} 0 1 0 ${x+30*s} ${y+40*s} A ${40*s} ${40*s} 0 1 1 ${x+20*s} ${y-46*s} Z`;F(d,t0,t1,MOON,out);P(d,t0,t1,{stroke:'#c9a227',strokeWidth:4},out);}
function stars(pts,t0,t1,out){pts.forEach(([x,y],i)=>{const u0=lerp(t0,t1,i/pts.length),u1=lerp(t0,t1,(i+1)/pts.length);
  P(`M${x} ${y-12} L ${x+4} ${y-4} L ${x+12} ${y} L ${x+4} ${y+4} L ${x} ${y+12} L ${x-4} ${y+4} L ${x-12} ${y} L ${x-4} ${y-4} Z`,u0,u1,{stroke:MOON,strokeWidth:3,fill:MOON,fillStyle:'solid'},out);});}
// person sleeping in bed (side view), y = floor
function bed(x,y,s,t0,t1,out,{awake=false}={}){
  let [a,b]=sub(t0,t1,0,0.5);
  F(`M${x-200*s} ${y-90*s} h ${400*s} v ${50*s} h ${-400*s} z`,a,b,'#b07a4c',out);
  P(`M${x-200*s} ${y-90*s} h ${400*s} v ${50*s} h ${-400*s} z M${x-200*s} ${y-40*s} v ${40*s} M${x+200*s} ${y-40*s} v ${40*s} M${x-200*s} ${y-90*s} v ${-90*s}`,a,b,{strokeWidth:5},out);
  [a,b]=sub(t0,t1,0.4,1);
  F(`M${x-180*s} ${y-150*s} h ${90*s} q ${16*s} 0 ${16*s} ${16*s} v ${30*s} h ${-106*s} z`,a,b,'#ffffff',out);
  P(`M${x-180*s} ${y-150*s} h ${90*s} q ${16*s} 0 ${16*s} ${16*s} v ${30*s} h ${-106*s} z`,a,b,{strokeWidth:4},out);
  C(x-120*s,y-150*s,64*s,a,b,{fill:'#f3c9a5',fillStyle:'solid',strokeWidth:4},out);
  if(awake){C(x-132*s,y-156*s,10*s,b-0.1,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);C(x-108*s,y-156*s,10*s,b-0.1,b,{fill:INK,fillStyle:'solid',strokeWidth:1},out);}
  else P(`M${x-140*s} ${y-156*s} q ${8*s} ${6*s} ${16*s} 0 M${x-116*s} ${y-156*s} q ${8*s} ${6*s} ${16*s} 0`,b-0.1,b,{strokeWidth:3},out);
  const blanket=`M${x-80*s} ${y-90*s} q ${0} ${-60*s} ${60*s} ${-60*s} h ${210*s} q ${10*s} 0 ${10*s} ${10*s} v ${50*s} z`;
  F(blanket,a,b,'#7fa7e0',out); P(blanket,a,b,{strokeWidth:5},out);
}
// sleep stages bar chart: data = array of 0..3 (0 awake,1 light,2 deep? we map heights), x,y = top-left
function sleepChart(x,y,w,h,data,t0,t1,out,{label=true}={}){
  F(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.2),'#ffffff',out);
  P(`M${x} ${y} h ${w} v ${h} h ${-w} z`,t0,lerp(t0,t1,0.25),{strokeWidth:5},out);
  const cols={0:'#f39c12',1:'#7fa7e0',2:'#2f5fb3',3:'#8e6ad1'}, lv={0:0.15,1:0.45,2:0.85,3:0.6}, bw=(w-40)/data.length;
  data.forEach((v,i)=>{const u0=lerp(t0,t1,0.25+0.75*i/data.length),u1=lerp(t0,t1,0.25+0.75*(i+1)/data.length);
    const bh=(h-50)*lv[v]; F(`M${x+20+i*bw} ${y+h-20-bh} h ${bw-4} v ${bh} h ${-(bw-4)} z`,u0,u1,cols[v],out);});
  if(label){T('глубокий',x+w-20,y+40,30,lerp(t0,t1,0.8),t1,{anchor:'end',color:'#2f5fb3',out,font:'cap',bold:0});}
}
