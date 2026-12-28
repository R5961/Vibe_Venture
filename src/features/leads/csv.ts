import type { Lead } from './leadsRepository';

function csvEscape(value: string): string {
  const normalized = value.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  return `"${normalized.replaceAll('"', '""')}"`;
}

/** CSV-выгрузка заявок: UTF-8 с BOM и разделителем `;` — чтобы Excel открыл кириллицу. */
export function buildLeadsCsv(list: Lead[]): string {
  const header = [
    'id',
    'createdAt',
    'name',
    'email',
    'project',
    'stage',
    'link',
    'description',
    'status',
  ];
  const rows = list.map((lead) =>
    [
      lead.id,
      lead.createdAt,
      lead.name,
      lead.email,
      lead.project,
      lead.stage,
      lead.link,
      lead.description,
      lead.status,
    ].map((value) => csvEscape(String(value))),
  );
  return `\uFEFF${[header.join(';'), ...rows.map((row) => row.join(';'))].join('\r\n')}\r\n`;
}
