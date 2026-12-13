// Тяжёлые задачи (ИИ, картинки, проекты, документы). Выполняются внутри Durable Object пользователя,
// у которого есть до 15 минут — сборка сайта с проверкой критиком не обрывается.
import Anthropic from '@anthropic-ai/sdk';
import { History, Users } from './db.js';
import { recordUsage, refund, reserve } from './limits.js';
import { DOC_FORMATS, RefusalError, makeClaude } from './claude.js';
import { makeTg, inline } from './telegram.js';
import { makeZip, serializeForMemory } from './zip.js';
import { mdToHtml, splitMarkdown } from './format.js';
import { offerKb } from './payments.js';
import { hostingGuideMd, isStaticSite, publishPreview, renderArt, screenshots } from './sites.js';

const MIN = 60 * 1000;

export function errorText(err) {
  if (err instanceof RefusalError) return '🙅 Я не могу помочь с этим запросом. Попробуйте что-нибудь другое.';
  if (err instanceof Anthropic.RateLimitError) return '🚦 Сейчас слишком много запросов. Попробуйте через минуту.';
  if (err instanceof Anthropic.AuthenticationError) return '🔑 Ошибка ключа ИИ. Сообщите администратору.';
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
const record = (c, usages) => Promise.all((usages ?? []).map((u) => recordUsage(c.env, c.cfg, c.userId, u)));
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function runJob(env, cfg, job) {
  const tg = makeTg(cfg.telegramToken, cfg.telegramRoot);
  const claude = makeClaude(cfg);
  const c = { env, cfg, tg, claude, userId: job.userId, chatId: job.chatId };
  if (job.kind === 'chat') return runChat(c, job);
  if (job.kind === 'brief') return runBrief(c, job);
  if (job.kind === 'image') return runImage(c, job.text, null, job.source);
  if (job.kind === 'project') return runProject(c, job.text, true, job.source);
  if (job.kind === 'doc') return runDoc(c, job.text, null, job.source);
}

async function chained(c, kind) {
  const user = await Users.get(c.env, c.userId);
  const r = await reserve(c.env, c.cfg, user, kind, { skipCooldown: true });
  if (!r.ok) await c.tg.send(c.chatId, r.reason, r.offer ? { reply_markup: offerKb(r.offer) } : {});
  return r.ok ? r.source : null;
}

// ───────────────────────── Чат ─────────────────────────
const TEXT_EXT = /\.(txt|md|csv|json|js|mjs|ts|tsx|jsx|py|html|css|scss|java|kt|go|rs|c|cpp|h|cs|php|rb|sql|xml|yaml|yml|ini|log|sh|bat|env\.example)$/i;

/** Превращает вложение (фото / PDF / текстовый файл) в блоки для ИИ. */
async function attachmentBlocks(tg, job) {
  if (job.photoFileId) {
    const bytes = await tg.download(job.photoFileId);
    return { blocks: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: bytesToB64(bytes) } }], label: 'фото' };
  }
  if (job.file) {
    const bytes = await tg.download(job.file.id);
    if (job.file.kind === 'pdf') {
      return {
        blocks: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: bytesToB64(bytes) }, title: job.file.name }],
        label: `файл ${job.file.name}`,
      };
    }
    const text = new TextDecoder().decode(bytes).slice(0, 150_000);
    return {
      blocks: [{ type: 'document', source: { type: 'text', media_type: 'text/plain', data: text }, title: job.file.name }],
      label: `файл ${job.file.name}`,
    };
  }
  return { blocks: [], label: null };
}

