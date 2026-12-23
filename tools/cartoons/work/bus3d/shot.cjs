// node shot.cjs scale out.jpg t1,t2,...  → кадры для проверки (out_<t>.jpg)
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const [,,s,out,ts]=process.argv;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.setDefaultTimeout(300000);
p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://127.0.0.1:8124/?s='+s+(process.argv[5]?'&c='+process.argv[5]:''));await p.waitForFunction('window.ready');
for(const t of ts.split(',')){const d=await p.evaluate(t=>frame(+t,.92),t);fs.writeFileSync(out.replace('.jpg',`_${t}.jpg`),Buffer.from(d.split(',')[1],'base64'))}
await b.close()})()
