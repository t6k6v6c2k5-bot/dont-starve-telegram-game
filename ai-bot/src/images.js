import { Resvg } from '@resvg/resvg-js';
import { config } from './config.js';
import { drawSvg } from './claude.js';

export const hasImageApi = () => Boolean(config.cfAccountId && config.cfApiToken);

/** Генерирует картинку. Возвращает { buffer, filename, engine }. */
export async function generateImage(userId, prompt) {
  if (hasImageApi()) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${config.cfAccountId}/ai/run/${config.cfImageModel}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.cfApiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 8 }),
    });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok) throw new Error(`Image API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    if (ct.startsWith('image/')) {
      return { buffer: Buffer.from(await res.arrayBuffer()), filename: 'image.png', engine: 'FLUX' };
    }
    const data = await res.json();
    const b64 = data?.result?.image;
    if (!b64) throw new Error('Image API вернул пустой ответ');
    return { buffer: Buffer.from(b64, 'base64'), filename: 'image.jpg', engine: 'FLUX' };
  }

  // Фолбэк: Claude рисует векторную картинку, рендерим в PNG
  const svg = await drawSvg(userId, prompt);
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1024 }, background: 'white' }).render().asPng();
  return { buffer: Buffer.from(png), filename: 'image.png', engine: 'Claude SVG', svg };
}