async function runChat(c, job) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const stop = keepAction(tg, chatId, 'typing');
  let res;
  try {
    const att = await attachmentBlocks(tg, job);
    const content = att.blocks.length ? [...att.blocks, { type: 'text', text: job.text }] : job.text;
    const history = await History.recent(env, userId, cfg.historyMessages);
    const out = await claude.chat(history, content);
    await record(c, out.usages);
    res = out.result;
    await History.add(env, userId, 'user', att.label ? `[Прислал ${att.label}] ${job.text}` : job.text);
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
    if (src) await runImage(c, job.text, { prompt: res.prompt, caption: res.caption }, src);
  } else if (res.type === 'project') {
    await History.add(env, userId, 'assistant', `${res.text}\n[Собрал проект по ТЗ: ${res.task.slice(0, 500)}]`.trim());
    const src = await chained(c, 'project');
    if (src) await runProject(c, res.task, false, src);
  } else if (res.type === 'doc') {
    await History.add(env, userId, 'assistant', `${res.text}\n[Создал документ: ${res.task.slice(0, 300)}]`.trim());
    const src = await chained(c, 'doc');
    if (src) await runDoc(c, res.task, res.format, src);
  }
}

// ───────────────────────── Картинки: рисует ИИ кодом (SVG/CSS) → браузер → фото ─────────────────────────
async function runImage(c, request, ready, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const status = await tg.send(chatId, '🎨 Рисую… Обычно 1–2 минуты: художник рисует, арт-директор проверяет.');
  const stop = keepAction(tg, chatId, 'upload_photo');
  const desc = ready?.prompt ? `${request}\n\nПодробности: ${ready.prompt}` : request;
  try {
    let out = await claude.drawArt(desc);
    await record(c, out.usages);
    let art = out.result;
    let image = await renderArt(env, art);
    let improved = false;
    let caption = art.caption || ready?.caption;

    if (!image) {
      // Браузер недоступен (например, кончился дневной лимит) — запасной генератор
      image = await fluxImage(c, desc);
    } else if (cfg.criticEnabled) {
      // 🧐 Арт-директор смотрит на результат и при необходимости перерисовывает
      await tg.edit(chatId, status.message_id, '🧐 Арт-директор проверяет результат…');
      try {
        const crit = await claude.critiqueArt(desc, bytesToB64(image));
        await record(c, crit.usages);
        if (crit.result.score < cfg.imageRedoThreshold && crit.result.problems) {
          await tg.edit(chatId, status.message_id, `🎨 Дорабатываю: ${crit.result.problems}`.slice(0, 300));
          out = await claude.drawArt(desc, { html: art.html, problems: crit.result.problems });
          await record(c, out.usages);
          const better = await renderArt(env, out.result);
          if (better) {
            art = out.result;
            image = better;
            caption = art.caption || caption;
            improved = true;
          }
        }
      } catch (e) {
        console.error('image critic error', e); // критик не обязателен — отдаём то, что есть
      }
    }
    stop();
    await tg.photo(chatId, image, 'image.jpg', {
      caption: `🖼 ${caption || 'Готово!'}${improved ? '\n✨ Доработано арт-директором' : ''}\n\n⚡ ${cfg.botName}`.slice(0, 1000),
      reply_markup: inline([[['🔁 Ещё вариант', 'redo_image']]]),
    });
    await Users.set(env, userId, 'last_image', String(request || desc).slice(0, 2000));
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('image error', err);
    stop();
    if (err.usage) await recordUsage(env, cfg, userId, err.usage);
    await refund(env, cfg, userId, 'image', source);
    await tg.edit(chatId, status.message_id, errorText(err));
  }
}

async function fluxImage(c, request) {
  const out = await c.claude.improveImagePrompt(request);
  await record(c, out.usages);
  const r = await c.env.AI.run(c.cfg.imageModel, { prompt: out.result.prompt.slice(0, 2000), steps: 8 });
  if (!r?.image) throw new Error('генератор вернул пустой ответ');
  return b64ToBytes(r.image);
}

