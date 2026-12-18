export type CsvCell = string | number | null | undefined;

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function formatCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) return '""';
  if (typeof cell === 'number') return Number.isFinite(cell) ? String(cell) : '""';
  // Prefix text that a spreadsheet would run as a formula (CSV injection).
  const safe = FORMULA_PREFIX.test(cell) ? `'${cell}` : cell;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: CsvCell[][]): string {
  return rows.map(row => row.map(formatCell).join(',')).join('\r\n');
}

/** Downloads a CSV with a UTF-8 BOM so Excel shows accents (á, ñ) correctly. */
export function downloadCsv(filename: string, rows: CsvCell[][]): void {
  const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
