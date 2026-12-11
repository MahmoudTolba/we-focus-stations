import { describe, expect, it } from 'vitest';
import { buildExportRows, neutraliseCell, toCsv, toSheetRows, type ExportRow } from './export';
import { buildXlsx } from './xlsx';

const session = {
  sessionDate: '2026-10-05', sessionTitle: 'States of matter', measurementType: 'post',
  students: [
    { code: 'ST01', present: true, attendanceRecorded: true, completed: true, score: 8, validObservations: 4, onTaskObservations: 3, countedAlerts: 1 },
    { code: 'ST02', present: false, attendanceRecorded: true, completed: false, score: null, validObservations: 0, onTaskObservations: 0, countedAlerts: 0 },
    { code: 'ST03', present: true, attendanceRecorded: true, completed: false, score: null, validObservations: 2, onTaskObservations: 2, countedAlerts: 0 },
  ],
};

describe('export row building (FR-28)', () => {
  it('uses student codes only and keeps missing scores empty, absent students scoreless', () => {
    const rows = buildExportRows([session]);
    expect(rows.map((r) => r.student_code)).toEqual(['ST01', 'ST02', 'ST03']);
    expect(rows[0]).toMatchObject({ attendance: 'present', completed: 'yes', score: 8 });
    expect(rows[1]).toMatchObject({ attendance: 'absent', completed: '', score: null });
    // Present but did not take the test: still no score (never zero).
    expect(rows[2]?.score).toBeNull();
    expect(rows[2]?.completed).toBe('no');
  });
});

describe('CSV output (FR-28)', () => {
  const rows: ExportRow[] = buildExportRows([session]);
  const meta = { generatedAt: '2026-12-11T10:00:00.000Z', filtersDescription: 'class=x; measurement=all' };

  it('starts with a UTF-8 BOM and carries the generated date and filters', () => {
    const csv = toCsv(rows, meta);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('# generated_at: 2026-12-11T10:00:00.000Z');
    expect(csv).toContain('# filters: class=x; measurement=all');
    expect(csv).toContain('student_code');
  });

  it('quotes fields containing commas, quotes, or newlines', () => {
    const tricky = [{ ...rows[0]!, session_title: 'say "hi", now\nplease' }];
    const csv = toCsv(tricky, meta);
    expect(csv).toContain('"say ""hi"", now\nplease"');
  });

  it('neutralises spreadsheet formula injection', () => {
    expect(neutraliseCell('=2+2')).toBe("'=2+2");
    expect(neutraliseCell('+SUM(A1)')).toBe("'+SUM(A1)");
    expect(neutraliseCell('-2+3')).toBe("'-2+3");
    expect(neutraliseCell('@IMPORTXML(x)')).toBe("'@IMPORTXML(x)");
    expect(neutraliseCell('  =cmd')).toBe("'  =cmd");
    expect(neutraliseCell('ST01')).toBe('ST01');
    expect(neutraliseCell('a=b')).toBe('a=b');

    const csv = toCsv([{ ...rows[0]!, session_title: '=HYPERLINK("http://x")' }], meta);
    expect(csv).toContain("'=HYPERLINK");
  });
});

describe('Excel output (FR-28)', () => {
  it('builds a workbook whose sheet contains the neutralised rows', () => {
    const rows = toSheetRows(buildExportRows([session]), { generatedAt: '2026-12-11T10:00:00Z', filtersDescription: 'measurement=all' });
    const bytes = buildXlsx(rows);
    expect(bytes[0]).toBe(0x50); // P
    expect(bytes[1]).toBe(0x4b); // K
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('ST01');
    expect(text).toContain('student_code');
  });
});
