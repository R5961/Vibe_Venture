import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Запись заявки в том виде, в каком её хранит SQLite (поля формы + служебные). */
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

/**
 * Локальное SQLite-хранилище заявок Vibe Venture.
 *
 * Используется встроенный модуль Node.js `node:sqlite` (Node 22.5+), без ORM,
 * Prisma, Postgres и формальных миграций: схема создаётся `CREATE TABLE IF NOT EXISTS`
 * при открытии базы. Файл лежит в `.data/leads.sqlite` в корне проекта и не
 * коммитится (см. .gitignore).
 *
 * Хранилище знает только про одну форму заявки — поля соответствуют
 * `LeadInput` из `src/features/leads/leadSchema.ts`.
 */

export const LEADS_DB_DIR = '.data';
export const LEADS_DB_FILE = 'leads.sqlite';

/** Путь к файлу базы по умолчанию — относительно корня проекта. */
export function defaultLeadsDbPath(rootDir: string = process.cwd()): string {
  return resolve(rootDir, envOverrides.dbDir ?? LEADS_DB_DIR, envOverrides.dbFile ?? LEADS_DB_FILE);
}

/**
 * Переменные окружения для приёмки/проверки:
 *   VIBE_LEADS_DB_DIR  — папка для файла базы (по умолчанию `.data`)
 *   VIBE_LEADS_DB_FILE — имя файла базы (по умолчанию `leads.sqlite`)
 * В тестах и для разовой проверки можно задать путь к базе целиком.
 */
const envOverrides = {
  dbDir: process.env.VIBE_LEADS_DB_DIR || undefined,
  dbFile: process.env.VIBE_LEADS_DB_FILE || undefined,
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS leads (
  id          TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  project     TEXT NOT NULL,
  stage       TEXT NOT NULL CHECK (stage IN ('idea', 'prototype', 'mvp')),
  link        TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'sent',
  source      TEXT NOT NULL DEFAULT 'api'
);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at DESC);
`;

interface LeadRow {
  id: string;
  created_at: string;
  name: string;
  email: string;
  project: string;
  stage: string;
  link: string;
  description: string;
  status: string;
  source: string;
}

/** Ошибка хранилища с понятным пользователю сообщением (без текста SQL/исключения). */
export class LeadsStorageError extends Error {
  constructor(message = 'Не удалось сохранить заявку в локальное хранилище. Попробуйте ещё раз.') {
    super(message);
    this.name = 'LeadsStorageError';
  }
}

export interface SqliteLeadStore {
  /** Сохраняет уже провалидированную заявку. Бросает LeadsStorageError. */
  add(lead: StoredLeadRecord): void;
  /** Возвращает заявки от новых к старым. Бросает LeadsStorageError. */
  list(): StoredLeadRecord[];
  /** Число записей — для диагностики и проверки приёмки. */
  count(): number;
  /** Закрывает соединение. Нужно вызывать при остановке сервера и в тестах. */
  close(): void;
}

function rowToRecord(row: LeadRow): StoredLeadRecord {
  return {
    id: row.id,
    createdAt: row.created_at,
    name: row.name,
    email: row.email,
    project: row.project,
    stage: row.stage,
    link: row.link,
    description: row.description,
    status: 'sent',
    source: 'api',
  };
}

/**
 * Открывает (и при необходимости создаёт) локальную SQLite-базу заявок.
 * Схема создаётся сразу, поэтому отдельные миграции не нужны.
 */
export function createSqliteLeadStore(dbPath: string = defaultLeadsDbPath()): SqliteLeadStore {
  let db: DatabaseSync;

  try {
    mkdirSync(dirname(dbPath), { recursive: true });
    db = new DatabaseSync(dbPath, { timeout: 5000 });
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec(SCHEMA_SQL);
  } catch {
    // Текст исключения наружу не отдаём: он может содержать путь к файлу.
    throw new LeadsStorageError(
      'Локальное SQLite-хранилище недоступно: не удалось открыть файл базы заявок.',
    );
  }

  const insertStatement = db.prepare(
    `INSERT INTO leads (id, created_at, name, email, project, stage, link, description, status, source)
     VALUES (:id, :createdAt, :name, :email, :project, :stage, :link, :description, :status, :source)`,
  );
  const selectStatement = db.prepare(
    `SELECT id, created_at, name, email, project, stage, link, description, status, source
     FROM leads ORDER BY created_at DESC, rowid DESC`,
  );
  const countStatement = db.prepare('SELECT COUNT(*) AS total FROM leads');

  return {
    add(lead) {
      try {
        insertStatement.run({
          id: lead.id,
          createdAt: lead.createdAt,
          name: lead.name,
          email: lead.email,
          project: lead.project,
          stage: lead.stage,
          link: lead.link ?? '',
          description: lead.description,
          status: lead.status,
          source: lead.source,
        });
      } catch {
        throw new LeadsStorageError(
          'Не удалось сохранить заявку в локальное SQLite-хранилище. Попробуйте ещё раз.',
        );
      }
    },

    list() {
      try {
        const rows = selectStatement.all() as unknown as LeadRow[];
        return rows.map(rowToRecord);
      } catch {
        throw new LeadsStorageError('Не удалось прочитать заявки из локального хранилища.');
      }
    },

    count() {
      try {
        const row = countStatement.get() as { total?: number } | undefined;
        return Number(row?.total ?? 0);
      } catch {
        throw new LeadsStorageError('Не удалось прочитать заявки из локального хранилища.');
      }
    },

    close() {
      try {
        db.close();
      } catch {
        // Закрытие уже закрытой базы не должно ломать остановку сервера.
      }
    },
  };
}

export default createSqliteLeadStore;
