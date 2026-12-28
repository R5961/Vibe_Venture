import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEADS_STORAGE_KEY,
  StorageUnavailableError,
  leadsRepository,
  parseLeads,
} from './leadsRepository';

const draft = {
  name: 'Анна',
  email: 'anna@example.com',
  project: 'Vision OCR',
  stage: 'mvp' as const,
  link: 'https://vision-ocr.example',
  description: 'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
};

describe('leadsRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('сохраняет заявку и возвращает её в списке', () => {
    const lead = leadsRepository.add(draft);

    expect(lead.id).toBeTruthy();
    expect(lead.status).toBe('sent');

    const stored = leadsRepository.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ name: 'Анна', project: 'Vision OCR' });
  });

  it('удаляет заявку по id', () => {
    const first = leadsRepository.add(draft);
    leadsRepository.add({ ...draft, project: 'Second' });

    leadsRepository.remove(first.id);

    const stored = leadsRepository.list();
    expect(stored).toHaveLength(1);
    expect(stored[0].project).toBe('Second');
  });

  it('возвращает пустой список, если в хранилище битый JSON', () => {
    window.localStorage.setItem(LEADS_STORAGE_KEY, '{not json');

    expect(leadsRepository.list()).toEqual([]);
  });

  it('отфильтровывает элементы, не похожие на заявку', () => {
    window.localStorage.setItem(
      LEADS_STORAGE_KEY,
      JSON.stringify([{ id: '1' }, { ...draft, id: '2', createdAt: '', status: 'sent' }]),
    );

    const stored = leadsRepository.list();
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('2');
  });

  it('бросает StorageUnavailableError, если запись недоступна', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });

    expect(() => leadsRepository.add(draft)).toThrow(StorageUnavailableError);
  });
});

describe('parseLeads', () => {
  it('не падает на пустом значении', () => {
    expect(parseLeads(null)).toEqual([]);
    expect(parseLeads('')).toEqual([]);
  });
});
