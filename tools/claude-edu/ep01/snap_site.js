const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
await p.goto('file://'+path.resolve('site.html'));await p.evaluate(()=>document.fonts.ready);
const H=await p.evaluate(()=>document.body.scrollHeight-innerHeight);console.log('H',H);
const ps=[0,0.2,0.35,0.5,0.65,0.8,0.9,1];
for(const [i,f] of ps.entries()){await p.evaluate(([y,s,fr])=>render(y,s,fr),[f*H,23,i*7]);await p.screenshot({path:`snap/s${i}.png`});}
await b.close()})();
