#!/usr/bin/env node
/**
 * Просмотр заявок Vibe Venture, сохранённых в локальной SQLite-базе.
 *
 * Использование:
 *   node scripts/list-leads-sqlite.mjs [path/to/leads.sqlite] [--json]
 *
 * По умолчанию читает `.data/leads.sqlite` из корня проекта (туда пишет
 * dev/preview-сервер), печатает таблицу и общее число записей.
 * Флаг `--json` выводит записи как JSON — удобно для приёмки и отладки.
 *
 * Зависимостей нет: используется встроенный в Node.js модуль `node:sqlite`.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const pathArg = args.find((arg) => !arg.startsWith('--'));

const dbDir = process.env.VIBE_LEADS_DB_DIR || '.data';
const dbFile = process.env.VIBE_LEADS_DB_FILE || 'leads.sqlite';
const dbPath = resolve(pathArg ?? resolve(dbDir, dbFile));

if (!existsSync(dbPath)) {
  console.error(`База заявок не найдена: ${dbPath}`);
  console.error('Запустите `npm run dev` или `npm run preview` и отправьте заявку через форму.');
  process.exitCode = 1;
} else {
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true, timeout: 5000 });
    const rows = db
      .prepare(
        `SELECT id, created_at, name, email, project, stage, link, description, status
         FROM leads ORDER BY created_at DESC, rowid DESC`,
      )
      .all();

    if (asJson) {
      console.log(JSON.stringify(rows, null, 2));
    } else {
      console.log(`База: ${dbPath}`);
      console.log(`Заявок: ${rows.length}\n`);
      for (const row of rows) {
        console.log(`• ${row.project} — ${row.name} <${row.email}>`);
        console.log(`  стадия: ${row.stage} | статус: ${row.status} | создана: ${row.created_at}`);
        console.log(`  id: ${row.id}`);
        if (row.link) console.log(`  ссылка: ${row.link}`);
        console.log(`  описание: ${row.description}\n`);
      }
    }
  } catch (error) {
    console.error(
      `Не удалось прочитать базу заявок: ${error instanceof Error ? error.message : error}`,
    );
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
