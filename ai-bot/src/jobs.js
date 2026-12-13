// Тяжёлые задачи (ИИ, картинки, проекты, документы). Выполняются внутри Durable Object пользователя,
// у которого есть до 15 минут — сборка сайта с проверкой критиком не обрывается.
import Anthropic from '@anthropic-ai/sdk';
import { History, Requests, Users, Works } from './db.js';
import { tr } from './i18n.js';
import { canReserve, recordUsage, refund, reserve } from './limits.js';
import { DOC_FORMATS, RefusalError, makeClaude } from './claude.js';
import { makeTg, inline } from './telegram.js';
import { makeZip, serializeForMemory } from './zip.js';
import { mdToHtml, splitMarkdown } from './format.js';
import { HOST_STARS, offerKb } from './payments.js';
import { genRaster } from './images.js';
import { makeRecorder, saveExample } from './examples.js';
import { hostingGuideMd, isStaticSite, publishPreview, renderArt, screenshots } from './sites.js';

const MIN = 60 * 1000;
export function errorText(err, t = tr('uk')) {
  if (err instanceof RefusalError) return t('err_refusal');
  if (err instanceof Anthropic.RateLimitError) return t('err_rate');
  if (err instanceof Anthropic.AuthenticationError) return t('err_auth');
  if (err instanceof Anthropic.APIError && err.status === 529) return t('err_overload');
  if (err instanceof Anthropic.APIConnectionError) return t('err_conn');
  if (err instanceof SyntaxError) return t('err_broken');
  const m = String(err?.message ?? err);
  if (/neuron|daily free allocation|4006|capacity|AiError/i.test(m)) return t('err_gen');
  return t('err_generic');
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

function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
// Расход записывается автоматически в makeClaude(onUsage) после каждого ответа модели
const record = async () => {};
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function runJob(env, cfg, job) {
  const base = makeTg(cfg.telegramToken, cfg.telegramRoot);
  if (job.example == null) return runJobWith(env, cfg, job, base);
  // Пример: выполняем по-настоящему и запоминаем результат для всех следующих пользователей
  const tg = makeRecorder(base);
  await runJobWith(env, cfg, job, tg);
  const saved = await saveExample(env, job.example, job.kind, tg.rec, job.lang).catch((e) => (console.error('save example', e), false));
  if (saved) console.log('example saved', job.example);
  return saved;
}

async function runJobWith(env, cfg, job, tg) {
  const claude = makeClaude(cfg, (u) => recordUsage(env, cfg, job.userId, u));
  const lang = job.lang ?? (await Users.get(env, job.userId))?.lang ?? 'uk';
  const c = { env, cfg, tg, claude, userId: job.userId, chatId: job.chatId, lang, t: tr(lang), example: job.example != null };
  if (job.voiceFileId) {
    // 🎤 Голосовое → текст (Whisper), дальше как обычное сообщение
    const kindForRefund = job.kind === 'brief' ? 'chat' : job.kind;
    try {
      tg.action(job.chatId, 'typing');
      const audio = await tg.download(job.voiceFileId);
      const r = await env.AI.run(cfg.sttModel, { audio: bytesToB64(audio) });
      job.text = String(r?.text ?? '').trim().slice(0, cfg.maxInputChars);
    } catch (e) {
      console.error('stt error', e);
      job.text = '';
    }
    if (!job.text) {
      await refund(env, cfg, job.userId, kindForRefund, job.source);
      return tg.send(job.chatId, c.t('voice_fail'));
    }
    await tg.html(job.chatId, `🎤 <i>${escHtml(job.text.slice(0, 500))}</i>`).catch(() => {});
    await Requests.log(env, job.userId, kindForRefund, `[голосовое] ${job.text}`).catch(() => {});
  }
  if (job.kind === 'chat') return runChat(c, job);
  if (job.kind === 'brief') return runBrief(c, job);
  if (job.kind === 'image') return runImage(c, job.text, null, job.source, job.photoFileId, Boolean(job.redo || job.example != null));
  if (job.kind === 'project') return runProject(c, job.text, job.example == null, job.source);
  if (job.kind === 'doc') return runDoc(c, job.text, null, job.source);
}

async function chained(c, kind) {
  const user = await Users.get(c.env, c.userId);
  const r = await reserve(c.env, c.cfg, user, kind, { skipCooldown: true });
  if (!r.ok) await c.tg.send(c.chatId, r.reason, r.offer ? { reply_markup: offerKb(r.offer, c.lang) } : {});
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
    const history = job.example != null ? [] : await History.recent(env, userId, cfg.historyMessages);
    const out = await claude.chat(history, content);
    await record(c, out.usages);
    res = out.result;
    await History.add(env, userId, 'user', att.label ? `[Прислал ${att.label}] ${job.text}` : job.text);
  } catch (err) {
    console.error('chat error', err);
    stop();
    await refund(env, cfg, userId, 'chat', job.source);
    return tg.send(chatId, errorText(err, c.t));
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
  } else if (res.type === 'project' || res.type === 'doc') {
    // Не начинаем сразу: показываем карточку идеи с кнопкой «Делаем»
    const kind = res.type;
    await History.add(env, userId, 'assistant', `${res.text}\n[Предложил идею: ${res.task.slice(0, 500)}]`.trim());
    const brief = { kind, dialog: [{ r: 'u', t: job.text }], task: res.task, format: res.format || null, summary: res.task.slice(0, 700) };
    try {
      const out = await claude.ideaStudio(kind, [{ r: 'u', t: `${job.text}\n\n(Черновое ТЗ: ${res.task})` }]);
      await record(c, out.usages);
      Object.assign(brief, { summary: out.result.summary, task: out.result.task || res.task, format: out.result.format || brief.format });
    } catch (e) {
      console.error('idea card', e);
    }
    await Users.set(env, userId, 'brief', JSON.stringify({ ...brief, updatedAt: Date.now() }));
    await Users.set(env, userId, 'mode', kind); // следующие сообщения дополняют идею
    await sendIdeaCard(tg, chatId, brief, c.t);
  }
}

