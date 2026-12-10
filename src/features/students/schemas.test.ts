import { describe, expect, it } from 'vitest';
import { parseStudentCsv, studentImportSchema } from './schemas';

describe('student CSV import validation', () => {
  it('supports a header, preserves comma-containing names and previews valid students', () => {
    expect(parseStudentCsv('code,display_name\nST01,Ahmed\nST02,"Mona, Ali"')).toEqual({
      rows: [{ code: 'ST01', displayName: 'Ahmed' }, { code: 'ST02', displayName: 'Mona, Ali' }], errors: [],
    });
  });

  it('reports row-specific invalid and duplicate codes', () => {
    const result = parseStudentCsv('code,display_name\nBAD,Name\nST01,First\nST01,Second\nST02,');
    expect(result.rows).toEqual([{ code: 'ST01', displayName: 'First' }]);
    expect(result.errors).toEqual([
      { row: 2, field: 'code', message: 'invalid' },
      { row: 4, field: 'duplicate', message: 'duplicate' },
      { row: 5, field: 'displayName', message: 'invalid' },
    ]);
  });

  it('rejects an empty or malformed import payload', () => {
    expect(parseStudentCsv('').errors).toHaveLength(1);
    expect(studentImportSchema.safeParse({ classId: 'bad', students: [{ code: 'wrong', displayName: '' }] }).success).toBe(false);
  });
});
