import type { LeadDraft } from './leadsRepository';

export type LeadField = keyof LeadDraft;

export type LeadErrors = Partial<Record<LeadField, string>>;

export interface LeadValues {
  name: string;
  email: string;
  project: string;
  stage: string;
  link: string;
  description: string;
}

export const MIN_DESCRIPTION_LENGTH = 40;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isEmail(value: string): boolean {
  return EMAIL_RE.test(value);
}

export function validateLead(values: LeadValues): LeadErrors {
  const errors: LeadErrors = {};

  if (!values.name.trim()) {
    errors.name = 'Укажите имя';
  }

  const email = values.email.trim();
  if (!email) {
    errors.email = 'Укажите email';
  } else if (!isEmail(email)) {
    errors.email = 'Проверьте адрес: похоже, в нём опечатка';
  }

  if (!values.project.trim()) {
    errors.project = 'Укажите название проекта';
  }

  if (values.stage !== 'idea' && values.stage !== 'prototype' && values.stage !== 'mvp') {
    errors.stage = 'Выберите стадию проекта';
  }

  const link = values.link.trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) {
    errors.link = 'Ссылка должна начинаться с http:// или https://';
  }

  const description = values.description.trim();
  if (!description) {
    errors.description = 'Опишите проблему и решение';
  } else if (description.length < MIN_DESCRIPTION_LENGTH) {
    errors.description = `Слишком коротко: нужно не меньше ${MIN_DESCRIPTION_LENGTH} символов`;
  }

  return errors;
}

export function toLeadDraft(values: LeadValues): LeadDraft {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    project: values.project.trim(),
    stage: values.stage as LeadDraft['stage'],
    link: values.link.trim(),
    description: values.description.trim(),
  };
}
