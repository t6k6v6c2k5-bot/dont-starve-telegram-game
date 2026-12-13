import { strToU8, zipSync } from 'fflate';

const MAX_FILES = 80;

const safePath = (p) =>
  String(p).replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/') || null;

export const safeName = (name) =>
  (String(name || 'project').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'project').slice(0, 40);

/** Собирает ZIP из ответа модели → { bytes, filename, files } */
export function makeZip(project) {
  const name = safeName(project.project_name);
  const tree = {};
  const files = [];
  for (const f of (project.files ?? []).slice(0, MAX_FILES)) {
    const p = safePath(f.path);
    if (!p || files.includes(p)) continue;
    tree[`${name}/${p}`] = strToU8(f.content ?? '');
    files.push(p);
  }
  if (!files.length) throw new Error('Модель не вернула ни одного файла');
  return { bytes: zipSync(tree, { level: 6 }), filename: `${name}.zip`, files };
}

/** Проект для памяти (доработки). Слишком большие не храним. */
export function serializeForMemory(project, maxChars = 120_000) {
  const s = JSON.stringify({ project_name: project.project_name, files: project.files });
  return s.length <= maxChars ? s : null;
}
