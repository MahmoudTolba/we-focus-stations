import { describe, expect, it } from 'vitest';
import { particleQuestions } from './seed-data';
import { activityQuestionSchema } from './schemas';

describe('SRS particle seed questions (FR-11)', () => {
  it('seeds exactly five questions worth ten points in total', () => {
    expect(particleQuestions).toHaveLength(5);
    expect(particleQuestions.reduce((sum, question) => sum + question.points, 0)).toBe(10);
  });

  it('mixes true/false and multiple choice questions', () => {
    expect(particleQuestions.filter((question) => question.type === 'true_false')).toHaveLength(2);
    expect(particleQuestions.filter((question) => question.type === 'mcq')).toHaveLength(3);
  });

  it('every seeded question passes the question-builder validation', () => {
    for (const question of particleQuestions) {
      expect(activityQuestionSchema.safeParse(question).success).toBe(true);
      expect(question.options).toContain(question.correct_answer);
      expect(question.feedback.length).toBeGreaterThan(0);
    }
  });
});
