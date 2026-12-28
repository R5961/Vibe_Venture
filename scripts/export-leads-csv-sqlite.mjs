#!/usr/bin/env node
/**
 * CSV-выгрузка заявок Vibe Venture из локальной SQLite-базы.
 *
 * Читает ту же базу, в которую пишет форма (`.data/leads.sqlite`), и пишет CSV
 * в UTF-8 с BOM и разделителем `;` — чтобы Excel в Windows корректно открывал
 * кириллицу. Зависимостей нет: используется встроенный `node:sqlite`.
 *
 * Использование:
 *   node scripts/export-leads-csv-sqlite.mjs [path/to/leads.sqlite] [output.csv] [--newest-first]
 *
 * По умолчанию:
 *   база   — `.data/leads.sqlite` в корне проекта (переопределяется VIBE_LEADS_DB_DIR / VIBE_LEADS_DB_FILE)
 *   вывод  — `vibe-venture-leads.csv` в корне проекта
 *   порядок — от старых заявок к новым (как они поступали)
 *
 * Пустая (или ещё не созданная) база — не ошибка: скрипт создаёт CSV с одной
 * строкой заголовка и сообщает «Выгружено заявок: 0».
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Колонки CSV в понятном порядке: кто → контакт → проект → стадия → ссылка → описание → служебные. */
const COLUMNS = [
  'id',
  'name',
  'email',
  'project',
  'stage',
  'link',
  'description',
  'createdAt',
  'status',
];

const args = process.argv.slice(2);
const newestFirst = args.includes('--newest-first');
const positional = args.filter((arg) => !arg.startsWith('--'));

const dbDir = process.env.VIBE_LEADS_DB_DIR || '.data';
const dbFile = process.env.VIBE_LEADS_DB_FILE || 'leads.sqlite';
const dbPath = resolve(positional[0] ?? resolve(dbDir, dbFile));
const outputPath = resolve(positional[1] ?? 'vibe-venture-leads.csv');

function csvEscape(value) {
  const normalized = String(value ?? '')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n');
  return `"${normalized.replaceAll('"', '""')}"`;
}

function toCsv(leads) {
  const rows = leads.map((lead) => COLUMNS.map((column) => csvEscape(lead[column] ?? '')).join(';'));
  return `\uFEFF${[COLUMNS.join(';'), ...rows].join('\r\n')}\r\n`;
}

/** Читает заявки из SQLite. Пустая/отсутствующая база даёт пустой список. */
function readLeadsFromSqlite(path) {
  if (!existsSync(path)) return [];

  const db = new DatabaseSync(path, { readOnly: true, timeout: 5000 });
  try {
    const order = newestFirst ? 'created_at DESC, rowid DESC' : 'created_at ASC, rowid ASC';
    const rows = db
      .prepare(
        `SELECT id, name, email, project, stage, link, description, created_at, status
         FROM leads ORDER BY ${order}`,
      )
      .all();

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      project: row.project,
      stage: row.stage,
      link: row.link,
      description: row.description,
      createdAt: row.created_at,
      status: row.status,
    }));
  } finally {
    db.close();
  }
}

try {
  const leads = readLeadsFromSqlite(dbPath);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, toCsv(leads), 'utf8');

  if (existsSync(dbPath)) {
    console.log(`База: ${dbPath}`);
  } else {
    console.log(`База не найдена (${dbPath}) — выгружен пустой CSV с заголовком.`);
  }
  console.log(`Выгружено заявок: ${leads.length} → ${outputPath}`);
  if (leads.length === 0) {
    console.log('Заявок пока нет: отправьте заявку через форму на запущенном сервере и повторите.');
  }
} catch (error) {
  console.error(`Не удалось выполнить выгрузку: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
