import { z } from 'zod';

export const observationValueSchema = z.enum(['on_task', 'off_task', 'unavailable']);
export type ObservationValue = z.infer<typeof observationValueSchema>;

export const saveObservationsSchema = z.object({
  sessionId: z.uuid(),
  source: z.enum(['online', 'paper']).default('online'),
  records: z.array(z.object({
    slotId: z.uuid(),
    studentId: z.uuid(),
    value: observationValueSchema,
  })).max(500),
}).superRefine((input, context) => {
  const seen = new Set<string>();
  for (const record of input.records) {
    const key = `${record.slotId}:${record.studentId}`;
    if (seen.has(key)) context.addIssue({ code: 'custom', path: ['records'], message: 'duplicate_record' });
    seen.add(key);
  }
});

export type SaveObservationsInput = z.infer<typeof saveObservationsSchema>;
