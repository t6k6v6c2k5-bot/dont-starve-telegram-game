// Тяжёлые задачи (ИИ, картинки, проекты, документы). Выполняются внутри Durable Object пользователя,
// у которого есть до 15 минут — сборка сайта с проверкой критиком не обрывается.
import Anthropic from '@anthropic-ai/sdk';
import { History, Requests, Users } from './db.js';
import { canReserve, recordUsage, refund, reserve } from './limits.js';
import { DOC_FORMATS, RefusalError, makeClaude } from './claude.js';
import { makeTg, inline } from './telegram.js';
import { makeZip, serializeForMemory } from './zip.js';
import { mdToHtml, splitMarkdown } from './format.js';
import { offerKb } from './payments.js';
import { genRaster } from './images.js';
import { makeRecorder, saveExample } from './examples.js';
import { hostingGuideMd, isStaticSite, publishPreview, renderArt, screenshots } from './sites.js';

const MIN = 60 * 1000;
const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

export function errorText(err) {
  if (err instanceof RefusalError) return '🙅 Я не могу помочь с этим запросом. Попробуйте что-нибудь другое.';
  if (err instanceof Anthropic.RateLimitError) return '🚦 Сейчас слишком много запросов. Попробуйте через минуту.';
  if (err instanceof Anthropic.AuthenticationError) return '🔑 Ошибка ключа ИИ. Сообщите администратору.';
  if (err instanceof Anthropic.APIError && err.status === 529) return '🔥 Сервис перегружен, попробуйте чуть позже.';
  if (err instanceof Anthropic.APIConnectionError) return '📡 Не удалось связаться с ИИ. Попробуйте ещё раз.';
  if (err instanceof SyntaxError) return '⚠️ ИИ вернул повреждённый ответ. Попробуйте ещё раз — попытка не списана.';
  const m = String(err?.message ?? err);
  if (/neuron|daily free allocation|4006|capacity|AiError/i.test(m)) return '🎨 Генератор картинок сейчас перегружен. Попробуйте через несколько минут — попытка не списана.';
  return '⚠️ Не получилось выполнить запрос. Попробуйте ещё раз или переформулируйте — попытка не списана.';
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
  const saved = await saveExample(env, job.example, job.kind, tg.rec).catch((e) => (console.error('save example', e), false));
  if (saved) console.log('example saved', job.example);
  return saved;
}

async function runJobWith(env, cfg, job, tg) {
  const claude = makeClaude(cfg, (u) => recordUsage(env, cfg, job.userId, u));
  const c = { env, cfg, tg, claude, userId: job.userId, chatId: job.chatId };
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
      return tg.send(job.chatId, '🎤 Не удалось разобрать голосовое. Попробуйте ещё раз или напишите текстом.');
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
    const history = job.example != null ? [] : await History.recent(env, userId, cfg.historyMessages);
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
    await sendIdeaCard(tg, chatId, brief);
  }
}

// ───────────────────────── Картинки: арт-директор → генерация вариантов → критик ─────────────────────────
async function runImage(c, request, ready, source, photoFileId = null, redo = false) {
  const { env, cfg, tg, claude, userId, chatId } = c;
  const status = await tg.send(chatId, photoFileId ? '🎨 Беру ваше фото в работу…' : '🎨 Арт-директор продумывает картинку…');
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
        await say('✏️ Вношу правки в прошлую картинку…');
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
      caption: `🖼 <b>${escHtml((caption || 'Готово!').slice(0, 700))}</b>${res.note ? `\n<i>${res.note}</i>` : ''}\n\n✏️ Напишите правку — или нажмите «Ещё вариант»\n⚡ <i>${escHtml(cfg.botName)}</i>`,
      parse_mode: 'HTML',
      reply_markup: inline([[['🔁 Ещё вариант', 'redo_image']]]),
    });
    await Users.set(
      env,
      userId,
      'last_image',
      JSON.stringify({ text: baseText.slice(0, 2000), photo: photoFileId, result: sent?.photo?.at(-1)?.file_id ?? null, at: Date.now() }),
    );
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('image error', err);
    stop();
    await refund(env, cfg, userId, 'image', source);
    await say(errorText(err));
  }
}

