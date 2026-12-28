import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = join(process.cwd(), 'scripts', 'export-leads-csv-sqlite.mjs');

function runScript(args: string[], env: NodeJS.ProcessEnv = {}): string {
  return execFileSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

function createDbWithLeads(path: string): void {
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY, created_at TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
        project TEXT NOT NULL, stage TEXT NOT NULL, link TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'sent',
        source TEXT NOT NULL DEFAULT 'api'
      );
    `);
    const insert = db.prepare(
      `INSERT INTO leads (id, created_at, name, email, project, stage, link, description, status, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insert.run(
      'l1',
      '2026-01-09T10:00:00.000Z',
      'Анна',
      'anna@example.com',
      'Vision OCR',
      'mvp',
      'https://vision.example',
      'Разбираем сканы накладных и достаём табличные данные для бухгалтерии.',
      'sent',
      'api',
    );
    insert.run(
      'l2',
      '2026-01-10T11:00:00.000Z',
      'Борис',
      'boris@example.com',
      'Voice Kit',
      'idea',
      '',
      'Голосовой интерфейс для сортировки заявок в поддержке без операторов.',
      'sent',
      'api',
    );
  } finally {
    db.close();
  }
}

describe('scripts/export-leads-csv-sqlite.mjs', () => {
  let dir: string;
  let dbPath: string;
  let outPath: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vibe-csv-'));
    dbPath = join(dir, 'leads.sqlite');
    outPath = join(dir, 'out.csv');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('выгружает заявки из SQLite в CSV с BOM, `;` и полями в понятном порядке', () => {
    createDbWithLeads(dbPath);

    runScript([dbPath, outPath]);

    const raw = readFileSync(outPath, 'utf8');
    expect(raw.charCodeAt(0)).toBe(0xfeff);

    const lines = raw.trimEnd().split('\r\n');
    expect(lines[0].replace(/^\uFEFF/, '')).toBe(
      'id;name;email;project;stage;link;description;createdAt;status',
    );
    expect(lines).toHaveLength(3);

    // Старые заявки идут первыми.
    expect(lines[1]).toContain('"l1";"Анна";"anna@example.com";"Vision OCR";"mvp"');
    expect(lines[2]).toContain('"l2";"Борис";"boris@example.com";"Voice Kit";"idea";""');
    expect(lines[1]).toContain('Разбираем сканы накладных');
  });

  it('флаг --newest-first переворачивает порядок', () => {
    createDbWithLeads(dbPath);

    runScript([dbPath, outPath, '--newest-first']);

    const lines = readFileSync(outPath, 'utf8').trimEnd().split('\r\n');
    expect(lines[1]).toContain('"l2";"Борис"');
    expect(lines[2]).toContain('"l1";"Анна"');
  });

  it('пустая база — CSV с одной строкой заголовка и код выхода 0', () => {
    createDbWithLeads(dbPath);
    const db = new DatabaseSync(dbPath);
    db.exec('DELETE FROM leads');
    db.close();

    const output = runScript([dbPath, outPath]);

    expect(output).toContain('Выгружено заявок: 0');
    const raw = readFileSync(outPath, 'utf8');
    expect(raw).toBe('\uFEFFid;name;email;project;stage;link;description;createdAt;status\r\n');
  });

  it('отсутствующая база — тоже пустой CSV с заголовком, без падения', () => {
    const output = runScript([join(dir, 'missing.sqlite'), outPath]);

    expect(output).toContain('База не найдена');
    expect(output).toContain('Выгружено заявок: 0');
    expect(readFileSync(outPath, 'utf8')).toBe(
      '\uFEFFid;name;email;project;stage;link;description;createdAt;status\r\n',
    );
  });

  it('базу можно задать через VIBE_LEADS_DB_DIR / VIBE_LEADS_DB_FILE', () => {
    createDbWithLeads(dbPath);

    const output = runScript([], {
      VIBE_LEADS_DB_DIR: dir,
      VIBE_LEADS_DB_FILE: 'leads.sqlite',
    });

    expect(output).toContain('Выгружено заявок: 2');
  });
});
