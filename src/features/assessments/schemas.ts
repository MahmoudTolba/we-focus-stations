import { z } from 'zod';
import { activityQuestionSchema } from '@/features/activities/schemas';

export const assessmentSchema = z.object({ sessionId: z.uuid(), kind: z.enum(['pre', 'post']) });
export const assessmentQuestionsSchema = z.object({ assessmentId: z.uuid(), questions: z.array(activityQuestionSchema).max(50) });
export const closeAssessmentSchema = z.object({ assessmentId: z.uuid() });
export const submitAssessmentSchema = z.object({
  assessmentId: z.uuid(), clientRequestId: z.uuid(), answers: z.record(z.string().uuid(), z.string().max(5000)),
});
export const manualResultSchema = z.object({
  assessmentId: z.uuid(), studentId: z.uuid(), clientRequestId: z.uuid(), score: z.coerce.number().min(0).max(10),
  source: z.enum(['paper', 'kahoot_manual']).default('paper'),
});
export const gradeSubmissionSchema = z.object({ submissionId: z.uuid(), score: z.coerce.number().min(0).max(10) });
export const individualTaskSchema = z.object({
  sessionId: z.uuid(), title: z.string().trim().min(1).max(160), instructions: z.string().trim().min(1).max(5000), requiredParts: z.string().max(3000),
});
export const taskCompletionSchema = z.object({
  sessionId: z.uuid(), records: z.array(z.object({ studentId: z.uuid(), completed: z.boolean(), onTime: z.boolean() })).max(100),
});

export type AssessmentQuestionInput = z.infer<typeof activityQuestionSchema>;
