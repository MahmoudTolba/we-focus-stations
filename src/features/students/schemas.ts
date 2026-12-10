import { z } from 'zod';

export const classSchema = z.object({ name: z.string().trim().min(1).max(80), academicYear: z.string().trim().max(20).optional().or(z.literal('')) });
export const studentSchema = z.object({ classId: z.uuid(), code: z.string().trim().regex(/^ST\d{2,4}$/), displayName: z.string().trim().min(1).max(120) });
export const studentImportSchema = z.object({ classId: z.uuid(), students: z.array(z.object({ code: z.string().trim().regex(/^ST\d{2,4}$/), displayName: z.string().trim().min(1).max(120) })).min(1).max(500) });

export type StudentImportRow = { code: string; displayName: string };
export type StudentImportError = { row: number; field: 'code' | 'displayName' | 'duplicate'; message: string };

function parseCsvRecords(csv: string): string[][] {
  const records: string[][] = []; let record: string[] = []; let cell = ''; let quoted = false;
  const text = csv.replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (char === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) { record.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      record.push(cell); cell = '';
      if (record.some((value) => value.trim())) records.push(record);
      record = [];
    } else cell += char;
  }
  record.push(cell); if (record.some((value) => value.trim())) records.push(record);
  return records;
}

export function parseStudentCsv(csv: string): { rows: StudentImportRow[]; errors: StudentImportError[] } {
  const records = parseCsvRecords(csv);
  const rows: StudentImportRow[] = [];
  const errors: StudentImportError[] = [];
  if (!records.length) return { rows, errors: [{ row: 1, field: 'code', message: 'empty' }] };
  const first = records[0]!.map((part) => part.trim().toLowerCase());
  const start = first[0] === 'code' && (first[1] === 'display_name' || first[1] === 'name') ? 1 : 0;
  const codes = new Set<string>();
  records.slice(start).forEach((record, index) => {
    const rowNumber = index + start + 1;
    const [rawCode, ...nameParts] = record;
    const code = rawCode?.trim().toUpperCase() ?? '';
    const displayName = nameParts.join(',').trim();
    let invalid = false;
    if (!/^ST\d{2,4}$/.test(code)) { errors.push({ row: rowNumber, field: 'code', message: 'invalid' }); invalid = true; }
    if (!displayName || displayName.length > 120) { errors.push({ row: rowNumber, field: 'displayName', message: 'invalid' }); invalid = true; }
    if (codes.has(code)) { errors.push({ row: rowNumber, field: 'duplicate', message: 'duplicate' }); invalid = true; }
    codes.add(code);
    if (!invalid) rows.push({ code, displayName });
  });
  return { rows, errors };
}
