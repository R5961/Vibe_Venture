import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { parseLeadPayload } from '../src/features/leads/leadSchema.ts';

/**
 * Серверный API-роут Vibe Venture: `POST /api/leads`.
 *
 * Работает в dev и preview-сервере Vite, поэтому форма ходит в настоящий
 * HTTP-эндпоинт без отдельного бэкенда. Обязательная Zod-проверка стоит здесь,
 * до сохранения: некорректная заявка в хранилище не попадает.
 *
 * Тексты исключений наружу не отдаём — только понятные сообщения и коды.
 */

export const LEADS_API_PATH = '/api/leads';
const MAX_BODY_BYTES = 64 * 1024;

export interface StoredLeadRecord {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  project: string;
  stage: string;
  link: string;
  description: string;
  status: 'sent';
  source: 'api';
}

/** Хранилище серверной стороны. Подменяется в тестах. */
export interface LeadStore {
  add(lead: StoredLeadRecord): void;
  list(): StoredLeadRecord[];
}

export function createMemoryLeadStore(): LeadStore {
  const items: StoredLeadRecord[] = [];
  return {
    add(lead) {
      items.push(lead);
    },
    list() {
      return [...items];
    },
  };
}

let cachedStore: LeadStore | null = null;

/** Экземпляр хранилища живёт столько же, сколько dev/preview-сервер. */
function getStore(): LeadStore {
  if (!cachedStore) cachedStore = createMemoryLeadStore();
  return cachedStore;
}

/** Сбрасывает хранилище (для перезапуска плагина и тестов). */
export function resetLeadStoreForTests(): void {
  cachedStore = null;
}

const VALIDATION_MESSAGE = 'Проверьте заполнение формы: в заявке есть ошибки.';
const PAYLOAD_MESSAGE = 'Не удалось разобрать данные заявки. Обновите страницу и попробуйте ещё раз.';
const TOO_LARGE_MESSAGE = 'Заявка слишком большая. Сократите описание и попробуйте ещё раз.';
const INTERNAL_MESSAGE = 'Не удалось сохранить заявку. Попробуйте ещё раз чуть позже.';

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  headers: Record<string, string> = {},
): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.end(body);
}

function readBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      total += buffer.byteLength;
      if (total > maxBytes) {
        reject(Object.assign(new Error('payload-too-large'), { code: 'TOO_LARGE' }));
        req.destroy();
        return;
      }
      chunks.push(buffer);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', (error) => reject(error));
  });
}

export interface ApiResponseLike {
  status: number;
  body: unknown;
}

/** Чистая функция: обработка HTTP-запроса к роуту заявок. */
export async function handleLeadsRequest(
  method: string,
  rawBody: string,
  store: LeadStore = getStore(),
): Promise<ApiResponseLike> {
  if (method === 'POST') {
    if (rawBody.length > MAX_BODY_BYTES) {
      return { status: 413, body: { ok: false, message: TOO_LARGE_MESSAGE } };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody || 'null');
    } catch {
      return { status: 400, body: { ok: false, message: PAYLOAD_MESSAGE } };
    }

    const result = parseLeadPayload(parsed);
    if (!result.ok) {
      return {
        status: 422,
        body: { ok: false, message: VALIDATION_MESSAGE, errors: result.errors },
      };
    }

    // Сохранение только после успешной проверки.
    const record: StoredLeadRecord = {
      ...result.data,
      link: result.data.link ?? '',
      id: createLeadId(),
      createdAt: new Date().toISOString(),
      status: 'sent',
      source: 'api',
    };
    store.add(record);

    return {
      status: 201,
      body: {
        ok: true,
        id: record.id,
        createdAt: record.createdAt,
        message: 'Заявка получена. Мы ответим в течение 10 дней.',
      },
    };
  }

  if (method === 'GET') {
    return { status: 200, body: { ok: true, items: store.list() } };
  }

  return {
    status: 405,
    body: { ok: false, message: 'Метод не поддерживается.' },
  };
}

function createLeadId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lead-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function pathnameOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url, 'http://localhost').pathname.replace(/\/+$/, '') || '/';
  } catch {
    return '';
  }
}

function attachMiddleware(server: ViteDevServer['middlewares']): void {
  server.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = req.url ?? '';

    // Vite отдаёт `/api` как есть; но некоторые прокси добавляют trailing slash.
    const isLeadsRoute = pathnameOf(url) === LEADS_API_PATH;
    if (!isLeadsRoute) {
      next();
      return;
    }

    try {
      if (req.method === 'POST') {
        const rawBody = await readBody(req, MAX_BODY_BYTES);
        const result = await handleLeadsRequest('POST', rawBody);
        sendJson(res, result.status, result.body);
        return;
      }

      if (req.method === 'GET') {
        const result = await handleLeadsRequest('GET', '');
        sendJson(res, result.status, result.body);
        return;
      }

      const result = await handleLeadsRequest(req.method ?? '', '');
      sendJson(res, result.status, result.body, { Allow: 'GET, POST' });
    } catch (error) {
      // Наружу — только понятное сообщение, без текста исключения.
      const isTooLarge =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 'TOO_LARGE';

      if (isTooLarge) {
        sendJson(res, 413, { ok: false, message: TOO_LARGE_MESSAGE });
        return;
      }
      sendJson(res, 500, { ok: false, message: INTERNAL_MESSAGE });
    }
  });
}

/** Vite-плагин: регистрирует `/api/leads` в dev и preview-серверах. */
export function leadsApiPlugin(): Plugin {
  return {
    name: 'vibe-venture-leads-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default leadsApiPlugin;
