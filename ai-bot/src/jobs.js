// Тяжёлые задачи (запросы к Claude, картинки, проекты). Выполняются внутри Durable Object пользователя,
// у которого есть до 15 минут — сборка сайта не обрывается.
import Anthropic from '@anthropic-ai/sdk';
import { History, Users } from './db.js';
import { recordUsage, refund, reserve } from './limits.js';
import { RefusalError, makeClaude } from './claude.js';
import { makeTg, inline } from './telegram.js';
import { makeZip, serializeForMemory } from './zip.js';
import { mdToHtml, splitMarkdown } from './format.js';
import { offerKb } from './payments.js';

export function errorText(err) {
  if (err instanceof RefusalError) return '🙅 Я не могу помочь с этим запросом. Попробуйте что-нибудь другое.';
  if (err instanceof Anthropic.RateLimitError) return '🚦 Сейчас слишком много запросов. Попробуйте через минуту.';
  if (err instanceof Anthropic.AuthenticationError) return '🔑 Ошибка ключа API. Сообщите администратору.';
  if (err instanceof Anthropic.APIError && err.status === 529) return '🔥 Сервис перегружен, попробуйте чуть позже.';
  if (err instanceof Anthropic.APIConnectionError) return '📡 Не удалось связаться с ИИ. Попробуйте ещё раз.';
  if (err instanceof SyntaxError) return '⚠️ ИИ вернул повреждённый ответ. Попробуйте ещё раз — попытка не списана.';
  return `⚠️ Что-то пошло не так: ${String(err?.message ?? err).slice(0, 200)}\nПопытка не списана.`;
}

export async function sendLong(tg, chatId, md, extra = {}) {
  const chunks = splitMarkdown(md);
  for (let i = 0; i < chunks.length; i++) {
    const ex = i === chunks.length - 1 ? extra : {};
    try {
      await tg.html(chatId, mdToHtml(chunks[i]), ex);
    } catch {
      await tg.send(chatId, chunks[i], ex);
    }
  }
}

function keepAction(tg, chatId, action) {
  tg.action(chatId, action);
  const t = setInterval(() => tg.action(chatId, action), 4500);
  return () => clearInterval(t);
}

const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function runJob(env, cfg, job) {
  const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
  const claude = makeClaude(cfg);
  const c = { env, cfg, tg, claude, userId: job.userId, chatId: job.chatId };
  if (job.kind === 'chat') return runChat(c, job);
  if (job.kind === 'image') return runImage(c, job.text, null, job.source);
  if (job.kind === 'project') return runProject(c, job.text, true, job.source);
}

async function chained(c, kind) {
  const user = await Users.get(c.env, c.userId);
  const r = await reserve(c.env, c.cfg, user, kind, { skipCooldown: true });
  if (!r.ok) await c.tg.send(c.chatId, r.reason, r.offer ? { reply_markup: offerKb(r.offer) } : {});
  return r.ok ? r.source : null;
}

async function runChat(c, job) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const stop = keepAction(tg, chatId, 'typing');
  let res;
  try {
    let content = job.text;
    let historyText = job.text;
    if (job.photoFileId) {
      const bytes = await tg.download(job.photoFileId);
      content = [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: bytesToB64(bytes) } },
        { type: 'text', text: job.text },
      ];
      historyText = `[Прислал фото] ${job.text}`;
    }
    const history = await History.recent(env, userId, cfg.historyMessages);
    const out = await claude.chat(history, content);
    await recordUsage(env, cfg, userId, out.usage);
    res = out.result;
    await History.add(env, userId, 'user', historyText);
  } catch (err) {
    console.error('chat error', err);
    stop();
    await refund(env, cfg, userId, 'chat', job.source);
    return tg.send(chatId, errorText(err));
  }
  stop();

  if (res.type === 'text') {
    await History.add(env, userId, 'assistant', res.text);
    return sendLong(tg, chatId, res.text);
  }
  if (res.text) await sendLong(tg, chatId, res.text);
  if (res.type === 'image') {
    await History.add(env, userId, 'assistant', `${res.text}\n[Сгенерировал картинку: ${res.caption || res.prompt}]`.trim());
    const src = await chained(c, 'image');
    if (src) await runImage(c, null, { prompt: res.prompt, caption: res.caption }, src);
  } else if (res.type === 'project') {
    await History.add(env, userId, 'assistant', `${res.text}\n[Собрал проект по ТЗ: ${res.task.slice(0, 500)}]`.trim());
    const src = await chained(c, 'project');
    if (src) await runProject(c, res.task, false, src);
  }
}

async function runImage(c, request, ready, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const status = await tg.send(chatId, '🎨 Рисую… это займёт несколько секунд.');
  const stop = keepAction(tg, chatId, 'upload_photo');
  try {
    let p = ready;
    if (!p) {
      const out = await claude.improveImagePrompt(request);
      await recordUsage(env, cfg, userId, out.usage);
      p = out.result;
    }
    const out = await env.AI.run(cfg.imageModel, { prompt: p.prompt.slice(0, 2000), steps: 6 });
    if (!out?.image) throw new Error('генератор вернул пустой ответ');
    stop();
    await tg.photo(chatId, b64ToBytes(out.image), 'image.jpg', {
      caption: `🖼 ${p.caption || 'Готово!'}\n\n⚡ ${cfg.botName}`.slice(0, 1000),
    });
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('image error', err);
    stop();
    await refund(env, cfg, userId, 'image', source);
    await tg.edit(chatId, status.message_id, errorText(err));
  }
}

async function runProject(c, task, continuePrevious, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const user = await Users.get(env, userId);
  const previous = continuePrevious && user.last_project ? JSON.parse(user.last_project) : null;
  const intro = previous ? `🛠 Дорабатываю проект «${previous.project_name}»…` : '🛠 Проектирую и пишу код… Обычно это 1–5 минут.';
  const status = await tg.send(chatId, intro);
  const stopAction = keepAction(tg, chatId, 'upload_document');
  const started = Date.now();
  const ticker = setInterval(() => {
    const sec = Math.round((Date.now() - started) / 1000);
    tg.edit(chatId, status.message_id, `${intro}\n⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  }, 15000);
  const stop = () => {
    clearInterval(ticker);
    stopAction();
  };

  try {
    const out = await claude.buildProject(task, previous);
    await recordUsage(env, cfg, userId, out.usage);
    const project = out.result;
    const zip = makeZip(project);
    stop();
    await tg.document(chatId, zip.bytes, zip.filename, {
      caption: `📦 <b>${zip.filename}</b> — ${zip.files.length} файл(ов)`,
      parse_mode: 'HTML',
    });
    const more = zip.files.length > 25 ? `\n…и ещё ${zip.files.length - 25}` : '';
    await sendLong(
      tg,
      chatId,
      `✅ **Готово!** ${project.summary}\n\n**Файлы:**\n${zip.files.slice(0, 25).map((f) => `• \`${f}\``).join('\n')}${more}\n\n**Как запустить:** ${project.run_instructions}\n\n_Напишите, что поправить — я доработаю этот проект._`,
      { reply_markup: inline([[['🆕 Новый проект', 'new_project']]]) },
    );
    await Users.set(env, userId, 'last_project', serializeForMemory(project));
    if (user.mode !== 'project') await Users.set(env, userId, 'mode', 'project');
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('project error', err);
    stop();
    if (err.usage) await recordUsage(env, cfg, userId, err.usage);
    await refund(env, cfg, userId, 'project', source);
    await tg.edit(chatId, status.message_id, errorText(err));
  }
}
