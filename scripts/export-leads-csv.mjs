#!/usr/bin/env node
/**
 * CSV-выгрузка заявок Vibe Venture.
 *
 * Использование:
 *   node scripts/export-leads-csv.mjs [input.json] [output.csv]
 *
 * Если аргументы не указаны: читает leads.json из корня проекта
 * и пишет vibe-venture-leads.csv рядом с ним. Данные можно передать
 * через переменную окружения VIBE_LEADS_JSON (одна заявка или массив).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const COLUMNS = ['id', 'createdAt', 'name', 'email', 'project', 'stage', 'link', 'description', 'status'];

function csvEscape(value) {
  const normalized = String(value ?? '')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n');
  return `"${normalized.replaceAll('"', '""')}"`;
}

function readLeads() {
  const fromEnv = process.env.VIBE_LEADS_JSON;
  if (fromEnv && fromEnv.trim()) {
    return JSON.parse(fromEnv);
  }

  const inputPath = resolve(process.argv[2] ?? 'leads.json');
  return JSON.parse(readFileSync(inputPath, 'utf8'));
}

function toArray(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') return [data];
  return [];
}

function toCsv(leads) {
  const rows = leads.map((lead) =>
    COLUMNS.map((column) => csvEscape(lead?.[column] ?? '')).join(';'),
  );
  return `\uFEFF${[COLUMNS.join(';'), ...rows].join('\r\n')}\r\n`;
}

try {
  const leads = toArray(readLeads());
  const outputPath = resolve(process.argv[3] ?? 'vibe-venture-leads.csv');
  writeFileSync(outputPath, toCsv(leads), 'utf8');
  console.log(`Выгружено заявок: ${leads.length} → ${outputPath}`);
} catch (error) {
  console.error(`Не удалось выполнить выгрузку: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
