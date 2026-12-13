import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { recordUsage } from './limits.js';

export const client = new Anthropic({ maxRetries: 2 });

// Серверный фолбэк при отказе модели — поддерживается на этих моделях
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2']);

export class RefusalError extends Error {}

function baseParams() {
  const p = { model: config.model };
  if (FALLBACK_MODELS.has(config.model)) {
    p.betas = ['server-side-fallback-2026-07-01'];
    p.fallbacks = 'default';
  }
  return p;
}

function textOf(message) {
  return message.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}

function check(message) {
  if (message.stop_reason === 'refusal') throw new RefusalError('refusal');
  return message;
}

const SYSTEM_CHAT = `Ты — ${config.botName}, дружелюбный и умный ИИ-ассистент в Telegram.
Отвечай на языке пользователя (по умолчанию — русский), по делу, без воды. Форматируй ответ простым Markdown:
**жирный**, \`код\`, блоки кода в \`\`\`. Не используй таблицы и заголовки #.
У тебя есть инструменты:
- generate_image — когда пользователь просит нарисовать/сгенерировать картинку, лого, арт, фото.
- build_project — когда просят сделать сайт, лендинг, приложение, бота, игру или любой проект из нескольких файлов, который удобно отдать архивом.
Небольшие фрагменты кода (одна функция, пример) пиши прямо в ответе, без build_project.`;

const TOOLS = [
  {
    name: 'generate_image',
    description: 'Сгенерировать изображение по описанию. Вызывай, когда пользователь просит картинку.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Подробный промт на АНГЛИЙСКОМ: объект, стиль, освещение, композиция, детали.',
        },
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
        task: {
          type: 'string',
          description: 'Полное техническое задание: что сделать, стек, страницы, функции, стиль — со всеми деталями из диалога.',
        },
      },
      required: ['task'],
      additionalProperties: false,
    },
  },
];

/**
 * Обычный диалог. Возвращает { type: 'text', text } | { type: 'image', prompt, caption, text } | { type: 'project', task, text }
 */
export async function chat(userId, history, userContent) {
  const messages = [...history.map((h) => ({ role: h.role, content: h.content })), { role: 'user', content: userContent }];
  const msg = check(
    await client.beta.messages.create({
      ...baseParams(),
      max_tokens: 16000,
      system: [{ type: 'text', text: SYSTEM_CHAT, cache_control: { type: 'ephemeral' } }],
      tools: TOOLS,
      output_config: { effort: config.chatEffort },
      messages,
    }),
  );
  recordUsage(userId, msg.usage);

  const text = textOf(msg);
  const tool = msg.content.find((b) => b.type === 'tool_use');
  if (tool?.name === 'generate_image' && tool.input?.prompt) {
    return { type: 'image', prompt: String(tool.input.prompt), caption: String(tool.input.caption ?? ''), text };
  }
  if (tool?.name === 'build_project' && tool.input?.task) {
    return { type: 'project', task: String(tool.input.task), text };
  }
  return { type: 'text', text: text || '🤔 Не знаю, что ответить. Попробуйте переформулировать.' };
}

/** Превращает описание пользователя в хороший англоязычный промт для генератора картинок. */
export async function improveImagePrompt(userId, request) {
  const msg = check(
    await client.beta.messages.create({
      ...baseParams(),
      max_tokens: 2000,
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: { prompt: { type: 'string' }, caption: { type: 'string' } },
            required: ['prompt', 'caption'],
            additionalProperties: false,
          },
        },
      },
      system:
        'Ты пишешь промты для нейросети-художника (FLUX). prompt — подробное описание сцены на английском (до 80 слов): объект, стиль, свет, ракурс, детали. caption — короткая подпись на языке пользователя.',
      messages: [{ role: 'user', content: request }],
    }),
  );
  recordUsage(userId, msg.usage);
  return JSON.parse(textOf(msg));
}

/** Запасной вариант картинки без внешнего генератора: Claude рисует SVG. */
export async function drawSvg(userId, prompt) {
  const msg = check(
    await client.beta.messages
      .stream({
        ...baseParams(),
        max_tokens: 32000,
        output_config: {
          effort: 'medium',
          format: {
            type: 'json_schema',
            schema: {
              type: 'object',
              properties: { svg: { type: 'string' } },
              required: ['svg'],
              additionalProperties: false,
            },
          },
        },
        system:
          'Ты — иллюстратор, рисующий в SVG. Верни один самодостаточный SVG 1024x1024 (viewBox="0 0 1024 1024", xmlns указан), ' +
          'без внешних ссылок, шрифтов и изображений. Используй градиенты, фигуры, тени — сделай красиво и детально.',
        messages: [{ role: 'user', content: prompt }],
      })
      .finalMessage(),
  );
  recordUsage(userId, msg.usage);
  return JSON.parse(textOf(msg)).svg;
}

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
        properties: {
          path: { type: 'string', description: 'Относительный путь, например src/index.html' },
          content: { type: 'string' },
        },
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

/** Генерирует проект. previous — прошлый проект пользователя (для доработок) или null. */
export async function buildProject(userId, task, previous, onProgress) {
  const content = previous
    ? `Вот текущая версия проекта «${previous.project_name}»:\n\n` +
      previous.files.map((f) => `=== ${f.path} ===\n${f.content}`).join('\n\n') +
      `\n\nДоработай проект по запросу ниже и верни ВСЕ файлы проекта целиком (включая неизменённые).\n\nЗапрос: ${task}`
    : task;

  const stream = client.beta.messages.stream({
    ...baseParams(),
    max_tokens: 64000,
    system: SYSTEM_PROJECT,
    output_config: { effort: config.codeEffort, format: { type: 'json_schema', schema: PROJECT_SCHEMA } },
    messages: [{ role: 'user', content }],
  });
  let chars = 0;
  stream.on('text', (t) => {
    chars += t.length;
    onProgress?.(chars);
  });
  const msg = check(await stream.finalMessage());
  recordUsage(userId, msg.usage);
  if (msg.stop_reason === 'max_tokens') throw new Error('Проект слишком большой — не поместился в один ответ. Упростите задачу.');
  return JSON.parse(textOf(msg));
}
