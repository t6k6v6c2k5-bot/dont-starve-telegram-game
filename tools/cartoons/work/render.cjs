// node render.cjs scale fps dir worker nworkers dur
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const [,,s,fps,dir,w,n,dur]=process.argv;fs.mkdirSync(dir,{recursive:true});const N=Math.round(+dur*fps);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.setDefaultTimeout(600000);
await p.goto('http://127.0.0.1:8127/'+(process.env.F||'yamy3d')+'/?s='+s);await p.waitForFunction('window.ready');
for(let i=+w;i<N;i+=+n){const f=`${dir}/${String(i).padStart(5,'0')}.jpg`;if(fs.existsSync(f))continue;const d=await p.evaluate(t=>frame(t,.95),i/fps);fs.writeFileSync(f+'.t',Buffer.from(d.split(',')[1],'base64'));fs.renameSync(f+'.t',f);if(i%48==+w)console.log('f',i,'/',N)}
await b.close();console.log('done',w)})()
