/**
 * Клиент API-роута заявок Vibe Venture.
 * Роут живёт в Vite dev/preview-сервере (см. plugins/leadsApiPlugin.ts):
 * `POST /api/leads` — приём заявки, `GET /api/leads` — список (для диагностики).
 *
 * Форма не знает, где именно хранится заявка: только этот модуль.
 */

export const LEADS_API_PATH = '/api/leads';

/** DTO, которое уходит на сервер. Совпадает с LeadInput из leadSchema. */
export interface LeadApiPayload {
  name: string;
  email: string;
  project: string;
  stage: string;
  link: string;
  description: string;
}

export interface LeadApiSuccess {
  ok: true;
  id: string;
  createdAt: string;
  message: string;
}

export interface LeadApiFieldErrors {
  ok: false;
  kind: 'validation';
  message: string;
  errors: Record<string, string>;
}

export interface LeadApiFailure {
  ok: false;
  kind: 'network' | 'server';
  message: string;
}

export type LeadApiResult = LeadApiSuccess | LeadApiFieldErrors | LeadApiFailure;

const NETWORK_ERROR_MESSAGE =
  'Не удалось отправить заявку: проверьте соединение и попробуйте ещё раз.';
const SERVER_ERROR_MESSAGE =
  'Сервис приёма заявок временно недоступен. Попробуйте ещё раз чуть позже.';

/** Разбирает ответ сервера в безопасный для UI результат (без текстов исключений). */
export function parseLeadApiResponse(status: number, body: unknown): LeadApiResult {
  if (status >= 200 && status < 300) {
    if (
      typeof body === 'object' &&
      body !== null &&
      'id' in body &&
      typeof (body as { id: unknown }).id === 'string'
    ) {
      const data = body as { id: string; createdAt?: unknown; message?: unknown };
      return {
        ok: true,
        id: data.id,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
        message:
          typeof data.message === 'string'
            ? data.message
            : 'Заявка получена. Мы ответим в течение 10 дней.',
      };
    }
    return { ok: false, kind: 'server', message: SERVER_ERROR_MESSAGE };
  }

  if (status === 422 || status === 400) {
    const candidate =
      typeof body === 'object' && body !== null
        ? (body as { errors?: unknown; message?: unknown })
        : {};
    const errors: Record<string, string> = {};
    if (typeof candidate.errors === 'object' && candidate.errors !== null) {
      for (const [field, value] of Object.entries(candidate.errors)) {
        if (typeof value === 'string' && value.trim()) errors[field] = value;
      }
    }
    return {
      ok: false,
      kind: 'validation',
      message:
        typeof candidate.message === 'string' && candidate.message.trim()
          ? candidate.message
          : 'Проверьте заполнение формы: в заявке есть ошибки.',
      errors,
    };
  }

  return { ok: false, kind: 'server', message: SERVER_ERROR_MESSAGE };
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export interface SubmitLeadOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/** Отправляет заявку в API-роут. Никогда не бросает — возвращает понятный результат. */
export async function submitLead(
  payload: LeadApiPayload,
  options: SubmitLeadOptions = {},
): Promise<LeadApiResult> {
  const fetchImpl =
    options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchImpl) {
    return { ok: false, kind: 'network', message: NETWORK_ERROR_MESSAGE };
  }

  try {
    const response = await fetchImpl(LEADS_API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: options.signal,
    });

    // 204/пустое тело — валидный ответ, но без id; трактуем как серверную ошибку.
    let body: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    return parseLeadApiResponse(response.status, body);
  } catch (error) {
    if (isAbortError(error)) {
      return { ok: false, kind: 'network', message: NETWORK_ERROR_MESSAGE };
    }
    // Внутренний текст исключения (например, «Failed to fetch») не показываем.
    return { ok: false, kind: 'network', message: NETWORK_ERROR_MESSAGE };
  }
}