// ───────────────────────── Картинки: арт-директор → генерация вариантов → критик ─────────────────────────
async function runImage(c, request, ready, source, photoFileId = null, redo = false) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const t = c.t;
  const status = await tg.send(chatId, t(photoFileId ? 'img_photo' : 'img_plan'));
  const say = (t) => tg.edit(chatId, status.message_id, t);
  const stop = keepAction(tg, chatId, 'upload_photo');
  const desc = ready?.prompt ? `${request}\n\nПодробности: ${ready.prompt}` : request;
  try {
    let ref = photoFileId ? await tg.download(photoFileId) : null;
    let last = null;
    try {
      last = JSON.parse((await Users.get(env, userId)).last_image ?? 'null');
    } catch {}
    const recent = !redo && last?.result && Date.now() - (last.at ?? 0) < 6 * 60 * 60 * 1000 ? last : null;
    const planned = await claude.planImage(desc, Boolean(ref), recent?.text ?? null);
    const plan = planned.result;
    let baseText = String(request || desc);
    if (!ref && plan.edit_previous && recent) {
      // ✏️ Правка предыдущей картинки: берём её как основу
      ref = await tg.download(recent.result).catch(() => null);
      if (ref) {
        plan.technique = 'photo';
        baseText = `${recent.text}; правка: ${baseText}`;
        await say(t('img_edit'));
      }
    }
    let res = null;
    if (plan.technique === 'vector' && !ref) res = await vectorArt(c, desc, say);
    if (!res) {
      if (plan.technique === 'vector') {
        const p = await claude.improveImagePrompt(desc); // нужен английский промт для генератора
        await record(c, p.usages);
        plan.prompt = p.result.prompt;
      }
      try {
        res = await rasterArt(c, desc, plan, ref, say);
      } catch (e) {
        // Генератор недоступен (лимит/сбой) — рисуем кодом, если это не правка фото
        console.error('raster failed, fallback to vector', e);
        if (ref || plan.technique === 'vector') throw e;
        res = await vectorArt(c, desc, say);
        if (!res) throw e;
      }
    }
    stop();
    const caption = res.caption || plan.caption || ready?.caption;
    const sent = await tg.photo(chatId, res.image, 'image.jpg', {
      caption: `🖼 <b>${escHtml((caption || t('img_done')).slice(0, 700))}</b>${res.note ? `\n<i>${res.note}</i>` : ''}\n\n${t('img_footer')}\n⚡ <i>${escHtml(cfg.botName)}</i>`,
      parse_mode: 'HTML',
      reply_markup: inline([[[t('btn_redo'), 'redo_image']]]),
    });
    const resultId = sent?.photo?.at(-1)?.file_id ?? null;
    await Users.set(env, userId, 'last_image', JSON.stringify({ text: baseText.slice(0, 2000), photo: photoFileId, result: resultId, at: Date.now() }));
    if (resultId && !c.example) {
      await Works.add(env, userId, 'image', caption || baseText.slice(0, 80), { photo: resultId, prompt: baseText.slice(0, 2000) }).catch((e) => console.error('works', e));
    }
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('image error', err);
    stop();
    await refund(env, cfg, userId, 'image', source);
    await say(errorText(err, t));
  }
}

