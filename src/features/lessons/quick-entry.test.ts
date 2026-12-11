import { describe, expect, it } from 'vitest';
import { quickEntryRequestId, validateQuickEntryRow, type QuickEntryRow } from './quick-entry';
import { quickEntryRowSchema } from './schemas';

const sessionId = '11111111-1111-4111-8111-111111111111';
const assessmentId = '22222222-2222-4222-8222-222222222222';
const studentId = '33333333-3333-4333-8333-333333333333';

function row(patch: Partial<QuickEntryRow> = {}): QuickEntryRow {
  return {
    sessionId, assessmentId, studentId,
    attendance: 'present', completed: true, onTime: true, score: 8,
    ...patch,
  };
}

describe('FR-18 quick-entry validation', () => {
  it('accepts a complete present-student row', () => {
    expect(validateQuickEntryRow(row())).toBeNull();
    expect(quickEntryRowSchema.safeParse(row()).success).toBe(true);
  });

  it('rejects scores outside 0–10', () => {
    expect(validateQuickEntryRow(row({ score: 11 }))).toBe('invalid_score');
    expect(validateQuickEntryRow(row({ score: -1 }))).toBe('invalid_score');
    expect(quickEntryRowSchema.safeParse(row({ score: 10.5 })).success).toBe(false);
  });

  it('rejects completion or a score for an absent student', () => {
    expect(validateQuickEntryRow(row({ attendance: 'absent' }))).toBe('absent_with_completion_or_score');
    expect(validateQuickEntryRow(row({ attendance: 'absent', completed: null, onTime: null, score: 5 }))).toBe('absent_with_completion_or_score');
    expect(validateQuickEntryRow(row({ attendance: 'absent', completed: null, onTime: null, score: null }))).toBeNull();
  });

  it('rejects on-time without completion', () => {
    expect(validateQuickEntryRow(row({ completed: false }))).toBe('on_time_without_completion');
  });

  it('allows no test score (null) without converting it to zero', () => {
    expect(validateQuickEntryRow(row({ score: null }))).toBeNull();
    expect(quickEntryRowSchema.safeParse(row({ score: null })).success).toBe(true);
  });
});

describe('FR-18 deterministic idempotency key', () => {
  it('is stable for identical re-saves and changes with the score', () => {
    const first = quickEntryRequestId(assessmentId, studentId, 8);
    expect(first).toBe(quickEntryRequestId(assessmentId, studentId, 8));
    expect(first).not.toBe(quickEntryRequestId(assessmentId, studentId, 9));
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});
