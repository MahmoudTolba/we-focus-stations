import { z } from 'zod';

export const qualitativeNoteSchema = z.object({
  sessionId: z.uuid(),
  clientRequestId: z.uuid(),
  axis: z.enum(['focus', 'participation', 'transition', 'completion']),
  studentId: z.uuid().nullable(),
  station: z.enum(['digital', 'movement', 'writing']).nullable(),
  observed: z.string().trim().min(1).max(2000),
  interpretation: z.string().trim().min(1).max(2000),
});

export type QualitativeNoteInput = z.infer<typeof qualitativeNoteSchema>;