/** Нейросеть-генератор: 2 варианта параллельно → критик выбирает лучший → при необходимости ещё раунд. */
async function rasterArt(c, desc, plan, ref, say) {
  const { env, cfg, claude } = c;
  const t = c.t ?? tr('ru');
  let prompt = plan.prompt;
  let best = null;
  for (let round = 0; round < 2; round++) {
    await say(t(round ? 'img_variants2' : 'img_variants'));
    const settled = await Promise.allSettled([0, 1].map(() => genRaster(env, cfg, prompt, plan.aspect, ref)));
    const imgs = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (!imgs.length) {
      if (best) break;
      throw settled[0].reason ?? new Error('генератор не ответил');
    }
    if (!cfg.criticEnabled) return { image: imgs[0] };
    await say(t('img_compare'));
    let crit;
    try {
      const out = await claude.pickImage(desc, prompt, imgs);
      await record(c, out.usages);
      crit = out.result;
    } catch (e) {
      console.error('image critic error', e);
      best ??= { image: imgs[0], score: 0, round };
      break;
    }
    if (!best || crit.score > best.score) best = { image: imgs[crit.best], score: crit.score, round };
    if (crit.score >= cfg.imageRedoThreshold || !crit.improved_prompt) break;
    await say(t('img_not_ideal', crit.score, crit.problems).slice(0, 300));
    prompt = crit.improved_prompt;
  }
  return { image: best.image, note: best.round > 0 ? t('img_improved') : '' };
}

/** Рисование кодом (SVG/CSS → браузер): логотипы, постеры с текстом, инфографика. null — если браузер недоступен. */
async function vectorArt(c, desc, say) {
  const { env, cfg, claude } = c;
  const t = c.t ?? tr('ru');
  await say(t('img_vector'));
  let out = await claude.drawArt(desc);
  await record(c, out.usages);
  let art = out.result;
  let image = await renderArt(env, art);
  if (!image) return null;
  let improved = false;
  if (cfg.criticEnabled) {
    try {
      await say(t('img_check'));
      const crit = await claude.critiqueArt(desc, bytesToB64(image));
      await record(c, crit.usages);
      if (crit.result.score < cfg.imageRedoThreshold && crit.result.problems) {
        await say(t('img_fixing', crit.result.problems).slice(0, 300));
        out = await claude.drawArt(desc, { html: art.html, problems: crit.result.problems });
        await record(c, out.usages);
        const better = await renderArt(env, out.result);
        if (better) {
          art = out.result;
          image = better;
          improved = true;
        }
      }
    } catch (e) {
      console.error('vector critic error', e);
    }
  }
  return { image, caption: art.caption, note: improved ? t('img_improved') : '' };
}

// ───────────────────────── Бриф: уточняющие вопросы перед новым проектом ─────────────────────────
const IDEA_KINDS = new Set(['project', 'doc', 'image']);
export const ideaAsk = (t, kind) => t(`idea_ask_${IDEA_KINDS.has(kind) ? kind : 'project'}`);
const IDEA_TTL = 24 * 60 * 60 * 1000;

