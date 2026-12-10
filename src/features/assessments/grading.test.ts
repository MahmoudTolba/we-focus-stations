import { describe, expect, it } from 'vitest';
import { findIdempotentAttempt, gradeAttempt, studentVisibleQuestion, type GradeQuestion } from './grading';

const questions: GradeQuestion[] = [
  { id: 'q-mcq', type: 'mcq', points: 4, correctAnswer: 'solid', feedback: 'Particles are close.' },
  { id: 'q-tf', type: 'true_false', points: 3, correctAnswer: 'true', feedback: 'Gas particles move freely.' },
  { id: 'q-open', type: 'open', points: 3, correctAnswer: null, feedback: null },
];

describe('assessment grading and attempt safety', () => {
  it('grades multiple choice answers', () => {
    const result = gradeAttempt([questions[0]], { 'q-mcq': 'solid' }, true);
    expect(result).toMatchObject({ autoScore: 4, score: 4, status: 'graded' });
    expect(result.feedback[0]?.correct).toBe(true);
  });

  it('grades true/false answers', () => {
    const result = gradeAttempt([questions[1]], { 'q-tf': 'false' }, true);
    expect(result).toMatchObject({ autoScore: 0, score: 0, status: 'graded' });
  });

  it('leaves open answers for teacher review and preserves objective partial score', () => {
    const result = gradeAttempt(questions, { 'q-mcq': 'solid', 'q-tf': 'true', 'q-open': 'Explain the change.' }, true);
    expect(result).toMatchObject({ autoScore: 7, score: null, status: 'submitted' });
  });

  it('does not assign a zero score to an absent student', () => {
    expect(gradeAttempt(questions, {}, false)).toEqual({ autoScore: null, score: null, feedback: [], status: 'absent' });
  });

  it('keeps keys and answer feedback hidden before assessment closure', () => {
    expect(studentVisibleQuestion(questions[0]!, false)).toEqual({ id: 'q-mcq', type: 'mcq', correctAnswer: null, feedback: null });
    expect(studentVisibleQuestion(questions[0]!, true).correctAnswer).toBe('solid');
  });

  it('returns the original result for a duplicate request but rejects cross-student reuse', () => {
    const identity = { clientRequestId: 'request-1', studentId: 'student-1', targetId: 'test-1' };
    const attempts = [{ ...identity, result: { score: 8 } }];
    expect(findIdempotentAttempt(attempts, identity)).toEqual({ kind: 'existing', result: { score: 8 } });
    expect(findIdempotentAttempt(attempts, { ...identity, studentId: 'student-2' })).toEqual({ kind: 'conflict' });
  });
});
