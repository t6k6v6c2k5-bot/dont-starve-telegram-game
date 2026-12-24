import http from 'http';import fs from 'fs';import path from 'path';
const T={'.js':'text/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
http.createServer((q,r)=>{const p='.'+decodeURIComponent(q.url.split('?')[0]);fs.readFile(p.endsWith('/')?p+'index.html':p,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(p)]||'text/html'});r.end(b)})}).listen(8127,'127.0.0.1');