/** Карточка идеи с кнопкой запуска. */
export async function sendIdeaCard(tg, chatId, brief, t) {
  const go = t(`idea_go_${brief.kind}`);
  await tg.html(
    chatId,
    `📋 <b>${t(`idea_title_${brief.kind}`)}</b>\n<blockquote>${mdToHtml(brief.summary || '—')}</blockquote>\n${t('idea_footer', go)}`,
    { reply_markup: inline([[[go, 'idea_go']], [[t('idea_restart'), 'idea_reset']]]) },
  );
}

/** 💡 Студия идей: обсуждаем идею, работа стартует только по кнопке (или «делай»). */
async function runBrief(c, job) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const user = await Users.get(env, userId);
  let brief = null;
  try {
    brief = user.brief ? JSON.parse(user.brief) : null;
  } catch {}
  const kind = job.target ?? brief?.kind ?? 'project';
  if (!brief?.dialog || brief.kind !== kind || Date.now() - (brief.updatedAt ?? 0) > IDEA_TTL) brief = { kind, dialog: [] };
  const save = () => Users.set(env, userId, 'brief', JSON.stringify({ ...brief, updatedAt: Date.now() }));

  // Сразу проверяем, есть ли лимит на саму работу — чтобы не обсуждать впустую
  const avail = await canReserve(env, cfg, user, kind);
  if (!avail.ok) {
    await refund(env, cfg, userId, 'chat', job.source);
    return tg.send(chatId, avail.reason, avail.offer ? { reply_markup: offerKb(avail.offer, c.lang) } : {});
  }

  let start = Boolean(job.go);
  if (start) await refund(env, cfg, userId, 'chat', job.source); // нажатие кнопки не тратит сообщение
  if (start && !brief.task) {
    return tg.send(chatId, ideaAsk(c.t, kind));
  }
  if (!start) {
    if (!job.text) {
      await refund(env, cfg, userId, 'chat', job.source);
      return tg.send(chatId, ideaAsk(c.t, kind));
    }
    brief.dialog.push({ r: 'u', t: job.text });
    brief.dialog = brief.dialog.slice(-16);
    let recentImage = null;
    if (kind === 'image') {
      try {
        const last = JSON.parse(user.last_image ?? 'null');
        if (last?.result && Date.now() - (last.at ?? 0) < 6 * 60 * 60 * 1000) recentImage = last.text;
      } catch {}
    }
    const stop = keepAction(tg, chatId, 'typing');
    let r;
    try {
      const out = await claude.ideaStudio(kind, brief.dialog, recentImage);
      await record(c, out.usages);
      r = out.result;
    } catch (err) {
      console.error('idea error', err);
      stop();
      brief.dialog.pop();
      await refund(env, cfg, userId, 'chat', job.source);
      return tg.send(chatId, errorText(err, c.t));
    }
    stop();
    brief.dialog.push({ r: 'b', t: r.reply });
    Object.assign(brief, { summary: r.summary, task: r.task, format: r.format || null });
    await save();
    // Мелкая правка недавней картинки — без лишних вопросов
    if (r.start_now && kind === 'image' && recentImage) return startIdea(c, brief, job.text);
    if (r.start_now) {
      start = true;
      await sendLong(tg, chatId, `👌 ${r.reply}`);
    } else {
      await sendLong(tg, chatId, r.reply);
      return sendIdeaCard(tg, chatId, brief, c.t);
    }
  }
  return startIdea(c, brief);
}

/** Запуск работы по сформированной идее. */
async function startIdea(c, brief, editText = null) {
  const { env, userId, tg, chatId } = c;
  const src = await chained(c, brief.kind);
  if (!src) return; // идея сохранена — купит пакет и нажмёт кнопку снова
  await Users.set(env, userId, 'brief', null);
  if (brief.kind === 'project') return runProject(c, brief.task, false, src);
  if (brief.kind === 'doc') return runDoc(c, brief.task, brief.format, src);
  if (editText) return runImage(c, editText, null, src);
  await tg.action(chatId, 'upload_photo');
  return runImage(c, brief.task, null, src, null, true);
}