// ───────────────────────── Бриф: уточняющие вопросы перед новым проектом ─────────────────────────
async function runBrief(c, job) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const user = await Users.get(env, userId);
  const brief = user.brief ? JSON.parse(user.brief) : { parts: [] };
  if (job.text) brief.parts.push(job.text);
  if (!brief.parts.length) {
    await refund(env, cfg, userId, 'chat', job.source);
    return tg.send(chatId, '💻 Опишите, какой сайт или проект нужен — например: «сайт для СТО».');
  }
  const stop = keepAction(tg, chatId, 'typing');
  let r;
  try {
    const out = await claude.briefProject(brief.parts, job.force || brief.parts.length >= 3);
    await record(c, out.usages);
    r = out.result;
  } catch (err) {
    console.error('brief error', err);
    stop();
    await refund(env, cfg, userId, 'chat', job.source);
    return tg.send(chatId, errorText(err));
  }
  stop();
  if (!r.ready || !r.task) {
    await Users.set(env, userId, 'brief', JSON.stringify(brief));
    return sendLong(tg, chatId, `📝 ${r.message}`, { reply_markup: inline([[['⚡ Делай как есть — придумай сам', 'brief_go']]]) });
  }
  await Users.set(env, userId, 'brief', null);
  if (r.message) await sendLong(tg, chatId, `👌 ${r.message}`);
  const src = await chained(c, 'project');
  if (src) await runProject(c, r.task, false, src);
}

