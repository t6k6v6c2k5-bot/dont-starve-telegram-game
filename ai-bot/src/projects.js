import JSZip from 'jszip';

const MAX_FILES = 80;

function safePath(p) {
  const clean = String(p)
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s && s !== '.' && s !== '..')
    .join('/');
  return clean || null;
}

export function safeName(name) {
  return (String(name || 'project').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'project').slice(0, 40);
}

/** Собирает ZIP из ответа модели. Возвращает { buffer, filename, files } */
export async function makeZip(project) {
  const name = safeName(project.project_name);
  const zip = new JSZip();
  const root = zip.folder(name);
  const files = [];
  for (const f of (project.files ?? []).slice(0, MAX_FILES)) {
    const p = safePath(f.path);
    if (!p || files.includes(p)) continue;
    root.file(p, f.content ?? '');
    files.push(p);
  }
  if (!files.length) throw new Error('Модель не вернула ни одного файла');
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { buffer, filename: `${name}.zip`, files };
}

/** Короткая версия проекта для хранения (для последующих доработок). */
export function serializeForMemory(project, maxChars = 120_000) {
  const s = JSON.stringify({ project_name: project.project_name, files: project.files });
  return s.length <= maxChars ? s : null;
}