// ───────────────────────── Проекты + критик ─────────────────────────
async function runProject(c, task, continuePrevious, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const t = c.t;
  const user = await Users.get(env, userId);
  const previous = continuePrevious && user.last_project ? JSON.parse(user.last_project) : null;
  let stage = previous ? t('proj_improving', previous.project_name) : t('proj_designing');
  const status = await tg.send(chatId, `${stage}\n${t('proj_time')}`);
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
      await show(t('proj_shots'));
      previewUrl = await publishPreview(env, cfg, userId, project).catch((e) => (console.error('preview', e), null));
      shots = await screenshots(env, previewUrl);
    };
    await snap();

    // 🧐 Критик: код-ревью по ТЗ + смотрит на скриншоты, при серьёзных замечаниях — исправление
    if (cfg.criticEnabled) {
      await show(t(shots.length ? 'proj_critic_shots' : 'proj_critic'));
      try {
        const crit = await claude.critiqueProject(task, project, shots);
        await record(c, crit.usages);
        review = crit.result;
        const serious = review.issues.filter((i) => i.severity !== 'minor');
        const timeLeft = Date.now() - started < 5 * MIN; // исправление ≈ ещё одна сборка — не рискуем лимитом в 15 минут
        if (timeLeft && (review.score < cfg.projectFixThreshold || serious.length)) {
          const toFix = (serious.length ? serious : review.issues).slice(0, 12);
          await show(t('proj_fixing', toFix.length));
          const fixTask =
            'Исправь замечания код-ревью, ничего не ломая:\n' +
            toFix.map((i, n) => `${n + 1}. [${i.severity}] ${i.file}: ${i.problem} → ${i.fix}`).join('\n') +
            `\n\nИсходное ТЗ:\n${task}`;
          out = await claude.buildProject(fixTask, project);
          await record(c, out.usages);
          // Описание оставляем от исходной сборки — пользователю важно, что сделано, а не что исправил критик
          project = { ...out.result, summary: project.summary };
          fixed = toFix;
          await snap(); // новые скриншоты исправленной версии
        }
      } catch (e) {
        console.error('project critic error', e); // не критично — отдаём проект как есть
      }
    }

    const site = isStaticSite(project);
    const memory = serializeForMemory(project);
    const zip = makeZip(
      site ? { ...project, files: [...project.files, { path: t('host_md_name'), content: hostingGuideMd(c.lang, previewUrl, cfg.siteDays, cfg.support) }] } : project,
    );
    stop();
    if (shots.length) {
      await tg
        .album(chatId, shots, t('proj_album', previewUrl))
        .catch((e) => console.error('album', e));
    }
    const zipMsg = await tg.document(chatId, zip.bytes, zip.filename, {
      caption: `📦 <b>${escHtml(zip.filename)}</b>\n${t('proj_zip', zip.files.length, site)}`,
      parse_mode: 'HTML',
    });
    const shown = zip.files.slice(0, 8).map((f) => `\`${f}\``).join(' · ');
    const more = zip.files.length > 8 ? ` · ${t('proj_more', zip.files.length - 8)}` : '';
    let criticPart = '';
    if (review) {
      criticPart = fixed.length
        ? `\n\n${t('proj_critic_h')}\n${t('proj_critic_fixed', review.score)}\n` +
          fixed.slice(0, 5).map((i) => `- ${i.problem}`).join('\n') +
          (fixed.length > 5 ? `\n- ${t('proj_and_more', fixed.length - 5)}` : '')
        : `\n\n${t('proj_critic_h')}\n${t('proj_critic_ok', review.score, review.strengths)}`;
    }
    const next = memory ? (user.mode === 'project' || continuePrevious ? t('proj_next_write') : t('proj_next_btn')) : t('proj_too_big');
    const siteId = previewUrl?.match(/\/s\/([a-z0-9]+)\//)?.[1] ?? null;
    await sendLong(
      tg,
      chatId,
      `${t('proj_ready')}\n> ${project.summary.replace(/\n+/g, ' ')}` +
        (previewUrl ? `\n\n${t('proj_preview')} ${previewUrl}\n${t('proj_works_days', cfg.siteDays)}` : '') +
        `\n\n${t('proj_files')}\n${shown}${more}` +
        `\n\n${t('proj_run')}\n${project.run_instructions}` +
        criticPart +
        `\n\n${next}` +
        (cfg.support ? `\n${t('proj_help', cfg.support)}` : ''),
      {
        reply_markup: {
          inline_keyboard: [
            ...(previewUrl ? [[{ text: t('btn_open_site'), url: previewUrl }]] : []),
            ...(siteId ? [[{ text: t('btn_host_forever', HOST_STARS), callback_data: `host_buy:${siteId}` }]] : []),
            ...(site ? [[{ text: t('btn_how_host'), callback_data: 'host_help' }]] : []),
            ...(memory && user.mode !== 'project' ? [[{ text: t('btn_edit_project'), callback_data: 'edit_project' }]] : []),
            [{ text: t('btn_new_project'), callback_data: 'new_project' }],
          ],
        },
      },
    );
    if (memory) await Users.set(env, userId, 'last_project', memory);
    if (!c.example) {
      const data = { name: project.project_name, site: siteId, zip: zipMsg?.document?.file_id ?? null, memory: memory && memory.length < 300_000 ? memory : null };
      await Works.add(env, userId, 'site', project.project_name, data).catch((e) => console.error('works', e));
    }
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('project error', err);
    stop();
    await refund(env, cfg, userId, 'project', source);
    await tg.edit(chatId, status.message_id, errorText(err, t));
  }
}

