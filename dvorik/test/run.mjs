// собирает каждый *.test.ts и запускает параллельно
import { build } from 'esbuild'; import { readdirSync } from 'fs'; import { spawn } from 'child_process';
const only = process.argv.slice(2); const fs = readdirSync('test').filter((f) => f.endsWith('.test.ts') && (!only.length || only.some((o) => f.includes(o))));
await build({ entryPoints: fs.map((f) => 'test/' + f), outdir: 'dist/test', bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' }, logLevel: 'error', external: ['cloudflare:workers'] });
const r = await Promise.all(fs.map((f) => new Promise((ok) => { const p = spawn('node', ['dist/test/' + f.replace('.ts', '.mjs')]); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', (c) => { console.log(`--- ${f} ${c ? 'FAIL' : 'ok'}\n${o}`); ok(c); }); })));
process.exit(r.some(Boolean) ? 1 : 0);
