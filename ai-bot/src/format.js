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
      t = t.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
      t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
      t = t.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>');
      t = t.replace(/^(\s*)[-*]\s+/gm, '$1• ');
      return t;
    })
    .join('');
}

const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/** Таблицы Telegram не показывает — превращаем в аккуратный список. */
function tableToLines(rows) {
  const data = rows.filter((r) => !isTableSep(r)).map(cells);
  if (!data.length) return [];
  const [head, ...body] = data;
  if (!body.length) return [`**${head.join(' · ')}**`];
  return body.map((r) => {
    const first = r[0] ? `**${r[0]}**` : '';
    const rest = r.slice(1).map((c, i) => (c ? (head[i + 1] && body.length > 1 && head.length > 2 ? `${head[i + 1]}: ${c}` : c) : '')).filter(Boolean);
    return `• ${[first, rest.join(' · ')].filter(Boolean).join(' — ')}`;
  });
}

export function mdToHtml(md) {
  const out = [];
  const lines = md.split('\n');
  let inCode = false;
  let lang = '';
  let buf = [];
  let quote = [];
  let table = [];
  const flushQuote = () => {
    if (quote.length) out.push(`<blockquote>${quote.map(inline).join('\n')}</blockquote>`);
    quote = [];
  };
  const flushTable = () => {
    if (table.length) out.push(...tableToLines(table).map(inline));
    table = [];
  };
  for (const line of lines) {
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      flushQuote();
      flushTable();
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
    if (inCode) {
      buf.push(line);
      continue;
    }
    if (isTableRow(line) || (table.length && isTableSep(line))) {
      flushQuote();
      table.push(line);
      continue;
    }
    flushTable();
    const q = line.match(/^\s*>\s?(.*)$/);
    if (q) {
      quote.push(q[1]);
      continue;
    }
    flushQuote();
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('──────────');
      continue;
    }
    out.push(inline(line));
  }
  flushQuote();
  flushTable();
  if (inCode) out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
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
