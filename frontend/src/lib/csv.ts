import type { ImportRow } from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Minimal CSV parser: handles quoted fields, commas and "" escapes inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

export interface RowError {
  line: number;
  message: string;
}

export interface CsvPreview {
  rows: ImportRow[];
  errors: RowError[];
}

/** Turns CSV text into validated lead rows. Needs a header row with name and email columns. */
export function leadsFromCsv(text: string): CsvPreview {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], errors: [] };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const nameIdx = header.indexOf('name');
  const emailIdx = header.indexOf('email');
  const companyIdx = header.indexOf('company');

  if (nameIdx === -1 || emailIdx === -1) {
    return {
      rows: [],
      errors: [{ line: 1, message: 'The first row must have "name" and "email" columns.' }],
    };
  }

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const name = (cells[nameIdx] ?? '').trim();
    const email = (cells[emailIdx] ?? '').trim().toLowerCase();
    const company = companyIdx === -1 ? '' : (cells[companyIdx] ?? '').trim();

    if (!name) return void errors.push({ line, message: 'Name is missing.' });
    if (!EMAIL_RE.test(email))
      return void errors.push({ line, message: `"${email}" is not a valid email.` });
    if (seen.has(email))
      return void errors.push({ line, message: `${email} appears twice in this file.` });

    seen.add(email);
    rows.push({ name, email, company });
  });

  return { rows, errors };
}

export const SAMPLE_CSV = `name,email,company
Ishaan Verma,ishaan@copperline.example,Copperline Supplies
Hannah Weiss,hannah@northgate.example,Northgate Labs
Luis Ortega,luis@sunrise.example,Sunrise Bakeries`;
