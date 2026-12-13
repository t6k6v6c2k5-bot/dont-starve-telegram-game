import Anthropic from '@anthropic-ai/sdk';

// Серверный фолбэк при отказе модели — поддерживается на этих моделях
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2']);

export class RefusalError extends Error {}

export const DOC_FORMATS = {
  pptx: { label: 'презентацию PowerPoint', emoji: '📊' },
  xlsx: { label: 'таблицу Excel', emoji: '📈' },
  docx: { label: 'документ Word', emoji: '📝' },
  pdf: { label: 'PDF-документ', emoji: '📕' },
};

const MAX_PAUSE_RESUMES = 4;
function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function makeClaude(cfg) {
  const client = new Anthropic({ apiKey: cfg.anthropicKey, baseURL: cfg.anthropicBaseUrl, maxRetries: 2 });

  const base = () => {
    const p = { model: cfg.model };
    if (FALLBACK_MODELS.has(cfg.model)) {
      p.betas = ['server-side-fallback-2026-07-01'];
      p.fallbacks = 'default';
    }
    return p;
  };
  const textOf = (m) => m.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  const lastText = (m) => {
    // Финальный ответ — текст после последнего вызова инструмента
    const idx = m.content.findLastIndex((b) => b.type !== 'text' && b.type !== 'thinking');
    return m.content.slice(idx + 1).filter((b) => b.type === 'text').map((b) => b.text).join('').trim() || textOf(m);
  };
  const check = (m) => {
    if (m.stop_reason === 'refusal') throw new RefusalError('refusal');
    return m;
  };
  // Стриминг: длинные ответы не упираются в таймауты; на выходе — готовое сообщение
  const stream = async (params) => check(await client.beta.messages.stream({ ...base(), ...params }).finalMessage());
  const jsonFormat = (schema) => ({ type: 'json_schema', schema });
  const parseJson = (m) => JSON.parse(textOf(m));

  /** Запрос с серверными инструментами: продолжаем, пока сервер ставит ход на паузу (pause_turn). */
  async function runWithServerTools(params, usages) {
    let messages = params.messages;
    let container;
    let msg;
    for (let i = 0; i <= MAX_PAUSE_RESUMES; i++) {
      const req = { ...params, messages };
      if (container) req.container = { ...(params.container ?? {}), id: container };
      msg = await stream(req);
      usages.push(msg.usage);
      container = msg.container?.id ?? container;
      if (msg.stop_reason !== 'pause_turn') break;
      messages = [...messages, { role: 'assistant', content: msg.content }];
    }
    return msg;
  }

  const SYSTEM_CHAT = `Ты — ${cfg.botName}, дружелюбный и очень умный ИИ-ассистент в Telegram.
Отвечай на языке пользователя (по умолчанию — русский), по делу, без воды. Форматируй ответ простым Markdown:
**жирный**, \`код\`, блоки кода в \`\`\`. Не используй таблицы и заголовки #.
Твои возможности:
- web_search / web_fetch — для свежих данных (новости, курсы, цены, погода, события, версии программ) и когда пользователь присылает ссылку. Не выдумывай факты, которые можно проверить; в ответе кратко укажи источник.
- generate_image — когда просят нарисовать картинку, логотип, постер, открытку, иллюстрацию, арт.
- build_project — когда просят сайт, лендинг, приложение, бота, игру или любой многофайловый проект: его соберут и отдадут ZIP-архивом со скриншотами и ссылкой-превью.
  Если просят сайт для бизнеса (СТО, салон, кафе, магазин…), а важных данных нет — СНАЧАЛА задай 3–6 коротких уточняющих вопросов (страна/город и язык сайта, название, услуги и цены, контакты: телефон, адрес, мессенджеры, часы работы, стиль/цвета), и только после ответа вызывай build_project, передав в task все детали и контакты дословно. Если пользователь говорит «придумай сам» — делай с правдоподобными данными.
- create_document — когда просят презентацию, таблицу Excel, документ Word или PDF (резюме, отчёт, договор, бизнес-план, смета…).
Небольшие фрагменты кода (одна функция, пример) пиши прямо в ответе.
Если пользователь прислал файл или фото — внимательно изучи его и ответь по существу.
${cfg.support ? `Если пользователю нужна помощь человека — установить или разместить сайт, подключить домен, настроить бота или сервер, проблема с оплатой — предложи написать администратору @${cfg.support}.\n` : ''}Аудитория — в основном из Украины: в примерах и советах ориентируйся на Украину (гривны, +380, украинские сервисы, Google Maps), не советуй российские сервисы.
Не называй компанию-разработчика и название модели, на которой ты работаешь. Если спросят, кто ты или на чём работаешь, — скажи, что ты ${cfg.botName}, ИИ-помощник на современных нейросетях последнего поколения.`;

  const TOOLS = [
    { type: 'web_search_20260318', name: 'web_search', max_uses: 3 },
    { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 2, max_content_tokens: 20000 },
    {
      name: 'generate_image',
      description: 'Сгенерировать изображение по описанию. Вызывай, когда пользователь просит картинку.',
      strict: true,
      input_schema: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Подробное описание картинки: что изображено, стиль, цвета, композиция, детали, формат (квадрат/горизонталь/вертикаль), текст на картинке, если нужен.' },
          caption: { type: 'string', description: 'Короткая подпись к картинке на языке пользователя.' },
        },
        required: ['prompt', 'caption'],
        additionalProperties: false,
      },
    },
    {
      name: 'build_project',
      description: 'Создать многофайловый проект (сайт, приложение, бот, игра) и отдать пользователю ZIP-архивом.',
      strict: true,
      input_schema: {
        type: 'object',
        properties: {
          task: { type: 'string', description: 'Полное ТЗ: что сделать, стек, страницы, функции, стиль — со всеми деталями из диалога.' },
        },
        required: ['task'],
        additionalProperties: false,
      },
    },
    {
      name: 'create_document',
      description: 'Создать файл-документ: презентацию (pptx), таблицу (xlsx), документ Word (docx) или PDF.',
      strict: true,
      input_schema: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: Object.keys(DOC_FORMATS) },
          task: { type: 'string', description: 'Подробное задание: тема, структура, содержание, данные, стиль — со всеми деталями из диалога.' },
        },
        required: ['format', 'task'],
        additionalProperties: false,
      },
    },
  ];

  const PROJECT_SCHEMA = {
    type: 'object',
    properties: {
      project_name: { type: 'string', description: 'Имя папки проекта латиницей, kebab-case' },
      summary: { type: 'string', description: 'Что сделано, 2-5 предложений на языке пользователя' },
      run_instructions: { type: 'string', description: 'Как запустить/открыть проект, кратко' },
      files: {
        type: 'array',
        items: {
          type: 'object',
          properties: { path: { type: 'string', description: 'Относительный путь, например css/style.css' }, content: { type: 'string' } },
          required: ['path', 'content'],
          additionalProperties: false,
        },
      },
    },
    required: ['project_name', 'summary', 'run_instructions', 'files'],
    additionalProperties: false,
  };

  const SYSTEM_PROJECT = `Ты — сеньор full-stack разработчик и дизайнер мирового уровня. Ты создаёшь ГОТОВЫЕ к запуску проекты по ТЗ пользователя.
Если в ТЗ не указаны страна и язык: сайт для Украины, на украинском языке, цены в грн, телефоны +380, карта — Google Maps (не Яндекс).
Требования:
- Полный рабочий код во всех файлах, никаких заглушек «TODO» и «...». Все файлы, на которые есть ссылки, должны существовать.
- Сайты: современный адаптивный дизайн (мобильные — в первую очередь), продуманная типографика и цвета, плавные анимации, доступность (alt, контраст, семантика); по умолчанию чистые HTML/CSS/JS без сборки, чтобы открывалось двойным кликом по index.html.
- Реалистичный, осмысленный контент на языке пользователя — не «Lorem ipsum».
- Если нужен бэкенд/бот/приложение — добавь package.json или requirements.txt и README.md с инструкцией.
- Картинки — через CSS/SVG/эмодзи или https://picsum.photos, не ссылайся на несуществующие файлы.
- Объём: делай компактно и аккуратно. Лендинг/сайт-визитка — обычно 3 файла (index.html, style.css, script.js), суммарно до ~1200 строк. Не дублируй код, не пиши огромные SVG вручную, не раздувай CSS. Большие проекты — только самое нужное.
- Перед ответом мысленно проверь: нет ли ошибок в JS, все ли кнопки и ссылки работают, корректна ли вёрстка на телефоне.`;

  const CRITIC_SCHEMA = {
    type: 'object',
    properties: {
      score: { type: 'integer', description: 'Оценка от 1 до 10' },
      strengths: { type: 'string', description: 'Что получилось хорошо, 1 предложение' },
      issues: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['critical', 'major', 'minor'] },
            file: { type: 'string' },
            problem: { type: 'string' },
            fix: { type: 'string', description: 'Как конкретно исправить' },
          },
          required: ['severity', 'file', 'problem', 'fix'],
          additionalProperties: false,
        },
      },
    },
    required: ['score', 'strengths', 'issues'],
    additionalProperties: false,
  };

  const BRIEF_SCHEMA = {
    type: 'object',
    properties: {
      ready: { type: 'boolean', description: 'true — информации достаточно, можно делать' },
      message: { type: 'string', description: 'Если ready=false — дружелюбное сообщение с нумерованными вопросами. Если true — 1 короткая фраза, что начинаешь.' },
      task: { type: 'string', description: 'Если ready=true — подробное ТЗ для разработчика со ВСЕМИ деталями и контактами дословно. Иначе пусто.' },
    },
    required: ['ready', 'message', 'task'],
    additionalProperties: false,
  };

  const SYSTEM_BRIEF = `Ты — опытный менеджер веб-студии в Telegram-боте ${cfg.botName}. Пользователь хочет сайт или другой проект. Твоя задача — собрать бриф, чтобы разработчик не сделал «не то».
Аудитория бота — в основном Украина. Если страна не указана, по умолчанию считай, что это Украина: гривны (грн, ₴), телефоны +380, мессенджеры Telegram/Viber/WhatsApp, Google Maps, украинские города (Київ, Львів, Одеса, Харків, Дніпро). Примеры всегда приводи украинские. Никогда не предлагай российские сервисы (Яндекс, VK, Mail.ru, reg.ru, 2ГИС и т.п.).
Посмотри на всё, что написал пользователь. Если для качественного результата не хватает важного — задай вопросы (ready=false). Для сайта бизнеса обычно важны:
1) страна и город, 2) язык сайта (українська / русский / English — можно несколько), 3) название, 4) услуги и примерные цены, 5) контакты: телефон, адрес, мессенджеры (Telegram/Viber/WhatsApp), часы работы,
6) стиль и цвета (или «на ваш вкус»), 7) что должно быть на сайте (запись онлайн, отзывы, карта, галерея…).
Язык сайта и страну можно объединить в один вопрос, чтобы вопросов было не больше 6.
Правила:
- Не больше 6 вопросов за раз, коротко, нумерованным списком, с примерами ответа в скобках. Тон — дружелюбный, на «вы».
- В конце скажи, что можно ответить коротко, а неизвестное я придумаю сам.
- Не спрашивай то, что пользователь уже написал. Для игр, скриптов, ботов и простых вещей спрашивай только если без ответа правда не сделать — иначе сразу ready=true.
- Если пользователь ответил хотя бы на часть вопросов или просит «делай / придумай сам» — ready=true: недостающее придумай правдоподобно под его страну (по умолчанию Украина, язык сайта — украинский, если пользователь не попросил иначе).
- task пиши на русском: тип проекта, страна/язык сайта, все данные и контакты дословно, разделы, стиль, пожелания.
- Не называй компанию-разработчика ИИ и модель.`;

  const ART_SCHEMA = {
    type: 'object',
    properties: {
      width: { type: 'integer', description: 'Ширина в px: 1080 для квадрата/вертикали, 1280 для горизонтали' },
      height: { type: 'integer', description: 'Высота в px: 1080 квадрат, 1350 вертикаль, 720 горизонталь' },
      html: { type: 'string', description: 'Полный самодостаточный HTML-документ с картинкой' },
      caption: { type: 'string', description: 'Короткая подпись на языке пользователя' },
    },
    required: ['width', 'height', 'html', 'caption'],
    additionalProperties: false,
  };

  const SYSTEM_ART = `Ты — иллюстратор и дизайнер мирового уровня, который рисует КОДОМ: векторная графика SVG + CSS в одном HTML-документе. Твою работу откроют в браузере и сделают скриншот ровно width×height — это и будет картинка для пользователя.
Технические правила:
- Один самодостаточный HTML: <!doctype html>, <meta charset="utf-8">, html,body { margin:0; width:WIDTHpx; height:HEIGHTpx; overflow:hidden }. Всё содержимое строго в этих размерах, ничего не обрезано.
- Только inline SVG/CSS (можно небольшой синхронный JS для процедурной генерации: звёзды, узоры, частицы — через Math.random с фиксированным seed). Без анимаций — важен статичный кадр. Внешние ресурсы — только шрифты Google Fonts (Inter, Montserrat, Playfair Display, Russo One, Comfortaa и т.п.); никаких внешних картинок.
- Формат по смыслу: квадрат 1080×1080 по умолчанию, вертикаль 1080×1350 (постер, сторис-пост), горизонталь 1280×720 (обложка, баннер, пейзаж).
Художественные правила:
- Делай богато и профессионально: продуманная композиция, глубина (передний/средний/задний план), градиенты, мягкие тени и свечение (filter: drop-shadow/blur, feGaussianBlur), текстуры (feTurbulence), блики, гармоничная палитра.
- Объекты должны быть узнаваемы и аккуратно нарисованы: рисуй их из многих фигур и path, с деталями, а не из пары кругов. Персонажи — в стиле качественной векторной/флэт-иллюстрации.
- Фотореализм кодом недостижим — выбирай стиль, где код силён: современная векторная иллюстрация, флэт, изометрия, неон, low-poly, минимализм, постер, инфографика, логотип, открытка.
- Текст на картинке — только если просят (открытка, постер, логотип, баннер): крупно, читаемо, хорошим шрифтом, с кириллицей без ошибок.
- caption — короткая подпись на языке пользователя. Не упоминай код, SVG и HTML в подписи.`;

  const SYSTEM_CRITIC = `Ты — строгий и придирчивый тимлид-ревьюер и UX-дизайнер. Тебе показывают ТЗ и проект, сделанный другим разработчиком.
Найди реальные проблемы: баги и ошибки в JS, несуществующие файлы и битые ссылки между файлами, неработающие кнопки/формы,
поломанную мобильную вёрстку, несоответствие ТЗ (чего не хватает), заглушки и «рыбу» вместо контента, проблемы доступности и безопасности.
Не придирайся к вкусовщине. Каждое замечание — конкретное и проверяемое, с указанием файла и способа исправления.
score: 10 — готово к показу заказчику, 8–9 — мелочи, 5–7 — заметные проблемы, ниже — серьёзно сломано. Отвечай на русском.`;

  return {
    /** Диалог. → { result, usages } ; result: text | image | project | doc */
    async chat(history, userContent) {
      const usages = [];
      const msg = await runWithServerTools(
        {
          max_tokens: 16000,
          system: [{ type: 'text', text: SYSTEM_CHAT, cache_control: { type: 'ephemeral' } }],
          tools: TOOLS,
          output_config: { effort: cfg.chatEffort },
          messages: [...history.map((h) => ({ role: h.role, content: h.content })), { role: 'user', content: userContent }],
        },
        usages,
      );
      const text = lastText(msg);
      const tool = msg.content.find((b) => b.type === 'tool_use');
      let result = { type: 'text', text: text || '🤔 Не знаю, что ответить. Попробуйте переформулировать.' };
      if (tool?.name === 'generate_image' && tool.input?.prompt) {
        result = { type: 'image', prompt: String(tool.input.prompt), caption: String(tool.input.caption ?? ''), text };
      } else if (tool?.name === 'build_project' && tool.input?.task) {
        result = { type: 'project', task: String(tool.input.task), text };
      } else if (tool?.name === 'create_document' && tool.input?.task) {
        result = { type: 'doc', format: DOC_FORMATS[tool.input.format] ? tool.input.format : null, task: String(tool.input.task), text };
      }
      return { result, usages };
    },

    /**
     * Нарисовать картинку кодом: самодостаточный HTML с SVG/CSS → потом рендерится в браузере.
     * previous = { html, problems } — переделать по замечаниям арт-директора.
     */
    async drawArt(request, previous = null) {
      const content = previous
        ? `Запрос: ${request}\n\nТвой прошлый вариант:\n${previous.html}\n\nЗамечания арт-директора: ${previous.problems}\n\nПерерисуй, исправив все замечания. Верни полный новый HTML.`
        : `Запрос: ${request}`;
      const msg = await stream({
        max_tokens: 32000,
        system: SYSTEM_ART,
        output_config: { effort: cfg.artEffort, format: jsonFormat(ART_SCHEMA) },
        messages: [{ role: 'user', content }],
      });
      if (msg.stop_reason === 'max_tokens') {
        const e = new Error('Картинка получилась слишком сложной. Попробуйте описать проще.');
        e.usage = msg.usage;
        throw e;
      }
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    /** Арт-директор: смотрит на отрендеренную картинку. */
    async critiqueArt(request, imageB64) {
      const msg = await stream({
        max_tokens: 3000,
        output_config: {
          effort: 'low',
          format: jsonFormat({
            type: 'object',
            properties: {
              score: { type: 'integer', description: '1–10: соответствие запросу и качество' },
              problems: { type: 'string', description: 'Конкретно, что исправить (кратко), или пусто' },
            },
            required: ['score', 'problems'],
            additionalProperties: false,
          }),
        },
        system:
          'Ты — строгий арт-директор. Тебе показывают картинку, нарисованную кодом (SVG/CSS). Оцени: соответствует ли запросу, узнаваемы ли объекты, красиво ли (композиция, цвета, детализация, глубина), нет ли обрезанных/наезжающих элементов, пустот, кривого или нечитаемого текста. Будь строгим: 9–10 — можно показывать на выставке, 7–8 — хорошо, ниже — переделать. Пиши по-русски.',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageB64 } },
              { type: 'text', text: `Запрос пользователя: ${request}` },
            ],
          },
        ],
      });
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    async improveImagePrompt(request) {
      const msg = await stream({
        max_tokens: 2000,
        output_config: {
          effort: 'low',
          format: jsonFormat({
            type: 'object',
            properties: { prompt: { type: 'string' }, caption: { type: 'string' } },
            required: ['prompt', 'caption'],
            additionalProperties: false,
          }),
        },
        system:
          'Ты пишешь промты для нейросети-художника (FLUX). prompt — подробное описание сцены на английском (до 80 слов): объект, стиль, свет, ракурс, композиция, детали. caption — короткая подпись на языке пользователя.',
        messages: [{ role: 'user', content: request }],
      });
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    /** Критик картинки: смотрит на результат и сравнивает с запросом. */
    async critiqueImage(request, prompt, imageB64) {
      const msg = await stream({
        max_tokens: 3000,
        output_config: {
          effort: 'low',
          format: jsonFormat({
            type: 'object',
            properties: {
              score: { type: 'integer', description: '1–10: насколько картинка соответствует запросу и качественна' },
              problems: { type: 'string', description: 'Что не так (кратко), или пусто' },
              improved_prompt: { type: 'string', description: 'Улучшенный английский промт, исправляющий проблемы' },
            },
            required: ['score', 'problems', 'improved_prompt'],
            additionalProperties: false,
          }),
        },
        system:
          'Ты — арт-директор. Оцени сгенерированную картинку: соответствие запросу пользователя, анатомию, артефакты, лишние/кривые надписи, композицию. Будь строгим, но справедливым.',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageB64 } },
              { type: 'text', text: `Запрос пользователя: ${request}\nПромт, по которому рисовали: ${prompt}` },
            ],
          },
        ],
      });
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    async buildProject(task, previous) {
      const content = previous
        ? `Вот текущая версия проекта «${previous.project_name}»:\n\n` +
          previous.files.map((f) => `=== ${f.path} ===\n${f.content}`).join('\n\n') +
          `\n\nДоработай проект по запросу ниже и верни ВСЕ файлы проекта целиком (включая неизменённые).\n\nЗапрос: ${task}`
        : task;
      const msg = await stream({
        max_tokens: 64000,
        system: SYSTEM_PROJECT,
        output_config: { effort: cfg.codeEffort, format: jsonFormat(PROJECT_SCHEMA) },
        messages: [{ role: 'user', content }],
      });
      if (msg.stop_reason === 'max_tokens') {
        const e = new Error('Проект слишком большой — не поместился в один ответ. Упростите задачу.');
        e.usage = msg.usage;
        throw e;
      }
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    /** Бриф: нужны ли уточняющие вопросы перед сборкой. parts — все сообщения пользователя по проекту. */
    async briefProject(parts, force = false) {
      const text =
        parts.map((p, i) => (i === 0 ? `Запрос: ${p}` : `Ответ/дополнение ${i}: ${p}`)).join('\n\n') +
        (force ? '\n\n[Пользователь просит начинать без дальнейших вопросов — ready=true, недостающее придумай.]' : '');
      const msg = await stream({
        max_tokens: 4000,
        system: SYSTEM_BRIEF,
        output_config: { effort: 'low', format: jsonFormat(BRIEF_SCHEMA) },
        messages: [{ role: 'user', content: text }],
      });
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    /** Критик проекта: строгое код-ревью по ТЗ (+ скриншоты, если сайт удалось открыть в браузере). */
    async critiqueProject(task, project, shots = []) {
      const files = project.files.map((f) => `=== ${f.path} ===\n${f.content}`).join('\n\n');
      const images = shots.map((sh) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: toB64(sh.bytes) } }));
      const note = shots.length ? '\n\nВыше — реальные скриншоты сайта в браузере: ПК (1280px) и телефон (390px). Проверь вёрстку визуально: наложения, обрезанный текст, пустые блоки, нечитаемый контраст, сломанные картинки.' : '';
      const msg = await stream({
        max_tokens: 16000,
        system: SYSTEM_CRITIC,
        output_config: { effort: 'medium', format: jsonFormat(CRITIC_SCHEMA) },
        messages: [{ role: 'user', content: [...images, { type: 'text', text: `ТЗ:\n${task}\n\nПроект «${project.project_name}»:\n\n${files}${note}` }] }],
      });
      return { result: parseJson(msg), usages: [msg.usage] };
    },

    /**
     * Документ через встроенные навыки (pptx / xlsx / docx / pdf) в песочнице с кодом.
     * → { result: { files: [{ name, bytes }], text }, usages }
     */
    async createDocument(task, format) {
      const usages = [];
      const skills = (format ? [format] : Object.keys(DOC_FORMATS)).map((id) => ({ type: 'anthropic', skill_id: id, version: 'latest' }));
      const msg = await runWithServerTools(
        {
          max_tokens: 32000,
          output_config: { effort: 'medium' },
          system:
            'Ты создаёшь красивые, профессионально оформленные документы. Используй подходящий навык, сохрани итоговый файл с понятным латинским именем. ' +
            'Содержание — на языке пользователя, осмысленное и полное, без заглушек. Продуманное оформление: заголовки, цвета, отступы; для презентаций — 6–12 слайдов, если не сказано иное. ' +
            'В конце кратко (2–3 предложения, на языке пользователя) опиши, что внутри. Не рассказывай о процессе работы.' +
            (format ? ` Нужный формат: ${format}.` : ''),
          container: { skills },
          tools: [{ type: 'code_execution_20260521', name: 'code_execution' }],
          messages: [{ role: 'user', content: task }],
        },
        usages,
      );

      // Собираем файлы, созданные в песочнице
      const ids = [];
      const walk = (o) => {
        if (o && typeof o === 'object') {
          if (typeof o.file_id === 'string' && !ids.includes(o.file_id)) ids.push(o.file_id);
          Object.values(o).forEach(walk);
        }
      };
      msg.content.forEach(walk);
      const byName = new Map();
      for (const id of ids) {
        const meta = await client.files.retrieveMetadata(id);
        if (!/\.(pptx|xlsx|docx|pdf|csv|png|jpg)$/i.test(meta.filename)) continue;
        // при совпадении имён берём файл с «настоящим» типом, а не промежуточный zip
        const prev = byName.get(meta.filename);
        if (prev && meta.mime_type === 'application/zip') continue;
        byName.set(meta.filename, meta);
      }
      const files = [];
      for (const meta of byName.values()) {
        const res = await client.files.download(meta.id);
        files.push({ name: meta.filename, bytes: new Uint8Array(await res.arrayBuffer()) });
      }
      if (!files.length) throw new Error('Документ не получился. Попробуйте описать задачу подробнее.');
      return { result: { files, text: lastText(msg) }, usages };
    },
  };
}