// ───────────────────────── Документы (навыки pptx / xlsx / docx / pdf) ─────────────────────────
async function runDoc(c, task, format, source) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const t = c.t;
  const what = t(DOC_FORMATS[format] ? `doc_${format}` : 'doc_any');
  const status = await tg.send(chatId, t('doc_creating', what));
  const stopAction = keepAction(tg, chatId, 'upload_document');
  const started = Date.now();
  const ticker = setInterval(() => {
    const sec = Math.round((Date.now() - started) / 1000);
    tg.edit(chatId, status.message_id, `${t('doc_creating_t', what)}\n⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  }, 15000);
  const stop = () => {
    clearInterval(ticker);
    stopAction();
  };
  try {
    const out = await claude.createDocument(task, format);
    await record(c, out.usages);
    stop();
    const saved = [];
    for (const f of out.result.files.slice(0, 5)) {
      const ext = f.name.split('.').pop().toLowerCase();
      const m = await tg.document(chatId, f.bytes, f.name, { caption: `${DOC_FORMATS[ext]?.emoji ?? '📄'} ${f.name}` });
      if (m?.document?.file_id) saved.push({ id: m.document.file_id, name: f.name });
    }
    if (saved.length && !c.example) {
      await Works.add(env, userId, 'doc', saved.map((f) => f.name).join(', '), { files: saved }).catch((e) => console.error('works', e));
    }
    if (out.result.text) await sendLong(tg, chatId, `✅ ${out.result.text}`);
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('doc error', err);
    stop();
    await refund(env, cfg, userId, 'doc', source);
    await tg.edit(chatId, status.message_id, errorText(err, t));
  }
}

/** Тест конвейера картинок без Telegram (для /shot?pipe=...). → { image, plan, note, usages } */
export async function testImagePipeline(env, cfg, request) {
  const usages = [];
  const c = { env, cfg, claude: makeClaude(cfg, (u) => usages.push(u)), userId: null, usages, log: [], t: tr('ru') };
  const say = async (t) => c.log.push(t);
  const planned = await c.claude.planImage(request, false);
  const plan = planned.result;
  let res = plan.technique === 'vector' ? await vectorArt(c, request, say) : null;
  if (!res) res = await rasterArt(c, request, plan, null, say);
  return { image: res.image, plan, note: res.note, log: c.log, usages: c.usages };
}
