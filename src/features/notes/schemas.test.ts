import { describe, expect, it } from 'vitest';
import { qualitativeNoteSchema } from './schemas';

const sessionId = '11111111-1111-4111-8111-111111111111';
const clientRequestId = '22222222-2222-4222-8222-222222222222';
const studentId = '33333333-3333-4333-8333-333333333333';

const base = {
  sessionId, clientRequestId, axis: 'focus' as const, studentId,
  station: 'digital' as const, observed: 'Student looked at the worksheet.', interpretation: 'Sustained attention.',
};

describe('qualitative note validation (FR-24)', () => {
  it('accepts a complete note on any axis', () => {
    for (const axis of ['focus', 'participation', 'transition', 'completion'] as const) {
      expect(qualitativeNoteSchema.safeParse({ ...base, axis }).success).toBe(true);
    }
  });

  it('allows notes without a student or station', () => {
    expect(qualitativeNoteSchema.safeParse({ ...base, studentId: null, station: null }).success).toBe(true);
  });

  it('requires observed behaviour and interpretation', () => {
    expect(qualitativeNoteSchema.safeParse({ ...base, observed: '   ' }).success).toBe(false);
    expect(qualitativeNoteSchema.safeParse({ ...base, interpretation: '' }).success).toBe(false);
    expect(qualitativeNoteSchema.safeParse({ ...base, axis: 'other' }).success).toBe(false);
  });

  it('requires a UUID idempotency key', () => {
    expect(qualitativeNoteSchema.safeParse({ ...base, clientRequestId: 'retry-1' }).success).toBe(false);
  });
});
