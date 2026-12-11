import { z } from 'zod';

const optionalWebUrl = z.union([z.literal(''), z.url().refine((value) => /^https?:\/\//i.test(value))]).transform((value) => value || null);

export const activitySchema = z.object({
  sessionId: z.uuid(),
  station: z.enum(['digital', 'movement', 'writing']),
  title: z.string().trim().min(1).max(160),
  instructions: z.string().trim().min(1).max(5000),
  durationMin: z.coerce.number().int().min(1).max(60),
  materials: z.string().max(3000).default(''),
  steps: z.string().max(5000).default(''),
  safetyRules: z.string().max(3000).default(''),
  externalUrl: optionalWebUrl,
  kahootUrl: optionalWebUrl,
});

export const activityQuestionSchema = z.object({
  type: z.enum(['mcq', 'true_false', 'open']),
  body: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(200)).max(6),
  correct_answer: z.string().max(200).nullable(),
  feedback: z.string().max(1000).nullable(),
  points: z.coerce.number().min(0).max(10),
}).superRefine((question, context) => {
  if (question.type === 'mcq' && (question.options.length < 2 || !question.correct_answer || !question.options.includes(question.correct_answer))) {
    context.addIssue({ code: 'custom', message: 'mcq_options_answer' });
  }
  if (question.type === 'true_false' && (!['true', 'false'].includes(question.correct_answer ?? '') || question.options.length !== 2)) {
    context.addIssue({ code: 'custom', message: 'true_false_answer' });
  }
  if (question.type === 'open' && question.correct_answer !== null) context.addIssue({ code: 'custom', message: 'open_answer_key' });
});

export const activityQuestionsSchema = z.object({
  activityId: z.uuid(),
  questions: z.array(activityQuestionSchema).max(50),
});

export const activityAnswersSchema = z.object({
  activityId: z.uuid(),
  assessmentId: z.uuid().optional(),
  clientRequestId: z.uuid(),
  answers: z.record(z.string().uuid(), z.string().max(5000)),
});

export const activityFileSchema = z.object({ activityId: z.uuid() });

export const participationSchema = z.object({
  activityId: z.uuid(), studentId: z.uuid(), participated: z.boolean(), notes: z.string().max(2000),
});
export const kahootResultSchema = z.object({
  activityId: z.uuid(), studentId: z.uuid(), clientRequestId: z.uuid(),
  score: z.coerce.number().min(0).max(10),
});
export const activitySubmissionGradeSchema = z.object({ submissionId: z.uuid(), score: z.coerce.number().min(0).max(500) });
