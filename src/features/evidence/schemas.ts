import { z } from 'zod';

export const evidenceCreateSchema = z.object({
  sessionId: z.uuid(),
  clientRequestId: z.uuid(),
  kind: z.enum(['student_work', 'exit_ticket', 'observation_record']),
  studentId: z.uuid().nullable(),
  noImprovement: z.boolean(),
  suggestedChanges: z.string().trim().max(2000).nullable(),
}).superRefine((input, context) => {
  if (input.noImprovement && !input.suggestedChanges) {
    context.addIssue({ code: 'custom', path: ['suggestedChanges'], message: 'suggested_changes_required' });
  }
});

export type EvidenceCreateInput = z.infer<typeof evidenceCreateSchema>;
