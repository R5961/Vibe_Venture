import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LeadsStorageError,
  createSqliteLeadStore,
  defaultLeadsDbPath,
  type SqliteLeadStore,
} from './leadsSqliteStore.ts';
import {
  createMemoryLeadStore,
  handleLeadsRequest,
  resetLeadStoreForTests,
} from './leadsApiPlugin.ts';

/** Валидная заявка — ровно то, что приходит из формы после Zod-валидации. */
const validPayload = {
  name: 'Анна',
  email: 'anna@example.com',
  project: 'Vision OCR',
  stage: 'mvp',
  link: 'https://vision-ocr.example',
  description: 'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
};

describe('SQLite-хранилище заявок', () => {
  let dir: string;
  let dbPath: string;
  let store: SqliteLeadStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vibe-leads-'));
    dbPath = join(dir, 'leads.sqlite');
    store = createSqliteLeadStore(dbPath);
  });

  afterEach(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('создаёт базу и таблицу при открытии', () => {
    expect(store.count()).toBe(0);
    expect(store.list()).toEqual([]);
  });

  it('сохраняет заявку и возвращает её со всеми полями формы', () => {
    store.add({
      ...validPayload,
      id: 'lead-1',
      createdAt: '2026-01-10T10:00:00.000Z',
      status: 'sent',
      source: 'api',
    });

    expect(store.count()).toBe(1);
    expect(store.list()[0]).toEqual({
      id: 'lead-1',
      createdAt: '2026-01-10T10:00:00.000Z',
      ...validPayload,
      status: 'sent',
      source: 'api',
    });
  });

  it('переживает повторное открытие файла (данные не в памяти)', () => {
    store.add({
      ...validPayload,
      id: 'lead-1',
      createdAt: '2026-01-10T10:00:00.000Z',
      status: 'sent',
      source: 'api',
    });
    store.close();

    const reopened = createSqliteLeadStore(dbPath);
    try {
      expect(reopened.count()).toBe(1);
      expect(reopened.list()[0]).toMatchObject({ project: 'Vision OCR', stage: 'mvp' });
    } finally {
      reopened.close();
    }
    store = createSqliteLeadStore(dbPath);
  });

  it('принимает несколько заявок подряд и отдаёт новые первыми', () => {
    for (let index = 1; index <= 3; index += 1) {
      store.add({
        ...validPayload,
        project: `Project ${index}`,
        id: `lead-${index}`,
        createdAt: `2026-01-1${index}T10:00:00.000Z`,
        status: 'sent',
        source: 'api',
      });
    }

    expect(store.count()).toBe(3);
    expect(store.list().map((lead) => lead.project)).toEqual([
      'Project 3',
      'Project 2',
      'Project 1',
    ]);
  });

  it('отклоняет неизвестную стадию на уровне схемы (CHECK)', () => {
    expect(() =>
      store.add({
        ...validPayload,
        stage: 'scaleup',
        id: 'lead-bad',
        createdAt: '2026-01-10T10:00:00.000Z',
        status: 'sent',
        source: 'api',
      }),
    ).toThrow(LeadsStorageError);
  });

  it('бросает понятную ошибку, если файл базы открыть нельзя', () => {
    const brokenPath = join(dir, 'not-a-dir');
    writeFileSync(brokenPath, 'не директория');

    expect(() => createSqliteLeadStore(join(brokenPath, 'leads.sqlite'))).toThrow(
      LeadsStorageError,
    );
    expect(() => createSqliteLeadStore(join(brokenPath, 'leads.sqlite'))).toThrow(
      /SQLite-хранилище недоступно/,
    );
  });

  it('путь по умолчанию — .data/leads.sqlite в корне проекта', () => {
    expect(defaultLeadsDbPath('/project')).toMatch(/[\\/]project[\\/].data[\\/]leads\.sqlite$/);
  });
});

describe('POST /api/leads: запись в SQLite только после Zod-валидации', () => {
  let dir: string;
  let store: SqliteLeadStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vibe-api-'));
    store = createSqliteLeadStore(join(dir, 'leads.sqlite'));
  });

  afterEach(() => {
    store.close();
    resetLeadStoreForTests();
    rmSync(dir, { recursive: true, force: true });
  });

  it('валидная заявка сохраняется в базу и возвращает 201', async () => {
    const response = await handleLeadsRequest('POST', JSON.stringify(validPayload), store);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ ok: true, id: expect.any(String) });
    expect(store.count()).toBe(1);
    expect(store.list()[0]).toMatchObject(validPayload);
  });

  it('невалидная заявка получает 422 и в базу не попадает', async () => {
    const response = await handleLeadsRequest(
      'POST',
      JSON.stringify({ ...validPayload, email: 'не-email' }),
      store,
    );

    expect(response.status).toBe(422);
    expect((response.body as { errors: Record<string, string> }).errors.email).toBeTruthy();
    expect(store.count()).toBe(0);
  });

  it('повторная отправка тестовой заявки не ломает приложение', async () => {
    const first = await handleLeadsRequest('POST', JSON.stringify(validPayload), store);
    const second = await handleLeadsRequest('POST', JSON.stringify(validPayload), store);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(store.count()).toBe(2);
  });

  it('ошибка записи в SQLite превращается в 503 с понятным сообщением', async () => {
    const failingStore = {
      add() {
        throw new LeadsStorageError();
      },
      list() {
        return [];
      },
    };

    const response = await handleLeadsRequest('POST', JSON.stringify(validPayload), failingStore);

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      ok: false,
      message: 'Не удалось сохранить заявку в локальное хранилище. Попробуйте ещё раз чуть позже.',
    });
  });

  it('GET /api/leads отдаёт сохранённые заявки', async () => {
    await handleLeadsRequest('POST', JSON.stringify(validPayload), store);

    const response = await handleLeadsRequest('GET', '', store);

    expect(response.status).toBe(200);
    const items = (response.body as { items: Array<{ project: string }> }).items;
    expect(items).toHaveLength(1);
    expect(items[0].project).toBe('Vision OCR');
  });

  it('недоступное хранилище на GET даёт 503, а не 500', async () => {
    const failingStore = {
      add() {},
      list() {
        throw new LeadsStorageError();
      },
    };

    const response = await handleLeadsRequest('GET', '', failingStore);

    expect(response.status).toBe(503);
  });

  it('если саму базу открыть не удалось, роут отвечает 503, а не 500', async () => {
    // Сторож на реальный путь: getStore() открывает файл, открытие падает —
    // пользователь должен получить 503 с понятным сообщением, а не 500.
    const blockerPath = join(dir, 'blocker');
    writeFileSync(blockerPath, 'не директория');

    const previousDir = process.env.VIBE_LEADS_DB_DIR;
    process.env.VIBE_LEADS_DB_DIR = join(blockerPath, 'leads.sqlite');
    vi.resetModules();
    try {
      const fresh = await import('./leadsApiPlugin.ts');
      fresh.resetLeadStoreForTests();
      const response = await fresh.handleLeadsRequest('POST', JSON.stringify(validPayload));
      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({ ok: false });
    } finally {
      if (previousDir === undefined) delete process.env.VIBE_LEADS_DB_DIR;
      else process.env.VIBE_LEADS_DB_DIR = previousDir;
      vi.resetModules();
    }
  });

  it('memory-хранилище (для unit-тестов) работает с тем же контрактом', async () => {
    const memory = createMemoryLeadStore();
    const response = await handleLeadsRequest('POST', JSON.stringify(validPayload), memory);

    expect(response.status).toBe(201);
    expect(memory.list()).toHaveLength(1);
  });
});
