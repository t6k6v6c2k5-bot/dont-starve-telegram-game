const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const [,,html,out,fps='30']=process.argv;const dir=out+'_frames';fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(html));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
const D=await p.evaluate(()=>window.DURATION);const n=Math.round(D*fps);
for(let i=0;i<n;i++){await p.evaluate(t=>window.seek(t),i/fps);await p.screenshot({path:`${dir}/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}
await b.close();console.log('frames',n);})();
