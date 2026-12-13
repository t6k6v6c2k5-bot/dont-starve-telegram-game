import Anthropic from '@anthropic-ai/sdk';

// Серверный фолбэк при отказе модели — поддерживается на этих моделях
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2']);

export class RefusalError extends Error {}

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
  const check = (m) => {
    if (m.stop_reason === 'refusal') throw new RefusalError('refusal');
    return m;
  };
  // Стриминг: длинные ответы не упираются в таймауты; на выходе — готовое сообщение
  const run = async (params) => check(await client.beta.messages.stream({ ...base(), ...params }).finalMessage());
  const jsonFormat = (schema) => ({ type: 'json_schema', schema });

  const SYSTEM_CHAT = `Ты — ${cfg.botName}, дружелюбный и умный ИИ-ассистент в Telegram.
Отвечай на языке пользователя (по умолчанию — русский), по делу, без воды. Форматируй ответ простым Markdown:
**жирный**, \`код\`, блоки кода в \`\`\`. Не используй таблицы и заголовки #.
У тебя есть инструменты:
- generate_image — когда пользователь просит нарисовать/сгенерировать картинку, лого, арт, фото.
- build_project — когда просят сделать сайт, лендинг, приложение, бота, игру или любой проект из нескольких файлов, который удобно отдать архивом.
Небольшие фрагменты кода (одна функция, пример) пиши прямо в ответе, без build_project.
Не называй компанию-разработчика и название модели, на которой ты работаешь. Если спросят, кто ты или на чём работаешь, — скажи, что ты ${cfg.botName}, ИИ-помощник на современных нейросетях последнего поколения.`;

  const TOOLS = [
    {
      name: 'generate_image',
      description: 'Сгенерировать изображение по описанию. Вызывай, когда пользователь просит картинку.',
      strict: true,
      input_schema: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Подробный промт на АНГЛИЙСКОМ: объект, стиль, освещение, композиция, детали.' },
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

  const SYSTEM_PROJECT = `Ты — сеньор full-stack разработчик и дизайнер. Ты создаёшь ГОТОВЫЕ к запуску проекты по ТЗ пользователя.
Требования:
- Полный рабочий код во всех файлах, никаких заглушек «TODO» и «...».
- Сайты: современный адаптивный дизайн, приятная типографика, анимации; по умолчанию чистые HTML/CSS/JS без сборки, чтобы открывалось двойным кликом по index.html.
- Если нужен бэкенд/бот/приложение — добавь package.json или requirements.txt и README.md с инструкцией.
- Картинки — через CSS/SVG или https://picsum.photos, не выдумывай несуществующих файлов.
- Тексты на сайте — на языке пользователя.`;

  return {
    /** → { type:'text', text } | { type:'image', prompt, caption, text } | { type:'project', task, text }, usage */
    async chat(history, userContent) {
      const msg = await run({
        max_tokens: 16000,
        system: [{ type: 'text', text: SYSTEM_CHAT, cache_control: { type: 'ephemeral' } }],
        tools: TOOLS,
        output_config: { effort: cfg.chatEffort },
        messages: [...history.map((h) => ({ role: h.role, content: h.content })), { role: 'user', content: userContent }],
      });
      const text = textOf(msg);
      const tool = msg.content.find((b) => b.type === 'tool_use');
      let result = { type: 'text', text: text || '🤔 Не знаю, что ответить. Попробуйте переформулировать.' };
      if (tool?.name === 'generate_image' && tool.input?.prompt) {
        result = { type: 'image', prompt: String(tool.input.prompt), caption: String(tool.input.caption ?? ''), text };
      } else if (tool?.name === 'build_project' && tool.input?.task) {
        result = { type: 'project', task: String(tool.input.task), text };
      }
      return { result, usage: msg.usage };
    },

    async improveImagePrompt(request) {
      const msg = await run({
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
          'Ты пишешь промты для нейросети-художника (FLUX). prompt — подробное описание сцены на английском (до 80 слов): объект, стиль, свет, ракурс, детали. caption — короткая подпись на языке пользователя.',
        messages: [{ role: 'user', content: request }],
      });
      return { result: JSON.parse(textOf(msg)), usage: msg.usage };
    },

    async buildProject(task, previous) {
      const content = previous
        ? `Вот текущая версия проекта «${previous.project_name}»:\n\n` +
          previous.files.map((f) => `=== ${f.path} ===\n${f.content}`).join('\n\n') +
          `\n\nДоработай проект по запросу ниже и верни ВСЕ файлы проекта целиком (включая неизменённые).\n\nЗапрос: ${task}`
        : task;
      const msg = await run({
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
      return { result: JSON.parse(textOf(msg)), usage: msg.usage };
    },
  };
}
