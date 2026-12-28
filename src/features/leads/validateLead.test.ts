import { describe, expect, it } from 'vitest';
import { MIN_DESCRIPTION_LENGTH, validateLead, type LeadValues } from './validateLead';

function validValues(overrides: Partial<LeadValues> = {}): LeadValues {
  return {
    name: 'Анна',
    email: 'anna@example.com',
    project: 'Vision OCR',
    stage: 'mvp',
    link: 'https://vision-ocr.example',
    description: 'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
    ...overrides,
  };
}

describe('validateLead', () => {
  it('пропускает полностью заполненную заявку', () => {
    expect(validateLead(validValues())).toEqual({});
  });

  it('требует обязательные поля', () => {
    const errors = validateLead(
      validValues({ name: '', email: '', project: '', stage: '', description: '' }),
    );

    expect(errors.name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.project).toBeTruthy();
    expect(errors.stage).toBeTruthy();
    expect(errors.description).toBeTruthy();
  });

  it.each(['no-at-sign', 'anna@', '@example.com', 'anna@example'])(
    'отклоняет невалидный email: %s',
    (email) => {
      expect(validateLead(validValues({ email })).email).toBeTruthy();
    },
  );

  it('отклоняет слишком короткое описание', () => {
    const errors = validateLead(validValues({ description: 'коротко' }));
    expect(errors.description).toBeTruthy();
  });

  it('принимает описание ровно минимальной длины', () => {
    const description = 'а'.repeat(MIN_DESCRIPTION_LENGTH);
    expect(validateLead(validValues({ description })).description).toBeUndefined();
  });

  it('разрешает оставить ссылку пустой', () => {
    expect(validateLead(validValues({ link: '' })).link).toBeUndefined();
  });

  it('отклоняет ссылку без протокола', () => {
    expect(validateLead(validValues({ link: 'vision-ocr.example' })).link).toBeTruthy();
  });

  it('отклоняет неизвестную стадию', () => {
    expect(validateLead(validValues({ stage: 'scaleup' })).stage).toBeTruthy();
  });
});
