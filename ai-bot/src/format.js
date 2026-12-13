// Перевод упрощённого Markdown от модели в HTML, который понимает Telegram, + разбиение длинных ответов.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(s) {
  // сначала вытаскиваем `код`, чтобы внутри него ничего не форматировать
  const parts = s.split(/(`[^`\n]+`)/g);
  return parts
    .map((part) => {
      if (/^`[^`\n]+`$/.test(part)) return `<code>${esc(part.slice(1, -1))}</code>`;
      let t = esc(part);
      t = t.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
      t = t.replace(/__([^_\n]+)__/g, '<u>$1</u>');
      t = t.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
      t = t.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
      t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
      t = t.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>');
      t = t.replace(/^(\s*)[-*]\s+/gm, '$1• ');
      return t;
    })
    .join('');
}

export function mdToHtml(md) {
  const out = [];
  const lines = md.split('\n');
  let inCode = false;
  let lang = '';
  let buf = [];
  for (const line of lines) {
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      if (!inCode) {
        inCode = true;
        lang = fence[1];
        buf = [];
      } else {
        inCode = false;
        const cls = lang ? ` class="language-${lang}"` : '';
        out.push(`<pre><code${cls}>${esc(buf.join('\n'))}</code></pre>`);
      }
      continue;
    }
    if (inCode) buf.push(line);
    else out.push(inline(line));
  }
  if (inCode) out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
  return out.join('\n');
}

/** Делит markdown на куски ≤ limit символов, не ломая блоки кода. */
export function splitMarkdown(md, limit = 3000) {
  const chunks = [];
  let cur = '';
  let openFence = null;
  for (const line of md.split('\n')) {
    const pieces = line.length > limit ? line.match(new RegExp(`.{1,${limit}}`, 'g')) : [line];
    for (const piece of pieces) {
      if (cur.length + piece.length + 1 > limit && cur) {
        chunks.push(openFence !== null ? cur + '\n```' : cur);
        cur = openFence !== null ? '```' + openFence : '';
      }
      cur += (cur ? '\n' : '') + piece;
      const f = piece.match(/^\s*```\s*([\w+-]*)\s*$/);
      if (f) openFence = openFence === null ? f[1] : null;
    }
  }
  if (cur.trim()) chunks.push(cur);
  return chunks;
}
