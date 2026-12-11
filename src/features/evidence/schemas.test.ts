import { describe, expect, it } from 'vitest';
import { evidenceCreateSchema } from './schemas';
import { EVIDENCE_MAX_BYTES, evidenceExtension, validateEvidenceFile } from './files';

const sessionId = '11111111-1111-4111-8111-111111111111';
const clientRequestId = '22222222-2222-4222-8222-222222222222';

const base = {
  sessionId, clientRequestId, kind: 'student_work' as const,
  studentId: null, noImprovement: false, suggestedChanges: null,
};

describe('evidence metadata validation (FR-25)', () => {
  it('accepts each evidence kind', () => {
    for (const kind of ['student_work', 'exit_ticket', 'observation_record'] as const) {
      expect(evidenceCreateSchema.safeParse({ ...base, kind }).success).toBe(true);
    }
  });

  it('requires suggested changes when no improvement is flagged', () => {
    expect(evidenceCreateSchema.safeParse({ ...base, noImprovement: true }).success).toBe(false);
    expect(evidenceCreateSchema.safeParse({ ...base, noImprovement: true, suggestedChanges: 'Add a hint card.' }).success).toBe(true);
  });

  it('rejects unknown kinds and non-UUID request ids', () => {
    expect(evidenceCreateSchema.safeParse({ ...base, kind: 'photo' }).success).toBe(false);
    expect(evidenceCreateSchema.safeParse({ ...base, clientRequestId: 'x' }).success).toBe(false);
  });
});

describe('evidence file validation (FR-25, NFR-04)', () => {
  const pdfHead = new TextEncoder().encode('%PDF-1.7');
  const pngHead = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  it('accepts PDF and PNG with matching magic bytes', () => {
    expect(validateEvidenceFile({ type: 'application/pdf', size: 1024 }, pdfHead)).toBe(true);
    expect(validateEvidenceFile({ type: 'image/png', size: 2048 }, pngHead)).toBe(true);
  });

  it('rejects spoofed types, oversized, and empty files', () => {
    expect(validateEvidenceFile({ type: 'application/pdf', size: 1024 }, pngHead)).toBe(false);
    expect(validateEvidenceFile({ type: 'image/gif', size: 1024 }, pngHead)).toBe(false);
    expect(validateEvidenceFile({ type: 'application/pdf', size: EVIDENCE_MAX_BYTES + 1 }, pdfHead)).toBe(false);
    expect(validateEvidenceFile({ type: 'application/pdf', size: 0 }, pdfHead)).toBe(false);
  });

  it('maps allowed types to safe extensions', () => {
    expect(evidenceExtension('application/pdf')).toBe('pdf');
    expect(evidenceExtension('image/jpeg')).toBe('jpg');
    expect(evidenceExtension('text/html')).toBeNull();
  });
});
