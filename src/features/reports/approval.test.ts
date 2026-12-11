import { describe, expect, it } from 'vitest';
import {
  approvalDecisionSchema, buildScoreAuditEntry, canEditResultsNormally, scoreCorrectionSchema, validateScoreCorrection,
} from './approval';

const sessionId = '11111111-1111-4111-8111-111111111111';
const assessmentId = '22222222-2222-4222-8222-222222222222';
const studentId = '33333333-3333-4333-8333-333333333333';

describe('approval validation (FR-29)', () => {
  it('accepts approve and reject decisions with an optional note', () => {
    expect(approvalDecisionSchema.safeParse({ sessionId, decision: 'approved', note: null }).success).toBe(true);
    expect(approvalDecisionSchema.safeParse({ sessionId, decision: 'rejected', note: 'Missing observations.' }).success).toBe(true);
    expect(approvalDecisionSchema.safeParse({ sessionId, decision: 'maybe', note: null }).success).toBe(false);
  });

  it('locks normal editing once a session is approved', () => {
    expect(canEditResultsNormally(false)).toBe(true);
    expect(canEditResultsNormally(true)).toBe(false);
  });
});

describe('post-approval score correction rules (FR-29)', () => {
  it('requires a 0–10 score and a recorded reason of at least 3 characters', () => {
    expect(validateScoreCorrection({ score: 9, reason: 'Transcription error' })).toEqual({ ok: true });
    expect(validateScoreCorrection({ score: 11, reason: 'Transcription error' })).toEqual({ ok: false, error: 'invalid_score' });
    expect(validateScoreCorrection({ score: -1, reason: 'Transcription error' })).toEqual({ ok: false, error: 'invalid_score' });
    expect(validateScoreCorrection({ score: 9, reason: '  ' })).toEqual({ ok: false, error: 'reason_required' });
    expect(scoreCorrectionSchema.safeParse({ assessmentId, studentId, score: 9, reason: 'ab' }).success).toBe(false);
    expect(scoreCorrectionSchema.safeParse({ assessmentId, studentId, score: 9, reason: 'Paper rechecked' }).success).toBe(true);
  });

  it('builds the audit entry preserving old and new values', () => {
    const entry = buildScoreAuditEntry({
      sessionId, scoreId: 'score-1', studentId, oldScore: 6, newScore: 9,
      reason: 'Paper rechecked', actorId: 'supervisor-1',
    });
    expect(entry).toEqual({
      table_name: 'scores',
      row_id: 'score-1',
      session_id: sessionId,
      old: { student_id: studentId, score: 6 },
      new: { student_id: studentId, score: 9 },
      reason: 'Paper rechecked',
      actor: 'supervisor-1',
    });
  });

  it('records a null old value when the score is first created after approval', () => {
    const entry = buildScoreAuditEntry({
      sessionId, scoreId: 'score-2', studentId, oldScore: null, newScore: 7,
      reason: 'Late paper entry', actorId: 'supervisor-1',
    });
    expect(entry.old).toBeNull();
    expect(entry.new).toEqual({ student_id: studentId, score: 7 });
  });
});
