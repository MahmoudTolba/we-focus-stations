import { describe, expect, it } from 'vitest';
import { activityAnswersSchema, activityQuestionSchema, kahootResultSchema } from './schemas';

const uuidA = '11111111-1111-4111-8111-111111111111';
const uuidB = '22222222-2222-4222-8222-222222222222';
const uuidC = '33333333-3333-4333-8333-333333333333';

describe('activity question and answer validation (FR-11, FR-17, NFR-04)', () => {
  it('requires the MCQ correct answer to be one of the options', () => {
    expect(activityQuestionSchema.safeParse({ type: 'mcq', body: 'q', options: ['a', 'b'], correct_answer: 'c', feedback: '', points: 1 }).success).toBe(false);
    expect(activityQuestionSchema.safeParse({ type: 'mcq', body: 'q', options: ['a', 'b'], correct_answer: 'a', feedback: '', points: 1 }).success).toBe(true);
  });

  it('requires true/false questions to use true or false as the key', () => {
    expect(activityQuestionSchema.safeParse({ type: 'true_false', body: 'q', options: ['true', 'false'], correct_answer: 'yes', feedback: '', points: 1 }).success).toBe(false);
    expect(activityQuestionSchema.safeParse({ type: 'true_false', body: 'q', options: ['true', 'false'], correct_answer: 'false', feedback: '', points: 1 }).success).toBe(true);
  });

  it('forbids an answer key on open questions', () => {
    expect(activityQuestionSchema.safeParse({ type: 'open', body: 'q', options: [], correct_answer: 'a', feedback: '', points: 1 }).success).toBe(false);
    expect(activityQuestionSchema.safeParse({ type: 'open', body: 'q', options: [], correct_answer: null, feedback: '', points: 1 }).success).toBe(true);
  });

  it('requires a UUID client request id on every submission', () => {
    expect(activityAnswersSchema.safeParse({ activityId: uuidA, clientRequestId: 'not-a-uuid', answers: { [uuidB]: 'x' } }).success).toBe(false);
    expect(activityAnswersSchema.safeParse({ activityId: uuidA, clientRequestId: uuidC, answers: { [uuidB]: 'x' } }).success).toBe(true);
  });

  it('bounds manual Kahoot scores to 0–10', () => {
    expect(kahootResultSchema.safeParse({ activityId: uuidA, studentId: uuidB, clientRequestId: uuidC, score: 11 }).success).toBe(false);
    expect(kahootResultSchema.safeParse({ activityId: uuidA, studentId: uuidB, clientRequestId: uuidC, score: 8 }).success).toBe(true);
  });
});
