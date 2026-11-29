const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1080}});
for(const v of ['1','2','3']){await p.goto('file://'+path.resolve('avatar.html')+'?v='+v);await p.waitForTimeout(200);await p.screenshot({path:`out/avatar_v${v}.png`});}
await b.close()})();
