// node shot.cjs scale outdir "t1;t2@px,py,pz,lx,ly,lz,fov,focus;..." [query] → outdir/00.jpg… + sheet.jpg
const {chromium}=require('playwright'),fs=require('fs'),{execFileSync}=require('child_process');(async()=>{const [,,s,out,ts,q]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.setDefaultTimeout(150000);const T0=Date.now();
p.on('console',m=>{if(!/GPU stall|GL Driver/.test(m.text())){const e=m.text().match(/ERROR: .*/g);console.log(m.type(),e?e.join(' | '):m.text().slice(0,600))}});p.on('pageerror',e=>{console.log('PAGEERR',e.stack);process.exit(1)});
await p.goto('http://127.0.0.1:8127/'+(process.env.F||'yamy3d')+'/?s='+s+(q?'&'+q:''));await p.waitForFunction('window.ready');console.log('load',Date.now()-T0);const fs_=[];let i=0;
for(const e of ts.split(';')){const [t,c]=e.split('@');const d=await p.evaluate(([t,c])=>{window.OV=c?c.split(',').map(Number):null;return frame(+t,.92)},[t,c]);const f=`${out}/${String(i++).padStart(2,'0')}.jpg`;fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'));fs_.push(f)}
console.log('total',Date.now()-T0);await b.close();
execFileSync('python3',['-c',`import sys
from PIL import Image,ImageDraw
im=[Image.open(f) for f in sys.argv[3:]];w,h=im[0].size;n=min(len(im),int(sys.argv[2]));S=Image.new('RGB',(w*n,h*((len(im)+n-1)//n)))
for i,x in enumerate(im):
  S.paste(x,(i%n*w,i//n*h));ImageDraw.Draw(S).text((i%n*w+6,i//n*h+4),${JSON.stringify(ts)}.split(';')[i].split('@')[0],fill=(255,255,0))
S.save(sys.argv[1],quality=90)`,out+'/sheet.jpg','4',...fs_])})()
