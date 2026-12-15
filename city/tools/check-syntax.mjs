import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const city = fileURLToPath(new URL('../', import.meta.url));
const skip = new Set(['node_modules', 'build', '.prev-bundles']);
let count = 0;

function check(dir) {
  for (const entry of readdirSync(join(city, dir), { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skip.has(entry.name)) check(file);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.js') || /^app\.[a-f0-9]+\.js$/i.test(entry.name)) continue;

    const fd = openSync(join(city, file), 'r');
    const { status, stderr, error } = spawnSync(process.execPath, ['--check', '--input-type=module'], {
      stdio: [fd, 'ignore', 'pipe'], encoding: 'utf8',
    });
    closeSync(fd);
    count++;
    if (status === 0 && !error) continue;

    const line = stderr?.match(/^\[stdin\]:(\d+)/m)?.[1] ?? 1;
    const message = stderr?.match(/^SyntaxError: (.+)$/m)?.[1] ?? error?.message ?? stderr?.trim().split('\n')[0];
    console.error(`${file}:${line}: ${message || 'Node syntax check failed'}`);
    process.exitCode = 1;
  }
}

check('public');
check('worker');
if (!process.exitCode) console.log(`OK ${count} files`);
