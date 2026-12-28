import {
  MIN_DESCRIPTION_LENGTH,
  leadSchema,
  validateLeadValues,
  type LeadErrors,
  type LeadField,
} from './leadSchema.ts';
import type { LeadDraft } from './leadsRepository';

export { MIN_DESCRIPTION_LENGTH };
export type { LeadErrors, LeadField };

/** Значения формы: все поля — строки, ровно как их отдаёт `<input>`. */
export interface LeadValues {
  name: string;
  email: string;
  project: string;
  stage: string;
  link: string;
  description: string;
}

/**
 * Клиентская проверка (F-08): использует ту же Zod-схему, что и API-роут,
 * и возвращает понятные сообщения у полей. Помогает исправить очевидные
 * ошибки до отправки; окончательное решение всё равно за сервером.
 */
export function validateLead(values: LeadValues): LeadErrors {
  return validateLeadValues(values);
}

/** Нормализует значения формы для отправки в API (trim, проверка схемой). */
export function toLeadValues(values: LeadValues): LeadValues {
  const parsed = leadSchema.parse(values);
  return {
    name: parsed.name,
    email: parsed.email,
    project: parsed.project,
    stage: parsed.stage,
    link: parsed.link ?? '',
    description: parsed.description,
  };
}

/** Нормализованная заявка для репозитория (поля + узкий тип стадии). */
export function toLeadDraft(values: LeadValues): LeadDraft {
  const parsed = toLeadValues(values);
  return {
    name: parsed.name,
    email: parsed.email,
    project: parsed.project,
    stage: parsed.stage as LeadDraft['stage'],
    link: parsed.link,
    description: parsed.description,
  };
}

