import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { parseLeadPayload } from '../src/features/leads/leadSchema.ts';
import {
  LeadsStorageError,
  createSqliteLeadStore,
  defaultLeadsDbPath,
  type SqliteLeadStore,
  type StoredLeadRecord,
} from './leadsSqliteStore.ts';

/**
 * Серверный API-роут Vibe Venture: `POST /api/leads`.
 *
 * Работает в dev и preview-сервере Vite, поэтому форма ходит в настоящий
 * HTTP-эндпоинт без отдельного бэкенда. Обязательная Zod-проверка стоит здесь,
 * до сохранения: некорректная заявка в хранилище не попадает.
 *
 * Хранилище — локальная SQLite-база (`.data/leads.sqlite`, см.
 * `plugins/leadsSqliteStore.ts`). Запись в неё идёт только после успешной
 * серверной Zod-валидации.
 *
 * Тексты исключений наружу не отдаём — только понятные сообщения и коды.
 */

export const LEADS_API_PATH = '/api/leads';
const MAX_BODY_BYTES = 64 * 1024;

export type { StoredLeadRecord };

/** Хранилище серверной стороны. Подменяется в тестах. */
export interface LeadStore {
  add(lead: StoredLeadRecord): void;
  list(): StoredLeadRecord[];
  count?(): number;
  close?(): void;
}

/** Хранилище в памяти: используется в unit-тестах, не в dev/preview-сервере. */
export function createMemoryLeadStore(): LeadStore {
  const items: StoredLeadRecord[] = [];
  return {
    add(lead) {
      items.push(lead);
    },
    list() {
      return [...items];
    },
    count() {
      return items.length;
    },
  };
}

let cachedStore: SqliteLeadStore | null = null;

/**
 * Экземпляр SQLite-хранилища живёт столько же, сколько dev/preview-сервер.
 * Если открыть базу не удалось, ошибка дойдёт до обработчика запроса
 * и превратится в понятный 503.
 */
function getStore(): LeadStore {
  if (!cachedStore) cachedStore = createSqliteLeadStore();
  return cachedStore;
}

/** Сбрасывает хранилище (для перезапуска плагина и тестов). */
export function resetLeadStoreForTests(): void {
  cachedStore?.close();
  cachedStore = null;
}

/** Открыть SQLite-базу по явному пути (для тестов и скриптов приёмки). */
export function useSqliteLeadStoreForTests(dbPath: string = defaultLeadsDbPath()): LeadStore {
  resetLeadStoreForTests();
  cachedStore = createSqliteLeadStore(dbPath);
  return cachedStore;
}

const VALIDATION_MESSAGE = 'Проверьте заполнение формы: в заявке есть ошибки.';
const PAYLOAD_MESSAGE = 'Не удалось разобрать данные заявки. Обновите страницу и попробуйте ещё раз.';
const TOO_LARGE_MESSAGE = 'Заявка слишком большая. Сократите описание и попробуйте ещё раз.';
const INTERNAL_MESSAGE = 'Не удалось сохранить заявку. Попробуйте ещё раз чуть позже.';
const STORAGE_MESSAGE =
  'Не удалось сохранить заявку в локальное хранилище. Попробуйте ещё раз чуть позже.';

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

/**
 * Достаёт хранилище для запроса. Открытие базы может не удаться — тогда
 * возвращается готовый ответ 503, а не исключение наружу.
 */
function resolveStore(store?: LeadStore): { ok: true; store: LeadStore } | { ok: false; response: ApiResponseLike } {
  if (store) return { ok: true, store };
  try {
    return { ok: true, store: getStore() };
  } catch (error) {
    if (error instanceof LeadsStorageError) {
      return { ok: false, response: { status: 503, body: { ok: false, message: STORAGE_MESSAGE } } };
    }
    return { ok: false, response: { status: 500, body: { ok: false, message: INTERNAL_MESSAGE } } };
  }
}

/** Чистая функция: обработка HTTP-запроса к роуту заявок. */
export async function handleLeadsRequest(
  method: string,
  rawBody: string,
  store?: LeadStore,
): Promise<ApiResponseLike> {
  if (method === 'POST') {
    const resolved = resolveStore(store);
    if (!resolved.ok) return resolved.response;
    const leadStore = resolved.store;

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

    try {
      leadStore.add(record);
    } catch (error) {
      // Ошибка записи в SQLite не должна выглядеть как 500 «что-то сломалось»:
      // отдаём 503 и понятное сообщение, заявка при этом не считается принятой.
      if (error instanceof LeadsStorageError) {
        return { status: 503, body: { ok: false, message: STORAGE_MESSAGE } };
      }
      return { status: 500, body: { ok: false, message: INTERNAL_MESSAGE } };
    }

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
    const resolved = resolveStore(store);
    if (!resolved.ok) return resolved.response;

    try {
      const items = resolved.store.list();
      return { status: 200, body: { ok: true, items } };
    } catch (error) {
      if (error instanceof LeadsStorageError) {
        return { status: 503, body: { ok: false, message: STORAGE_MESSAGE } };
      }
      return { status: 500, body: { ok: false, message: INTERNAL_MESSAGE } };
    }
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
      if (error instanceof LeadsStorageError) {
        sendJson(res, 503, { ok: false, message: STORAGE_MESSAGE });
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
      server.httpServer?.on('close', () => resetLeadStoreForTests());
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
      server.httpServer?.on('close', () => resetLeadStoreForTests());
    },
  };
}

export default leadsApiPlugin;