/** Нейросеть-генератор: 2 варианта параллельно → критик выбирает лучший → при необходимости ещё раунд. */
async function rasterArt(c, desc, plan, ref, say) {
  const { env, cfg, claude } = c;
  let prompt = plan.prompt;
  let best = null;
  for (let round = 0; round < 2; round++) {
    await say(round ? '🎨 Рисую улучшенные варианты…' : '🎨 Рисую несколько вариантов…');
    const settled = await Promise.allSettled([0, 1].map(() => genRaster(env, cfg, prompt, plan.aspect, ref)));
    const imgs = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (!imgs.length) {
      if (best) break;
      throw settled[0].reason ?? new Error('генератор не ответил');
    }
    if (!cfg.criticEnabled) return { image: imgs[0] };
    await say('🧐 Арт-директор сравнивает варианты…');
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
    await say(`🔧 Не идеально (${crit.score}/10): ${crit.problems}`.slice(0, 300));
    prompt = crit.improved_prompt;
  }
  return { image: best.image, note: best.round > 0 ? '✨ Доработано арт-директором' : '' };
}

/** Рисование кодом (SVG/CSS → браузер): логотипы, постеры с текстом, инфографика. null — если браузер недоступен. */
async function vectorArt(c, desc, say) {
  const { env, cfg, claude } = c;
  await say('✍️ Рисую векторную графику… (1–2 минуты)');
  let out = await claude.drawArt(desc);
  await record(c, out.usages);
  let art = out.result;
  let image = await renderArt(env, art);
  if (!image) return null;
  let improved = false;
  if (cfg.criticEnabled) {
    try {
      await say('🧐 Арт-директор проверяет результат…');
      const crit = await claude.critiqueArt(desc, bytesToB64(image));
      await record(c, crit.usages);
      if (crit.result.score < cfg.imageRedoThreshold && crit.result.problems) {
        await say(`🔧 Дорабатываю: ${crit.result.problems}`.slice(0, 300));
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
  return { image, caption: art.caption, note: improved ? '✨ Доработано арт-директором' : '' };
}

// ───────────────────────── Бриф: уточняющие вопросы перед новым проектом ─────────────────────────
export const IDEA_UI = {
  project: { title: 'Идея сайта', go: '🚀 Делаем сайт', ask: '💻 Расскажите, какой сайт нужен — например: «сайт для СТО в Киеве».' },
  doc: { title: 'Идея документа', go: '📄 Делаем документ', ask: '📄 Расскажите, какой документ нужен — например: «презентация для инвесторов».' },
  image: { title: 'Идея картинки', go: '🎨 Рисуем', ask: '🎨 Опишите, что нарисовать.' },
};
const IDEA_TTL = 24 * 60 * 60 * 1000;

/** Карточка идеи с кнопкой запуска. */
export async function sendIdeaCard(tg, chatId, brief) {
  const ui = IDEA_UI[brief.kind];
  await tg.html(
    chatId,
    `📋 <b>${ui.title}</b>\n<blockquote>${mdToHtml(brief.summary || '—')}</blockquote>\n<i>Пишите, что добавить или изменить, — или жмите «${ui.go}».</i>`,
    { reply_markup: inline([[[ui.go, 'idea_go']], [['🔄 Начать заново', 'idea_reset']]]) },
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
    return tg.send(chatId, avail.reason, avail.offer ? { reply_markup: offerKb(avail.offer) } : {});
  }

  let start = Boolean(job.go);
  if (start) await refund(env, cfg, userId, 'chat', job.source); // нажатие кнопки не тратит сообщение
  if (start && !brief.task) {
    return tg.send(chatId, IDEA_UI[kind].ask);
  }
  if (!start) {
    if (!job.text) {
      await refund(env, cfg, userId, 'chat', job.source);
      return tg.send(chatId, IDEA_UI[kind].ask);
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
      return tg.send(chatId, errorText(err));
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
      return sendIdeaCard(tg, chatId, brief);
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
        const timeLeft = Date.now() - started < 5 * MIN; // исправление ≈ ещё одна сборка — не рискуем лимитом в 15 минут
        if (timeLeft && (review.score < cfg.projectFixThreshold || serious.length)) {
          const toFix = (serious.length ? serious : review.issues).slice(0, 12);
          await show(`🔧 Исправляю замечания критика (${toFix.length})…`);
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
      site ? { ...project, files: [...project.files, { path: 'КАК_РАЗМЕСТИТЬ.md', content: hostingGuideMd(previewUrl, cfg.siteDays, cfg.support) }] } : project,
    );
    stop();
    if (shots.length) {
      await tg
        .album(chatId, shots, `📸 <b>Так выглядит сайт</b> — на компьютере и на телефоне${previewUrl ? `\n🔗 Живое превью: ${previewUrl}` : ''}`)
        .catch((e) => console.error('album', e));
    }
    await tg.document(chatId, zip.bytes, zip.filename, {
      caption: `📦 <b>${escHtml(zip.filename)}</b>\n${zip.files.length} ${plural(zip.files.length, 'файл', 'файла', 'файлов')}${site ? ' · распакуйте и откройте <code>index.html</code>' : ''}`,
      parse_mode: 'HTML',
    });
    const shown = zip.files.slice(0, 8).map((f) => `\`${f}\``).join(' · ');
    const more = zip.files.length > 8 ? ` · …ещё ${zip.files.length - 8}` : '';
    let criticPart = '';
    if (review) {
      criticPart = fixed.length
        ? `\n\n## 🧐 Проверка критика\nЧерновик получил **${review.score}/10** — замечания исправлены перед отправкой:\n` +
          fixed.slice(0, 5).map((i) => `- ${i.problem}`).join('\n') +
          (fixed.length > 5 ? `\n- …и ещё ${fixed.length - 5}` : '')
        : `\n\n## 🧐 Проверка критика\nОценка **${review.score}/10** — ${review.strengths}`;
    }
    const next = memory
      ? user.mode === 'project' || continuePrevious
        ? '✏️ Напишите, что поправить, — я доработаю этот проект.'
        : '✏️ Чтобы внести правки, нажмите «Доработать проект».'
      : '⚠️ Проект слишком большой для доработки по сообщениям — опишите правки как новый проект.';
    await sendLong(
      tg,
      chatId,
      `✅ **Готово!**\n> ${project.summary.replace(/\n+/g, ' ')}` +
        (previewUrl ? `\n\n🔗 **Превью:** ${previewUrl}\n_Работает ${cfg.siteDays} дней_` : '') +
        `\n\n## 📁 Файлы\n${shown}${more}` +
        `\n\n## ▶️ Как запустить\n${project.run_instructions}` +
        criticPart +
        `\n\n${next}` +
        (cfg.support ? `\n🙋 Помощь с размещением — @${cfg.support}` : ''),
      {
        reply_markup: {
          inline_keyboard: [
            ...(previewUrl ? [[{ text: '🌐 Открыть сайт', url: previewUrl }]] : []),
            ...(site ? [[{ text: '🚀 Как разместить в интернете', callback_data: 'host_help' }]] : []),
            ...(memory && user.mode !== 'project' ? [[{ text: '✏️ Доработать проект', callback_data: 'edit_project' }]] : []),
            [{ text: '🆕 Новый проект', callback_data: 'new_project' }],
          ],
        },
      },
    );
    if (memory) await Users.set(env, userId, 'last_project', memory);
    await tg.del(chatId, status.message_id);
  } catch (err) {
    console.error('project error', err);
    stop();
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

/** Тест конвейера картинок без Telegram (для /shot?pipe=...). → { image, plan, note, usages } */
export async function testImagePipeline(env, cfg, request) {
  const usages = [];
  const c = { env, cfg, claude: makeClaude(cfg, (u) => usages.push(u)), userId: null, usages, log: [] };
  const say = async (t) => c.log.push(t);
  const planned = await c.claude.planImage(request, false);
  const plan = planned.result;
  let res = plan.technique === 'vector' ? await vectorArt(c, request, say) : null;
  if (!res) res = await rasterArt(c, request, plan, null, say);
  return { image: res.image, plan, note: res.note, log: c.log, usages: c.usages };
}
