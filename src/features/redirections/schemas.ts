import { z } from 'zod';

export const createRedirectionSchema = z.object({
  sessionId: z.uuid(),
  clientRequestId: z.uuid(),
  atTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'invalid_time'),
  isGroup: z.boolean(),
  studentId: z.uuid().nullable(),
  station: z.enum(['digital', 'movement', 'writing']).nullable(),
  reason: z.string().trim().min(1).max(1000),
  excludedType: z.enum(['content_explanation', 'transition_signal']).nullable(),
}).superRefine((input, context) => {
  if (input.isGroup && input.studentId !== null) {
    context.addIssue({ code: 'custom', path: ['studentId'], message: 'group_with_student' });
  }
  if (!input.isGroup && input.studentId === null) {
    context.addIssue({ code: 'custom', path: ['studentId'], message: 'individual_without_student' });
  }
});

export type CreateRedirectionInput = z.infer<typeof createRedirectionSchema>;
