import { z } from 'zod';

/**
 * Схема заявки Vibe Venture.
 * Один источник правды для клиентской и серверной проверки: форма
 * пользуется ей для подсказок до отправки, API-роут — как обязательным
 * барьером перед сохранением.
 */

export const STAGES = ['idea', 'prototype', 'mvp'] as const;

export const MIN_DESCRIPTION_LENGTH = 40;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LINK_RE = /^https?:\/\/\S+$/i;

/** Понятные пользователю сообщения — привязаны к полям формы. */
export const LEAD_ERROR_MESSAGES = {
  name: 'Укажите имя',
  emailRequired: 'Укажите email',
  emailInvalid: 'Проверьте адрес: похоже, в нём опечатка',
  project: 'Укажите название проекта',
  stage: 'Выберите стадию проекта',
  link: 'Ссылка должна начинаться с http:// или https://',
  descriptionRequired: 'Опишите проблему и решение',
  descriptionTooShort: `Слишком коротко: нужно не меньше ${MIN_DESCRIPTION_LENGTH} символов`,
} as const;

export const leadSchema = z.object({
  name: z
    .string({ error: LEAD_ERROR_MESSAGES.name })
    .trim()
    .min(1, LEAD_ERROR_MESSAGES.name)
    .max(120, 'Имя слишком длинное — сократите до 120 символов'),
  email: z
    .string({ error: LEAD_ERROR_MESSAGES.emailRequired })
    .trim()
    .min(1, LEAD_ERROR_MESSAGES.emailRequired)
    .regex(EMAIL_RE, LEAD_ERROR_MESSAGES.emailInvalid)
    .max(254, 'Email слишком длинный'),
  project: z
    .string({ error: LEAD_ERROR_MESSAGES.project })
    .trim()
    .min(1, LEAD_ERROR_MESSAGES.project)
    .max(120, 'Название проекта слишком длинное — сократите до 120 символов'),
  stage: z.enum(STAGES, { message: LEAD_ERROR_MESSAGES.stage }),
  link: z
    .string({ error: LEAD_ERROR_MESSAGES.link })
    .trim()
    .max(500, 'Ссылка слишком длинная')
    .optional()
    .refine(
      (value) => !value || LINK_RE.test(value),
      LEAD_ERROR_MESSAGES.link,
    ),
  description: z
    .string({ error: LEAD_ERROR_MESSAGES.descriptionRequired })
    .trim()
    .min(1, LEAD_ERROR_MESSAGES.descriptionRequired)
    .min(MIN_DESCRIPTION_LENGTH, LEAD_ERROR_MESSAGES.descriptionTooShort)
    .max(4000, 'Описание слишком длинное — сократите до 4000 символов'),
});

export type LeadInput = z.infer<typeof leadSchema>;

/** Поля заявки в том виде, в каком их заполняет форма (до нормализации). */
export type LeadField = keyof LeadInput;

export type LeadErrors = Partial<Record<LeadField, string>>;

const LEAD_FIELDS: readonly LeadField[] = ['name', 'email', 'project', 'stage', 'link', 'description'];

/** Разбирает ошибки Zod в словарь «поле → понятное сообщение». */
export function leadErrorsFromZod(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): LeadErrors {
  const errors: LeadErrors = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && (LEAD_FIELDS as readonly string[]).includes(key)) {
      const field = key as LeadField;
      if (!errors[field]) errors[field] = issue.message;
    }
  }
  return errors;
}

/** Клиентская проверка: Zod-схема + понятные сообщения у полей. */
export function validateLeadValues(raw: unknown): LeadErrors {
  const result = leadSchema.safeParse(raw);
  if (result.success) return {};
  return leadErrorsFromZod(result.error.issues);
}

/** Серверная проверка: те же правила, но строгий разбор данных. */
export function parseLeadPayload(raw: unknown):
  | { ok: true; data: LeadInput }
  | { ok: false; errors: LeadErrors } {
  const result = leadSchema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, errors: leadErrorsFromZod(result.error.issues) };
}

