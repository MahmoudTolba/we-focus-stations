import { z } from 'zod';

const baseAction = { sessionId: z.uuid(), reason: z.string().trim().max(500).optional() };
export const timerActionSchema = z.discriminatedUnion('action', [
  z.object({ ...baseAction, action: z.literal('start'), stationMinutes: z.number().int().min(5).max(7) }),
  z.object({ ...baseAction, action: z.literal('pause') }),
  z.object({ ...baseAction, action: z.literal('resume') }),
  z.object({ ...baseAction, action: z.literal('end_round') }),
  z.object({ ...baseAction, action: z.literal('transition_confirm') }),
  z.object({ ...baseAction, action: z.literal('advance_phase') }),
  z.object({ ...baseAction, action: z.literal('adjust_duration'), stationMinutes: z.number().int().min(5).max(7) }),
  z.object({ ...baseAction, action: z.literal('finish') }),
]);

export type TimerActionInput = z.infer<typeof timerActionSchema>;