// ───────────────────────── Проекты + критик ─────────────────────────
async function runProject(c, task, continuePrevious, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const user = await Users.get(env, userId);
  const previous = continuePrevious && user.last_project ? JSON.parse(user.last_project) : null;
  let stage = previous ? `🛠 Дорабатываю проект «${previous.project_name}»…` : '🛠 Проектирую и пишу код…';
  const status = await tg.send(chatId, `${stage}\nЭто 2–6 минут: код пишет разработчик, потом проверяет критик.`);
  const stopAction = keepAction(tg, chatId, 'upload_document');
  const started = Date.now();
  const elapsed = () => {
    const sec = Math.round((Date.now() - started) / 1000);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  const show = (text) => {
    stage = text;
    return tg.edit(chatId, status.message_id, `${stage}\n⏱ ${elapsed()}`);
  };
  const ticker = setInterval(() => show(stage), 15000);
  const stop = () => {
    clearInterval(ticker);
    stopAction();
  };

  try {
    let out = await claude.buildProject(task, previous);
    await record(c, out.usages);
    let project = out.result;
    let review = null;
    let fixed = [];
    let previewUrl = null;
    let shots = [];
    const snap = async () => {
      if (!isStaticSite(project)) return;
      await show('📸 Открываю сайт в браузере и делаю скриншоты…');
      previewUrl = await publishPreview(env, cfg, userId, project).catch((e) => (console.error('preview', e), null));
      shots = await screenshots(env, previewUrl);
    };
    await snap();

    // 🧐 Критик: код-ревью по ТЗ + смотрит на скриншоты, при серьёзных замечаниях — исправление
    if (cfg.criticEnabled) {
      await show(shots.length ? '🧐 Критик проверяет код и смотрит на скриншоты…' : '🧐 Критик проверяет код и дизайн…');
      try {
        const crit = await claude.critiqueProject(task, project, shots);
        await record(c, crit.usages);
        review = crit.result;
        const serious = review.issues.filter((i) => i.severity !== 'minor');
        const timeLeft = Date.now() - started < 7 * MIN; // не рискуем лимитом в 15 минут
        if (timeLeft && (review.score < cfg.projectFixThreshold || serious.length)) {
          const toFix = (serious.length ? serious : review.issues).slice(0, 12);
          await show(`🔧 Исправляю замечания критика (${toFix.length})…`);
          const fixTask =
            'Исправь замечания код-ревью, ничего не ломая:\n' +
            toFix.map((i, n) => `${n + 1}. [${i.severity}] ${i.file}: ${i.problem} → ${i.fix}`).join('\n') +
            `\n\nИсходное ТЗ:\n${task}`;
          out = await claude.buildProject(fixTask, project);
          await record(c, out.usages);
          project = out.result;
          fixed = toFix;
          await snap(); // новые скриншоты исправленной версии
        }
      } catch (e) {
        console.error('project critic error', e); // не критично — отдаём проект как есть
      }
    }

    const site = isStaticSite(project);
    const zip = makeZip(
      site ? { ...project, files: [...project.files, { path: 'КАК_РАЗМЕСТИТЬ.md', content: hostingGuideMd(previewUrl, cfg.siteDays, cfg.support) }] } : project,
    );
    stop();
    if (shots.length) {
      await tg
        .album(chatId, shots, `📸 <b>Так выглядит сайт</b> — на компьютере и на телефоне${previewUrl ? `\n🔗 Живое превью: ${previewUrl}` : ''}`)
        .catch((e) => console.error('album', e));
    }
    await tg.document(chatId, zip.bytes, zip.filename, {
      caption: `📦 <b>${escHtml(zip.filename)}</b> — ${zip.files.length} файл(ов)`,
      parse_mode: 'HTML',
    });
    const more = zip.files.length > 20 ? `\n…и ещё ${zip.files.length - 20}` : '';
    let criticPart = '';
    if (review) {
      criticPart = fixed.length
        ? `\n\n🧐 **Критик проверил черновик** (${review.score}/10) и нашёл замечания — они исправлены перед отправкой:\n`
        : `\n\n🧐 **Оценка критика: ${review.score}/10.** ${review.strengths}`;
      if (fixed.length) {
        criticPart +=
          fixed.slice(0, 6).map((i) => `• ${i.problem}`).join('\n') +
          (fixed.length > 6 ? `\n…и ещё ${fixed.length - 6}` : '');
      }
    }
    await sendLong(
      tg,
      chatId,
      `✅ **Готово!** ${project.summary}\n\n**Файлы:**\n${zip.files.slice(0, 20).map((f) => `• \`${f}\``).join('\n')}${more}\n\n**Как запустить:** ${project.run_instructions}${criticPart}` +
        (previewUrl ? `\n\n🔗 **Превью онлайн:** ${previewUrl} (работает ${cfg.siteDays} дней)` : '') +
        `\n\n_Напишите, что поправить — я доработаю этот проект._` +
        (cfg.support ? `\n\n🙋 Нужна помощь с установкой или размещением — пишите @${cfg.support}` : ''),
      {
        reply_markup: {
          inline_keyboard: [
            ...(previewUrl ? [[{ text: '🌐 Открыть сайт', url: previewUrl }]] : []),
            ...(site ? [[{ text: '🚀 Как разместить в интернете', callback_data: 'host_help' }]] : []),
            [{ text: '🆕 Новый проект', callback_data: 'new_project' }],
          ],
        },
      },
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

// ───────────────────────── Документы (навыки pptx / xlsx / docx / pdf) ─────────────────────────
async function runDoc(c, task, format, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const what = format ? DOC_FORMATS[format].label : 'документ';
  const status = await tg.send(chatId, `📄 Создаю ${what}… Обычно это 1–3 минуты.`);
  const stopAction = keepAction(tg, chatId, 'upload_document');
  const started = Date.now();
  const ticker = setInterval(() => {
    const sec = Math.round((Date.now() - started) / 1000);
    tg.edit(chatId, status.message_id, `📄 Создаю ${what}…\n⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  }, 15000);
  const stop = () => {
    clearInterval(ticker);
    stopAction();
  };
  try {
    const out = await claude.createDocument(task, format);
    await record(c, out.usages);
    stop();
    for (const f of out.result.files.slice(0, 5)) {
      const ext = f.name.split('.').pop().toLowerCase();
      await tg.document(chatId, f.bytes, f.name, { caption: `${DOC_FORMATS[ext]?.emoji ?? '📄'} ${f.name}` });
    }
    if (out.result.text) await sendLong(tg, chatId, `✅ ${out.result.text}`);
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('doc error', err);
    stop();
    await refund(env, cfg, userId, 'doc', source);
    await tg.edit(chatId, status.message_id, errorText(err));
  }
}
