// Растровая генерация (Workers AI): FLUX.2 dev — фотореализм и детальные иллюстрации.
export const RASTER_SIZES = {
  square: [1024, 1024],
  landscape: [1344, 768],
  portrait: [896, 1152],
};

const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** → Uint8Array (jpeg/png) */
export async function genRaster(env, cfg, prompt, aspect = 'square', reference = null) {
  const [width, height] = RASTER_SIZES[aspect] ?? RASTER_SIZES.square;
  const model = cfg.rasterModel;
  let out;
  if (model.includes('flux-2')) {
    const form = new FormData();
    form.append('prompt', prompt.slice(0, 2500));
    form.append('width', String(width));
    form.append('height', String(height));
    if (reference) form.append('input_image_0', new Blob([reference], { type: 'image/jpeg' }), 'ref.jpg');
    const r = new Response(form);
    out = await env.AI.run(model, { multipart: { body: r.body, contentType: r.headers.get('content-type') } });
  } else {
    out = await env.AI.run(model, { prompt: prompt.slice(0, 2000), width, height });
  }
  if (!out?.image) throw new Error('генератор вернул пустой ответ');
  return b64ToBytes(out.image);
}
