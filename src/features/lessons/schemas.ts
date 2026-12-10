import { z } from 'zod';

export const sessionSchema = z.object({
  lessonTitle: z.string().trim().min(1).max(160),
  sessionDate: z.iso.date(),
  classId: z.uuid(),
  teacherId: z.uuid(),
  measurementType: z.enum(['pre', 'during', 'post']),
  mode: z.enum(['stations', 'traditional']),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
}).refine((value) => value.startTime < value.endTime, { path: ['endTime'] });

export const sessionFilterSchema = z.object({
  status: z.enum(['draft', 'ready', 'running', 'finished']).optional(),
  classId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const sessionTransitionSchema = z.object({ sessionId: z.uuid(), status: z.enum(['ready', 'running', 'finished']) });
export const createTemplateSchema = z.object({ sessionId: z.uuid(), name: z.string().trim().min(1).max(100) });
export const copyActivitiesSchema = z.object({ targetSessionId: z.uuid(), sourceSessionId: z.uuid() });
export const attendanceSchema = z.object({ sessionId: z.uuid(), records: z.array(z.object({ studentId: z.uuid(), status: z.enum(['present', 'absent']) })).max(500) });

export type SessionFormValues = z.infer<typeof sessionSchema>;
